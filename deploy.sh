#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${DOMAIN:-pdcquimper.com}"
WWW_DOMAIN="www.${DOMAIN}"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-pdcquimper29@proton.me}"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ "${EUID}" -ne 0 ]]; then
  echo "❌ Lance ce script en root (ex: sudo ./deploy.sh)"
  exit 1
fi

cd "${PROJECT_DIR}"

# 1. Préparer .env et dossier data SQLite si absents
mkdir -p "${PROJECT_DIR}/data"
if [[ ! -f .env && -f .env.example ]]; then
  cp .env.example .env
  echo "ℹ️  .env créé depuis .env.example — PENSE À CHANGER ADMIN_PASSWORD dans .env !"
fi

# Lire HTTP_PORT depuis .env si défini, sinon 8080
APP_PORT="8080"
if [[ -f .env ]]; then
  ENV_PORT="$(grep -E '^HTTP_PORT=' .env | tail -n1 | cut -d'=' -f2- | tr -d '[:space:]"' || true)"
  if [[ -n "${ENV_PORT}" ]]; then
    APP_PORT="${ENV_PORT}"
  fi
fi

# 2. Installer les dépendances manquantes (Debian / Ubuntu)
export DEBIAN_FRONTEND=noninteractive
NEED_APT_UPDATE=0

if ! command -v docker >/dev/null 2>&1; then
  NEED_APT_UPDATE=1
fi
if ! command -v nginx >/dev/null 2>&1 || ! command -v certbot >/dev/null 2>&1; then
  NEED_APT_UPDATE=1
fi

if [[ "${NEED_APT_UPDATE}" -eq 1 ]]; then
  echo "📦 Mise à jour apt et installation des paquets requis..."
  apt-get update -y
fi

if ! command -v docker >/dev/null 2>&1; then
  apt-get install -y ca-certificates curl gnupg
  install -m 0755 -d /etc/apt/keyrings
  if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
    . /etc/os-release
    curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    echo \
      "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} \
      ${VERSION_CODENAME} stable" > /etc/apt/sources.list.d/docker.list
    apt-get update -y
  fi
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi

if ! command -v nginx >/dev/null 2>&1; then
  apt-get install -y nginx
fi

if ! command -v certbot >/dev/null 2>&1 || ! dpkg -s python3-certbot-nginx >/dev/null 2>&1; then
  apt-get install -y certbot python3-certbot-nginx
fi

systemctl enable --now docker
systemctl enable --now nginx

# 3. Build & démarrage du conteneur Docker
echo "🐳 Build & démarrage Docker (port local ${APP_PORT})..."
docker compose build --no-cache
docker compose up -d

# 4. Configuration Nginx reverse proxy
NGINX_CONF="/etc/nginx/sites-available/${DOMAIN}"
NGINX_LINK="/etc/nginx/sites-enabled/${DOMAIN}"

echo "🌐 Configuration Nginx pour ${DOMAIN} -> 127.0.0.1:${APP_PORT}..."
cat > "${NGINX_CONF}" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} ${WWW_DOMAIN};

    gzip on;
    gzip_vary on;
    gzip_min_length 256;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

ln -sf "${NGINX_CONF}" "${NGINX_LINK}"
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# 5. Certificat SSL Let's Encrypt
echo "🔒 Configuration SSL Certbot pour ${DOMAIN}..."
CERTBOT_EMAIL_ARGS=(--register-unsafely-without-email)
if [[ -n "${CERTBOT_EMAIL}" ]]; then
  CERTBOT_EMAIL_ARGS=(-m "${CERTBOT_EMAIL}")
fi

if ! certbot --nginx -d "${DOMAIN}" -d "${WWW_DOMAIN}" --non-interactive --agree-tos "${CERTBOT_EMAIL_ARGS[@]}" --redirect; then
  echo "⚠️  Échec avec ${WWW_DOMAIN}, nouvelle tentative uniquement sur ${DOMAIN}..."
  certbot --nginx -d "${DOMAIN}" --non-interactive --agree-tos "${CERTBOT_EMAIL_ARGS[@]}" --redirect
fi

systemctl reload nginx
echo "✅ Déploiement terminé ! Site en ligne sur https://${DOMAIN}"
