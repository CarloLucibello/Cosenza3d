#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ $# != 1 || ( -z ${PGSERVICE:-} && -z ${PGHOST:-} ) ]]; then
  echo 'Imposta PGSERVICE o PGHOST e indica il percorso del file di backup.' >&2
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
pg_dump --format=custom --data-only --strict-names --file="$temporary" \
  --table=auth.users --table=auth.identities \
  --table=public.profili --table=public.contributi --table=public.foto \
  --table=public.utilizzi --table=public.revisori --table=public.avvisi
pg_restore --list "$temporary" >/dev/null
ln -- "$temporary" "$target"
