#!/usr/bin/env bash
# Copia il database e, salvo BACKUP_FOTO=0, le foto. Guida in docs/apertura.md.
set -euo pipefail
umask 077

: "${BACKUP_CARTELLA:?Indica la cartella privata dei backup}"
case ${BACKUP_FOTO-1} in
  0) foto=0 ;;
  1) foto=1; : "${R2_ENDPOINT:?}" "${R2_BUCKET:?}" "${R2_ACCESS_KEY_ID:?}" "${R2_SECRET_ACCESS_KEY:?}" ;;
  *) echo 'BACKUP_FOTO deve valere 0 o 1.' >&2; exit 1 ;;
esac

giorni=30
script=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
oggi=$(date +%F)
limite=$(date -d "$giorni days ago" +%F)

mkdir -p -- "$BACKUP_CARTELLA/database"
cd -- "$BACKUP_CARTELLA"
exec 9>.blocco
if ! flock -n 9; then
  echo 'Un’altra copia è ancora in corso.' >&2
  exit 1
fi

# Prima il database: ogni foto che cita è già nel bucket.
bash "$script/../backup-raccolta.sh" "database/raccolta-$(date +%F-%H%M%S).dump${BACKUP_CHIAVE:+.gpg}"

if (( foto )); then
  mkdir -p foto eliminate
  export RCLONE_CONFIG_R2_TYPE=s3 RCLONE_CONFIG_R2_PROVIDER=Cloudflare RCLONE_CONFIG_R2_REGION=auto \
    RCLONE_CONFIG_R2_ENDPOINT="$R2_ENDPOINT" RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
    RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
  for cartella in originali revisione; do
    # Una chiave non cambia mai contenuto, quindi basta confrontare le dimensioni.
    rclone --config /dev/null sync "r2:$R2_BUCKET/$cartella" "foto/$cartella" --size-only --fast-list \
      --backup-dir "eliminate/$oggi/$cartella" --max-delete "${BACKUP_MAX_ELIMINAZIONI:-100}"
  done
fi

for voce in database/raccolta-*.dump{,.gpg}; do
  if [[ $voce =~ ^database/raccolta-([0-9]{4}-[0-9]{2}-[0-9]{2})-[0-9]{6}\.dump(\.gpg)?$ && ${BASH_REMATCH[1]} < $limite ]]; then
    rm -f -- "$voce"
  fi
done
if (( foto )); then
  for voce in eliminate/*; do
    giorno=${voce##*/}
    if [[ $giorno =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && $giorno < $limite ]]; then rm -rf -- "$voce"; fi
  done
fi

gh variable set RACCOLTA_ULTIMO_BACKUP --repo CarloLucibello/cosenza3d-play --body "$(date -u +%FT%TZ)"
echo 'Copia del database completata e registrata.'
if (( foto )); then echo "Copia delle foto completata: $(find foto -type f | wc -l) file."; fi
