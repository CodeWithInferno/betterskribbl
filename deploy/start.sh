#!/bin/bash
# Runs the game server on a Google Cloud machine with Container-Optimized OS. The machine runs this at
# every start; run it again to update: `sudo google_metadata_script_runner startup`.
# Instance metadata: game-host (name for the certificate), game-origins (websites), game-version (git
# commit or branch). The database link comes from Secret Manager, secret `database-url`.
set -euo pipefail
meta() { curl -sf -H 'Metadata-Flavor: Google' "http://metadata.google.internal/computeMetadata/v1/$1"; }
field() { sed -E "s/.*\"$1\": *\"([^\"]+)\".*/\1/"; }
HOSTS=$(meta instance/attributes/game-host)
ORIGINS=$(meta instance/attributes/game-origins)
VERSION=$(meta instance/attributes/game-version)
ID=$(meta instance/id | md5sum | sed -E 's/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/\1-\2-\3-\4-\5/')
DIR=/var/lib/game; mkdir -p "$DIR/src" "$DIR/caddy"; cd "$DIR"

TOKEN=$(meta instance/service-accounts/default/token | tr -d '\n' | field access_token)
SECRET=$(curl -sf -H "Authorization: Bearer $TOKEN" \
  "https://secretmanager.googleapis.com/v1/projects/$(meta project/project-id)/secrets/database-url/versions/latest:access" | tr -d '\n' | field data)
(umask 077; echo "DATABASE_URL=$(echo "$SECRET" | base64 -d)" > env)

# Build first, so the old server keeps playing until the new one is ready.
if ! docker image inspect "game:$VERSION" >/dev/null 2>&1; then
  rm -rf src; mkdir src
  curl -sfL "https://github.com/codewithinferno/betterskribbl/archive/$VERSION.tar.gz" | tar xz --strip-components=1 -C src
  docker build -t "game:$VERSION" src
fi

iptables -C INPUT -p tcp -m multiport --dports 80,443 -j ACCEPT 2>/dev/null || iptables -A INPUT -p tcp -m multiport --dports 80,443 -j ACCEPT
iptables -C INPUT -p udp --dport 443 -j ACCEPT 2>/dev/null || iptables -A INPUT -p udp --dport 443 -j ACCEPT

# Both use the machine's own network: Docker's would cost a second pass over every stroke.
# Stopping hands every room over through the database; the new server picks them up.
docker stop -t 15 game >/dev/null 2>&1 || true
docker rm game >/dev/null 2>&1 || true
docker run -d --name game --network host --restart always --env-file env -e ALLOWED_ORIGINS="$ORIGINS" -e SERVER_ID="$ID" \
  --ulimit nofile=100000:100000 --log-opt max-size=20m --log-opt max-file=5 "game:$VERSION"

printf '%s {\n  reverse_proxy localhost:8080 {\n    stream_close_delay 5m\n  }\n}\n' "$HOSTS" > caddy/Caddyfile
if docker inspect caddy >/dev/null 2>&1; then
  docker start caddy; docker exec caddy caddy reload --config /etc/caddy/Caddyfile
else
  docker run -d --name caddy --network host --restart always \
    -v "$DIR/caddy:/etc/caddy" -v caddy_data:/data --ulimit nofile=100000:100000 --log-opt max-size=20m caddy:2-alpine
fi
docker image prune -af --filter 'until=168h' >/dev/null
echo "game $VERSION is running"
