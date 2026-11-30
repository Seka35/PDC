#!/bin/sh
set -e

TEMPLATE="/usr/share/nginx/html/index.template.html"
OUT="/usr/share/nginx/html/index.html"

SHOP_NAME="${SHOP_NAME:-PDC QUIMPER}"
SHOP_TAGLINE="${SHOP_TAGLINE:-QUIMPER · DISCRET · RAPIDE}"
SHOP_HERO="${SHOP_HERO:-Cocaïne, Kéta, Jaune, Filtrer, Ganja — passe en MP.}"
SNAPCHAT_URL="${SNAPCHAT_URL:-https://www.snapchat.com/add/ton_snap}"
WHATSAPP_URL="${WHATSAPP_URL:-https://wa.me/33600000000}"
TELEGRAM_URL="${TELEGRAM_URL:-https://t.me/ton_telegram}"
LEGAL_NOTICE="${LEGAL_NOTICE:-18+ uniquement. Contact privé.}"
DELIVERY_FEE="${DELIVERY_FEE:-10}"
PRICE_COKE="${PRICE_COKE:-60}"
PRICE_KETA="${PRICE_KETA:-40,70,100}"
PRICE_JAUNE="${PRICE_JAUNE:-30,60}"
PRICE_FILTRER="${PRICE_FILTRER:-40,80}"
PRICE_GANJA="${PRICE_GANJA:-20}"

# Escape for sed
esc() { printf '%s' "$1" | sed -e 's/[\/&]/\\&/g'; }

sed \
  -e "s/__SHOP_NAME__/$(esc "$SHOP_NAME")/g" \
  -e "s/__SHOP_TAGLINE__/$(esc "$SHOP_TAGLINE")/g" \
  -e "s/__SHOP_HERO__/$(esc "$SHOP_HERO")/g" \
  -e "s/__SNAPCHAT_URL__/$(esc "$SNAPCHAT_URL")/g" \
  -e "s/__WHATSAPP_URL__/$(esc "$WHATSAPP_URL")/g" \
  -e "s/__TELEGRAM_URL__/$(esc "$TELEGRAM_URL")/g" \
  -e "s/__LEGAL_NOTICE__/$(esc "$LEGAL_NOTICE")/g" \
  -e "s/__DELIVERY_FEE__/$(esc "$DELIVERY_FEE")/g" \
  -e "s/__PRICE_COKE__/$(esc "$PRICE_COKE")/g" \
  -e "s/__PRICE_KETA__/$(esc "$PRICE_KETA")/g" \
  -e "s/__PRICE_JAUNE__/$(esc "$PRICE_JAUNE")/g" \
  -e "s/__PRICE_FILTRER__/$(esc "$PRICE_FILTRER")/g" \
  -e "s/__PRICE_GANJA__/$(esc "$PRICE_GANJA")/g" \
  "$TEMPLATE" > "$OUT"

echo "✅ LP prête — $SHOP_NAME"
exec nginx -g "daemon off;"
