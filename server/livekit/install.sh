#!/usr/bin/env bash
# Servidor de voz e lives do janjahaters (LiveKit) numa VPS Ubuntu 22.04.
#   - LiveKit repassa áudio/vídeo (não recodifica): cada um manda uma cópia só.
#   - Caddy põe HTTPS automático em <ip-com-traços>.sslip.io (sem precisar de domínio).
#   - token.py entrega as senhas de entrada; a chave secreta é criada AQUI e nunca sai da VPS.
# Uso (como root): curl -fsSL https://raw.githubusercontent.com/Romeu-q/janjahaters-app/main/server/livekit/install.sh | sudo bash
set -euo pipefail
RAW=https://raw.githubusercontent.com/Romeu-q/janjahaters-app/main/server/livekit

[ "$(id -u)" = 0 ] || { echo "Rode como root (sudo)."; exit 1; }

IP=$(curl -fsS4 https://api.ipify.org)
HOST="${IP//./-}.sslip.io"
echo "== IP público: $IP  ->  endereço: $HOST"

# 80/443 precisam estar livres para o Caddy (certificado e HTTPS)
for p in 80 443; do
  if ss -ltnH "sport = :$p" | grep -q . && ! systemctl is-active --quiet caddy; then
    echo "!! A porta $p já está em uso por outro programa:"; ss -ltnp "sport = :$p"
    echo "!! Pare aqui e me mande essa saída (não mexi em nada)."; exit 1
  fi
done

echo "== Instalando Caddy (HTTPS)"
apt-get update -y
apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg python3
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi

echo "== Instalando LiveKit"
if ! command -v livekit-server >/dev/null; then curl -sSL https://get.livekit.io | bash; fi

mkdir -p /etc/janja-livekit /opt/janja-livekit
if [ ! -f /etc/janja-livekit/keys.env ]; then
  echo "LIVEKIT_KEY=janja$(openssl rand -hex 4)" > /etc/janja-livekit/keys.env
  echo "LIVEKIT_SECRET=$(openssl rand -hex 32)" >> /etc/janja-livekit/keys.env
  chmod 600 /etc/janja-livekit/keys.env
fi
. /etc/janja-livekit/keys.env

cat > /etc/janja-livekit/livekit.yaml <<EOF
port: 7880
bind_addresses: [127.0.0.1]
rtc:
  tcp_port: 7881
  udp_port: 7882
  use_external_ip: true
keys:
  $LIVEKIT_KEY: $LIVEKIT_SECRET
room:
  empty_timeout: 300
logging:
  level: warn
EOF
chmod 600 /etc/janja-livekit/livekit.yaml

curl -fsSL "$RAW/token.py" -o /opt/janja-livekit/token.py

cat > /etc/systemd/system/janja-livekit.service <<'EOF'
[Unit]
Description=janjahaters LiveKit
After=network-online.target
[Service]
ExecStart=/usr/local/bin/livekit-server --config /etc/janja-livekit/livekit.yaml
Restart=always
LimitNOFILE=65536
[Install]
WantedBy=multi-user.target
EOF
cat > /etc/systemd/system/janja-token.service <<'EOF'
[Unit]
Description=janjahaters tokens
[Service]
EnvironmentFile=/etc/janja-livekit/keys.env
ExecStart=/usr/bin/python3 /opt/janja-livekit/token.py
Restart=always
DynamicUser=yes
[Install]
WantedBy=multi-user.target
EOF

cat > /etc/caddy/Caddyfile <<EOF
$HOST {
  handle /token* {
    reverse_proxy 127.0.0.1:7890
  }
  handle {
    reverse_proxy 127.0.0.1:7880
  }
}
EOF

echo "== Firewall"
if command -v ufw >/dev/null; then
  ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
  ufw allow 7881/tcp >/dev/null; ufw allow 7882/udp >/dev/null
  ufw --force enable >/dev/null
fi

systemctl daemon-reload
systemctl enable --now janja-livekit janja-token
systemctl restart caddy
sleep 8

echo
echo "== Conferindo"
systemctl is-active janja-livekit janja-token caddy
curl -fsS "https://$HOST/token/health" && echo "  <- token ok" || echo "!! HTTPS ainda não respondeu (o certificado pode levar 1 min)"
echo
echo "PRONTO. Endereço do servidor: wss://$HOST"
echo "Se a Hostgator tiver firewall no painel, libere lá também: 80 e 443 TCP, 7881 TCP, 7882 UDP."
echo "A chave secreta está em /etc/janja-livekit/keys.env: NÃO mande para ninguém."
