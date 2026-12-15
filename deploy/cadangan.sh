#!/bin/sh
# Cadangan harian database + foto + bukti bayar (menyimpan 14 terakhir di ./data/backups).
# Pasang di cron server (ubah /opt/divisi-alumunium ke folder proyek), misalnya tiap hari 02.00:
#   0 2 * * * /opt/divisi-alumunium/deploy/cadangan.sh >> /var/log/cadangan-divisi.log 2>&1
# Salin juga folder data/backups ke tempat lain (Google Drive/rclone/disk lain). Cadangan di server yang sama
# tidak menolong bila servernya hilang.
set -e
cd "$(dirname "$0")/.."
docker compose exec -T app npm run backup
