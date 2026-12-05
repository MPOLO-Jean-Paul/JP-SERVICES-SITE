#!/usr/bin/env bash
# Test de recette uniquement : données fictives, PostgreSQL local ou conteneur de CI.
set -euo pipefail
umask 077
export PGHOST=127.0.0.1
export PGPORT="${PGPORT:-5432}"
export PGUSER="${PGUSER:-jp}"
export PGDATABASE=postgres
unset PGSERVICE PGSERVICEFILE PGHOSTADDR PGOPTIONS

tmp="$(mktemp -d)"
suffix="${tmp##*.}"
suffix="${suffix,,}"
[[ "$suffix" =~ ^[a-z0-9]+$ ]] || { echo "Identifiant de recette invalide."; exit 1; }
source_db="jp_recette_source_$suffix"
target_db="jp_recette_restore_$suffix"
made_source=0
made_target=0

pg() {
  if [[ -n "${PG_TEST_CONTAINER:-}" ]]; then
    docker exec -i -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGPASSWORD "$PG_TEST_CONTAINER" "$@"
  else
    command "$@"
  fi
}

cleanup() {
  if (( made_target )); then pg dropdb --if-exists "$target_db" >/dev/null || true; fi
  if (( made_source )); then pg dropdb --if-exists "$source_db" >/dev/null || true; fi
  rm -f "$tmp/jp.backup"
  rmdir "$tmp"
}
trap cleanup EXIT

cd "$(dirname "${BASH_SOURCE[0]}")/.."
pg createdb "$source_db"
made_source=1
pg createdb "$target_db"
made_target=1
for migration in drizzle/*.sql; do
  pg psql -X -q -v ON_ERROR_STOP=1 -d "$source_db" < "$migration"
done

pg psql -X -q -v ON_ERROR_STOP=1 -d "$source_db" <<'SQL'
INSERT INTO partenariat_demandes
  (organisation, contact_nom, email, type_partenariat, message, statut)
VALUES ('Organisation de recette', 'Contact fictif', 'recette@example.test', 'formation',
        'Proposition fictive de recette.', 'nouvelle');
INSERT INTO admin_access_codes (fingerprint) VALUES (repeat('a', 64));
SQL

pg pg_dump -Fc --no-owner --no-privileges -d "$source_db" > "$tmp/jp.backup"
test -s "$tmp/jp.backup"
pg pg_restore --exit-on-error --no-owner --no-privileges -d "$target_db" < "$tmp/jp.backup"

pg psql -X -q -v ON_ERROR_STOP=1 -d "$target_db" <<'SQL'
DO $$
BEGIN
  IF (SELECT count(*) FROM partenariat_demandes
      WHERE email = 'recette@example.test' AND organisation = 'Organisation de recette'
        AND statut = 'nouvelle' AND message = 'Proposition fictive de recette.') <> 1
  THEN RAISE EXCEPTION 'Demande métier perdue ou altérée'; END IF;
  IF (SELECT count(*) FROM admin_access_codes WHERE fingerprint = repeat('a', 64)) <> 1
  THEN RAISE EXCEPTION 'Historique de consommation du code non restauré'; END IF;
  IF NOT EXISTS (
    SELECT FROM information_schema.columns WHERE table_schema = 'public'
      AND table_name = 'sessions' AND column_name = 'admin_credential'
  ) THEN RAISE EXCEPTION 'Colonne de sécurité des sessions non restaurée'; END IF;
END
$$;
SQL

echo "Restauration vérifiée : demande de partenariat, code consommé et schéma des sessions."
