#!/bin/sh
set -eu

if [ -z "${PLADIN_API_KEY:-}" ]; then
  echo "PLADIN_API_KEY es obligatorio" >&2
  exit 1
fi

envsubst '${PLADIN_API_KEY}' \
  < /etc/nginx/templates/default.conf.template \
  > /etc/nginx/conf.d/default.conf
exec /usr/bin/supervisord -c /etc/supervisor/supervisord.conf
