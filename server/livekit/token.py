#!/usr/bin/env python3
# Entrega a "senha de entrada" (token JWT do LiveKit) de uma sala para o app.
# A chave secreta fica só aqui na VPS (/etc/janja-livekit/keys.env); o app nunca a vê.
# Só a biblioteca padrão do Python: nada para instalar.
import base64, hashlib, hmac, json, os, re, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

KEY = os.environ['LIVEKIT_KEY']
SECRET = os.environ['LIVEKIT_SECRET'].encode()
OK_ROOM = re.compile(r'^[\w:-]{8,96}$')
OK_ID = re.compile(r'^[\w:.-]{1,96}$')


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def token(room, ident, name):
    now = int(time.time())
    head = {'alg': 'HS256', 'typ': 'JWT'}
    body = {
        'iss': KEY, 'sub': ident, 'name': name, 'nbf': now - 10, 'exp': now + 6 * 3600,
        'video': {'room': room, 'roomJoin': True, 'canPublish': True, 'canSubscribe': True, 'canPublishData': True},
    }
    msg = b64(json.dumps(head, separators=(',', ':')).encode()) + '.' + b64(json.dumps(body, separators=(',', ':')).encode())
    sig = hmac.new(SECRET, msg.encode(), hashlib.sha256).digest()
    return msg + '.' + b64(sig)


class H(BaseHTTPRequestHandler):
    def send(self, code, obj):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('content-type', 'application/json')
        self.send_header('access-control-allow-origin', '*')
        self.send_header('content-length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == '/token/health':
            return self.send(200, {'ok': True})
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        room, ident, name = q.get('room', ''), q.get('id', ''), q.get('name', '')[:40]
        if u.path != '/token' or not OK_ROOM.match(room) or not OK_ID.match(ident):
            return self.send(400, {'error': 'pedido inválido'})
        self.send(200, {'token': token(room, ident, name or ident)})

    def log_message(self, *a):
        pass


ThreadingHTTPServer(('127.0.0.1', 7890), H).serve_forever()
