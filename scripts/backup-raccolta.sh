#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# != 1 || ( -z ${PGSERVICE:-} && -z ${PGHOST:-} && -z ${BACKUP_SUPABASE_REF:-} ) ]]; then
  echo 'Imposta PGSERVICE, PGHOST o BACKUP_SUPABASE_REF e indica il file di backup.' >&2
  exit 1
fi

repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
folder=$(cd -- "$(dirname -- "$1")" && pwd -P)
if [[ "$folder/" == "$repo/"* ]]; then
  echo 'Salva il backup in una cartella privata fuori dal repository.' >&2
  exit 1
fi
target="$folder/$(basename -- "$1")"
if [[ -e "$target" || -L "$target" ]]; then
  echo 'Esiste già un backup con questo nome.' >&2
  exit 1
fi

temporary=$(mktemp "$folder/.raccolta.XXXXXXXX")
trap 'rm -f -- "$temporary"' EXIT
dump() {
  local -a role=()
  if [[ -n ${BACKUP_SUPABASE_REF:-} ]]; then
    # La CLI prepara la connessione temporanea per pg_dump. Non eseguire il suo script.
    local plan line key
    plan=$(supabase db dump --remote="$BACKUP_SUPABASE_REF" --data-only --dry-run --output-format text) || return 1
    unset PGSERVICE PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE
    while IFS= read -r line; do
      if [[ $line =~ ^export\ (PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE)=\"([a-zA-Z0-9._+/=-]+)\"$ ]]; then
        export "${BASH_REMATCH[1]}=${BASH_REMATCH[2]}"
      fi
    done <<< "$plan"
    for key in PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE; do
      if [[ -z ${!key:-} ]]; then echo "Connessione Supabase incompleta ($key)." >&2; return 1; fi
    done
    export PGSSLMODE=require
    role=(--role=postgres)
  fi
  pg_dump --no-password "${role[@]}" --format=custom --data-only --strict-names \
    --table=auth.users --table=auth.identities \
    --table=public.profili --table=public.contributi --table=public.foto \
    --table=public.utilizzi --table=public.revisori --table=public.avvisi \
    --table=public.accettazioni
}

if [[ ${BACKUP_CHIAVE+x} || $target == *.gpg ]]; then
  : "${BACKUP_CHIAVE:?Indica la chiave per la copia cifrata}"
  if [[ $target != *.gpg ]]; then echo 'Usa il suffisso .gpg per la copia cifrata.' >&2; exit 1; fi
  gpg_backup() {
    gpg --no-options --batch --pinentry-mode loopback --no-symkey-cache --passphrase-fd 3 \
      --output - "$@" 3< <(systemd-creds decrypt --user --name=cosenza3d-backup "$BACKUP_CHIAVE" -)
  }
  dump | gpg_backup --symmetric > "$temporary"
  gpg_backup --decrypt "$temporary" | pg_restore --exit-on-error --file=/dev/null
else
  (dump) > "$temporary"
  pg_restore --exit-on-error --file=/dev/null "$temporary"
fi
ln -- "$temporary" "$target"
