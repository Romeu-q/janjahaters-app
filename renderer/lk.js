// Voz, câmera e lives pelo servidor de mídia (LiveKit na VPS de São Paulo).
// Cada um manda UMA cópia do que publica e o servidor repassa para a call. No P2P quem transmitia mandava uma
// cópia para cada pessoa, o upload enchia e o ping de todo mundo ia para dezenas de segundos.
// O resto do app (chat, presença, música, arquivos) continua P2P. Se o servidor não responder, a call segue
// pelo caminho antigo (P2P / Cloudflare), pessoa a pessoa: quem não está no servidor recebe direto.
import { Room, RoomEvent, Track, LocalAudioTrack, LocalVideoTrack } from 'livekit-client';

export const LK_URL = 'wss://143-95-163-193.sslip.io';
const TOKEN_URL = LK_URL.replace(/^wss:/, 'https:') + '/token';
const SRC = { mic: Track.Source.Microphone, cam: Track.Source.Camera, screen: Track.Source.ScreenShare, screenAudio: Track.Source.ScreenShareAudio };
const KIND_OF = { [Track.Source.Microphone]: 'mic', [Track.Source.Camera]: 'cam', [Track.Source.ScreenShare]: 'screen', [Track.Source.ScreenShareAudio]: 'screen' };

