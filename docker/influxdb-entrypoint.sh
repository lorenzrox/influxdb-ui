#!/bin/sh
set -eu

/usr/local/bin/ui-config
exec /entrypoint.sh "$@"
