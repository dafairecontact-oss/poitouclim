#!/bin/bash
# Teste une base temporaire en mono-utilisateur, sans socket, compte cloud ni serveur.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
initdb --locale=C --encoding=UTF8 --auth=trust --no-sync -D "$tmp/db" >/dev/null
{
  echo 'create role service_role bypassrls; create role authenticated; create role anon;'
  cat migrations/202612310001_devis.sql check.sql
  echo "select 'tests_locaux_ok';"
} > "$tmp/setup.sql"
# Le mode -j accepte un fichier SQL complet, découpé par les lignes vides après un point-virgule.
# Retirer ces lignes entre le début et la fin des corps PL/pgSQL.
sed '/^[[:space:]]*$/d' "$tmp/setup.sql" | postgres --single -j -D "$tmp/db" postgres >"$tmp/log" 2>&1
if grep -Eq 'ERROR|FATAL|PANIC' "$tmp/log" || ! grep -q 'tests_locaux_ok' "$tmp/log"; then
  cat "$tmp/log"
  exit 1
fi
echo 'PostgreSQL local, accès, RLS, doublon, conflit, limite et atomicité OK'