// deps: { selfId, myName, roomKey(ch) -> Promise<string>, current() -> { ch, mic, cam, screen, watching:Set, canSpeak },
//         onStream(stream, pid, {kind}), onGone(pid, kind), tune(sender), changed() }
export function initLiveKit(deps) {
  const S = { room: null, ch: null, ok: false, failUntil: 0, pubs: new Map(), streams: new Map(), busy: null, again: false };

  const up = () => S.ok && S.room?.state === 'connected';

  async function connect(ch) {
    const name = await deps.roomKey(ch);
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(`${TOKEN_URL}?room=${encodeURIComponent(name)}&id=${encodeURIComponent(deps.selfId)}&name=${encodeURIComponent(deps.myName().slice(0, 40))}`, { signal: ctl.signal }).finally(() => clearTimeout(to));
    if (!r.ok) throw new Error('token ' + r.status);
    const { token } = await r.json();
    const room = new Room({ adaptiveStream: false, dynacast: true, disconnectOnPageLeave: true, stopLocalTrackOnUnpublish: false });
    room.on(RoomEvent.TrackSubscribed, (track, pub, part) => gotTrack(part.identity, pub.source, track));
    room.on(RoomEvent.TrackUnsubscribed, (track, pub, part) => lostTrack(part.identity, pub.source, track));
    room.on(RoomEvent.TrackPublished, () => sync());
    room.on(RoomEvent.ParticipantConnected, () => deps.changed()); // entrou no servidor: para de mandar direto
    room.on(RoomEvent.ParticipantDisconnected, () => deps.changed()); // saiu do servidor: volta a mandar direto
    room.on(RoomEvent.Reconnected, () => sync());
    room.on(RoomEvent.Disconnected, () => {
      if (S.room !== room) return;
      console.warn('servidor de voz: caiu; voltando para direto');
      drop(true);
      sync();
    });
    await room.connect(LK_URL, token, { autoSubscribe: false, rtcConfig: { janjaRaw: true } });
    return room;
  }

  function drop(failed) {
    const room = S.room;
    S.room = null;
    S.ch = null;
    S.ok = false;
    S.pubs.clear();
    for (const [key] of S.streams) {
      const [pid, kind] = key.split('|');
      deps.onGone(pid, kind);
    }
    S.streams.clear();
    if (failed) S.failUntil = Date.now() + 60_000; // tenta de novo daqui a 1 min
    room?.disconnect().catch(() => {});
    deps.changed();
  }

  // stream de entrada: junta vídeo e áudio da mesma fonte (tela + som da tela) num MediaStream só
  function gotTrack(pid, source, track) {
    const kind = KIND_OF[source];
    if (!kind) return;
    const key = pid + '|' + kind;
    const old = S.streams.get(key);
    const tracks = [...(old?.getTracks() || []).filter((t) => t.readyState === 'live' && t.kind !== track.mediaStreamTrack.kind), track.mediaStreamTrack];
    const ms = new MediaStream(tracks);
    S.streams.set(key, ms);
    deps.onStream(ms, pid, { kind });
  }
  function lostTrack(pid, source, track) {
    const kind = KIND_OF[source];
    const key = pid + '|' + kind;
    const old = S.streams.get(key);
    if (!old) return;
    const rest = old.getTracks().filter((t) => t !== track.mediaStreamTrack && t.readyState === 'live');
    if (rest.length) {
      const ms = new MediaStream(rest);
      S.streams.set(key, ms);
      deps.onStream(ms, pid, { kind });
    } else {
      S.streams.delete(key);
      deps.onGone(pid, kind);
    }
  }

  async function publishWanted() {
    const cur = deps.current();
    const lp = S.room.localParticipant;
    const want = {
      mic: cur.canSpeak ? cur.mic?.getAudioTracks()[0] : null,
      cam: cur.cam?.getVideoTracks()[0],
      screen: cur.screen?.getVideoTracks()[0],
      screenAudio: cur.screen?.getAudioTracks()[0],
    };
    for (const [k, mst] of Object.entries(want)) {
      const had = S.pubs.get(k);
      if (had && had.mst === mst) continue;
      if (had) {
        S.pubs.delete(k);
        await lp.unpublishTrack(had.track, false).catch(() => {});
      }
      if (!mst || mst.readyState !== 'live') continue;
      const isVideo = k === 'cam' || k === 'screen';
      const track = isVideo ? new LocalVideoTrack(mst, undefined, true) : new LocalAudioTrack(mst, undefined, true);
      const opts = { source: SRC[k], simulcast: false, stopMicTrackOnMute: false };
      if (k === 'screen') opts.videoCodec = cur.codec || 'h264';
      if (k === 'cam') opts.videoCodec = 'vp8';
      if (k === 'mic') Object.assign(opts, { dtx: true, red: true });
      if (k === 'screenAudio') Object.assign(opts, { dtx: false, red: false, forceStereo: true });
      try {
        await lp.publishTrack(track, opts);
        S.pubs.set(k, { mst, track });
        deps.tune(track.sender);
        setTimeout(() => deps.tune(track.sender), 1500);
      } catch (err) {
        console.warn('servidor de voz: não publicou', k, err);
      }
    }
  }

  function subscribeWanted() {
    const cur = deps.current();
    for (const part of S.room.remoteParticipants.values()) {
      for (const pub of part.trackPublications.values()) {
        const kind = KIND_OF[pub.source];
        if (!kind) continue;
        const want = kind !== 'screen' || cur.watching.has(part.identity);
        if (pub.isSubscribed !== want) pub.setSubscribed(want);
      }
    }
  }

  async function run() {
    const cur = deps.current();
    const ch = cur.ch;
    if (S.room && S.ch !== ch) drop(false);
    if (!ch) return;
    if (!S.room) {
      if (Date.now() < S.failUntil) return;
      S.ch = ch;
      try {
        const room = await connect(ch);
        if (S.ch !== ch) {
          room.disconnect().catch(() => {});
          return;
        }
        S.room = room;
        S.ok = true;
        deps.changed();
      } catch (err) {
        console.warn('servidor de voz indisponível; call direta', err);
        S.ch = null;
        S.failUntil = Date.now() + 60_000;
        return;
      }
    }
    if (!up()) return;
    await publishWanted();
    subscribeWanted();
  }

  // serializa: várias chamadas seguidas viram uma rodada a mais no fim
  function sync() {
    if (S.busy) {
      S.again = true;
      return S.busy;
    }
    S.busy = run()
      .catch((err) => console.warn('servidor de voz', err))
      .finally(() => {
        S.busy = null;
        if (S.again) {
          S.again = false;
          sync();
        }
      });
    return S.busy;
  }
  setInterval(() => deps.current().ch && !S.room && sync(), 60_000);

  return {
    sync,
    up,
    ch: () => (up() ? S.ch : null),
    // quem está na mesma sala do servidor (identidade = id P2P)
    has: (pid) => up() && !!S.room.remoteParticipants.get(pid),
    publishing: (k) => up() && S.pubs.has(k),
    senders: () => [...S.pubs.values()].map((p) => p.track.sender).filter(Boolean),
    rtt: () => { const r = S.room?.engine?.client?.rtt; return S.room?.state === 'connected' && r > 0 ? r : null; },
    stats: () => (S.room ? { state: S.room.state, peers: S.room.remoteParticipants.size } : null),
  };
}
