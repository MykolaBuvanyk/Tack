#!/bin/sh

set -eu

db_container="supabase_db_Tack"
realtime_container="supabase_realtime_Tack"

docker inspect "$db_container" >/dev/null
docker inspect "$realtime_container" >/dev/null

docker restart "$realtime_container" >/dev/null

attempt=0
while [ "$attempt" -lt 30 ]; do
  status="$(docker inspect --format '{{.State.Health.Status}}' "$realtime_container")"

  if [ "$status" = "healthy" ]; then
    docker exec "$db_container" sh -c \
      'PGPASSWORD="$POSTGRES_PASSWORD" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -c "update _realtime.tenants set private_only = true, updated_at = now() where private_only is distinct from true;"' \
      >/dev/null
    exit 0
  fi

  attempt=$((attempt + 1))
  sleep 1
done

echo "Supabase Realtime did not become healthy after restart." >&2
exit 1
