# syntax=docker/dockerfile:1
# Image produksi: Next.js + Payload + SQLite. Lihat DEPLOY.md.
FROM node:22-bookworm-slim AS dasar
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM dasar AS bangun
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
# NEXT_PUBLIC_SERVER_URL ikut tertanam saat build (sitemap, tautan di email): isi dengan alamat HTTPS situs yang sebenarnya.
ARG NEXT_PUBLIC_SERVER_URL
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
# Nilai di bawah hanya untuk proses build (database sementara, dibuang bersama layer ini). Nilai asli dibaca saat container jalan.
RUN PAYLOAD_SECRET=hanya-untuk-build DATABASE_URL=file:/tmp/build.db npm run build

FROM dasar AS jalan
ENV NODE_ENV=production
COPY --from=bangun /app /app
RUN mkdir -p /data public/media public/desain bukti-bayar backups && chown -R node:node /app /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/produk?limit=1').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npm", "start"]
