#!/bin/sh
set -e
[ "$RENEWED_LINEAGE" = /etc/letsencrypt/live/super-pom.goelff.be ] || exit 0
install -o root -g turnserver -m 640 "$RENEWED_LINEAGE/fullchain.pem" /etc/coturn/cert.pem
install -o root -g turnserver -m 640 "$RENEWED_LINEAGE/privkey.pem" /etc/coturn/key.pem
systemctl restart coturn
