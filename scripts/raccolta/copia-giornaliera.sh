#!/usr/bin/env bash
# Copia database e foto della raccolta. Installazione e ripristino in docs/apertura.md.
set -euo pipefail
umask 077

: "${BACKUP_CARTELLA:?Indica la cartella privata dei backup}"
: "${R2_ENDPOINT:?}" "${R2_BUCKET:?}" "${R2_ACCESS_KEY_ID:?}" "${R2_SECRET_ACCESS_KEY:?}"

# L'informativa promette 30 giorni: due di margine per l'attesa della copia e della pulizia successive.
giorni=28
script=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
oggi=$(date +%F)
limite=$(date -d "$giorni days ago" +%F)

mkdir -p -- "$BACKUP_CARTELLA"/{database,foto,eliminate}
cd -- "$BACKUP_CARTELLA"
exec 9>.blocco
if ! flock -n 9; then
  echo 'Un’altra copia è ancora in corso.' >&2
  exit 1
fi

# Prima il database: ogni foto che cita è già nel bucket.
bash "$script/../backup-raccolta.sh" "database/raccolta-$(date +%F-%H%M%S).dump"

export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare RCLONE_CONFIG_R2_REGION=auto \
  RCLONE_CONFIG_R2_ENDPOINT="$R2_ENDPOINT" RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
  RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
for cartella in originali revisione; do
  # Una chiave non cambia mai contenuto, quindi basta confrontare le dimensioni.
  rclone --config /dev/null sync "r2:$R2_BUCKET/$cartella" "foto/$cartella" --size-only --fast-list \
    --backup-dir "eliminate/$oggi/$cartella" --max-delete "${BACKUP_MAX_ELIMINAZIONI:-100}"
done

for voce in database/raccolta-*.dump eliminate/*; do
  nome=${voce##*/}
  giorno=${nome#raccolta-}
  giorno=${giorno:0:10}
  if [[ $giorno =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && $giorno < $limite ]]; then rm -rf -- "$voce"; fi
done

gh variable set RACCOLTA_ULTIMO_BACKUP --repo CarloLucibello/Cosenza3d --body "$(date -u +%FT%TZ)"
echo "Copia completata: $(find foto -type f | wc -l) file di foto, $(du -sh . | cut -f1) in tutto."
