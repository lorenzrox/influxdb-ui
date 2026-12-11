#!/bin/sh
set -eu
umask 077

if [ ! -f /credentials/operator-token ]; then
  od -An -N32 -tx1 /dev/urandom | tr -d ' \n' > /credentials/operator-token
fi
if [ ! -f /credentials/password ]; then
  od -An -N32 -tx1 /dev/urandom | tr -d ' \n' > /credentials/password
fi
if [ ! -f /credentials/cookie-secret ]; then
  dd if=/dev/urandom of=/credentials/cookie-secret bs=32 count=1 2>/dev/null
fi
cat /etc/ssl/certs/ca-certificates.crt > /credentials/ca-bundle.crt
if [ -f /certs/keycloak-ca.pem ]; then
  printf '\n' >> /credentials/ca-bundle.crt
  cat /certs/keycloak-ca.pem >> /credentials/ca-bundle.crt
fi

token=$(cat /credentials/operator-token)
case "$token" in
  *[!0-9a-f]*|'') echo 'Invalid operator token' >&2; exit 1 ;;
esac
printf 'proxy_set_header Authorization "Token %s";\n' "$token" > /credentials/operator-header.conf
chmod 0444 /credentials/password /credentials/operator-token /credentials/cookie-secret /credentials/operator-header.conf /credentials/ca-bundle.crt
