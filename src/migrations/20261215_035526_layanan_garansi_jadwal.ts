import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`produk_jaminan\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`cakupan\` text NOT NULL,
  	\`bulan\` numeric DEFAULT 12 NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`produk_jaminan_order_idx\` ON \`produk_jaminan\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`produk_jaminan_parent_id_idx\` ON \`produk_jaminan\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_produk_v_version_jaminan\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`cakupan\` text NOT NULL,
  	\`bulan\` numeric DEFAULT 12 NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_produk_v_version_jaminan_order_idx\` ON \`_produk_v_version_jaminan\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_produk_v_version_jaminan_parent_id_idx\` ON \`_produk_v_version_jaminan\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`klaim_garansi_foto\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`berkas_id\` integer NOT NULL,
  	FOREIGN KEY (\`berkas_id\`) REFERENCES \`bukti_bayar\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`klaim_garansi\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`klaim_garansi_foto_order_idx\` ON \`klaim_garansi_foto\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`klaim_garansi_foto_parent_id_idx\` ON \`klaim_garansi_foto\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`klaim_garansi_foto_berkas_idx\` ON \`klaim_garansi_foto\` (\`berkas_id\`);`)
  await db.run(sql`CREATE TABLE \`klaim_garansi\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nomor\` text,
  	\`status\` text DEFAULT 'baru' NOT NULL,
  	\`penawaran_id\` integer NOT NULL,
  	\`nama_item\` text,
  	\`judul\` text NOT NULL,
  	\`deskripsi\` text NOT NULL,
  	\`jadwal_perbaikan\` text,
  	\`ditangani_oleh\` text,
  	\`tanggapan\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`penawaran_id\`) REFERENCES \`penawaran\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`klaim_garansi_nomor_idx\` ON \`klaim_garansi\` (\`nomor\`);`)
  await db.run(sql`CREATE INDEX \`klaim_garansi_status_idx\` ON \`klaim_garansi\` (\`status\`);`)
  await db.run(sql`CREATE INDEX \`klaim_garansi_penawaran_idx\` ON \`klaim_garansi\` (\`penawaran_id\`);`)
  await db.run(sql`CREATE INDEX \`klaim_garansi_updated_at_idx\` ON \`klaim_garansi\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`klaim_garansi_created_at_idx\` ON \`klaim_garansi\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`pengaturan_layanan\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`garansi_bawaan_bulan\` numeric DEFAULT 12,
  	\`kapasitas_pasang_per_hari\` numeric DEFAULT 3,
  	\`ketentuan_garansi\` text DEFAULT 'Garansi mulai berlaku pada tanggal serah terima dan aktif setelah pesanan lunas.
  Garansi mencakup cacat bahan dan cacat pemasangan sesuai cakupan tiap produk.
  Tidak termasuk: kaca pecah akibat benturan atau tekanan dari luar, goresan, kerusakan karena bencana, serta perubahan atau perbaikan oleh pihak lain tanpa sepengetahuan kami.
  Klaim diajukan lewat halaman pesanan di website dengan foto dan penjelasan kerusakan. Tim kami menanggapi dan menjadwalkan perbaikan.
  Pemeriksaan lokasi untuk klaim yang sah tidak dipungut biaya di area layanan.',
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`ALTER TABLE \`penawaran_items\` ADD \`jaminan\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`revisi\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`berlaku_sampai\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`alasan_batal\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`jadwal_pasang\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`tim_pasang\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`catatan_pasang\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`jadwal_pasang_dikonfirmasi\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`tanggal_selesai\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`permintaan_jadwal_ulang\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`pengingat_pasang_pada\` text;`)
  await db.run(sql`ALTER TABLE \`penawaran\` ADD \`pengingat_berlaku_pada\` text;`)
  await db.run(sql`ALTER TABLE \`pembayaran\` ADD \`pengingat_ke\` numeric DEFAULT 0;`)
  await db.run(sql`ALTER TABLE \`pembayaran\` ADD \`pengingat_pada\` text;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`klaim_garansi_id\` integer REFERENCES klaim_garansi(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_klaim_garansi_id_idx\` ON \`payload_locked_documents_rels\` (\`klaim_garansi_id\`);`)
  await db.run(sql`ALTER TABLE \`pengaturan_bayar\` ADD \`batas_pelunasan_hari\` numeric DEFAULT 7;`)
  await db.run(sql`ALTER TABLE \`pengaturan_bayar\` ADD \`masa_berlaku_penawaran_hari\` numeric DEFAULT 14;`)
  await db.run(sql`ALTER TABLE \`pengaturan_bayar\` ADD \`pengingat_jam\` numeric DEFAULT 24;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`produk_jaminan\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_jaminan\`;`)
  await db.run(sql`DROP TABLE \`klaim_garansi_foto\`;`)
  await db.run(sql`DROP TABLE \`klaim_garansi\`;`)
  await db.run(sql`DROP TABLE \`pengaturan_layanan\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`produk_id\` integer,
  	\`penawaran_id\` integer,
  	\`pembayaran_id\` integer,
  	\`pesan_id\` integer,
  	\`pesan_umum_id\` integer,
  	\`desain_id\` integer,
  	\`bukti_bayar_id\` integer,
  	\`proyek_id\` integer,
  	\`testimoni_id\` integer,
  	\`users_id\` integer,
  	\`media_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`produk_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`penawaran_id\`) REFERENCES \`penawaran\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pembayaran_id\`) REFERENCES \`pembayaran\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pesan_id\`) REFERENCES \`pesan\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pesan_umum_id\`) REFERENCES \`pesan_umum\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`desain_id\`) REFERENCES \`desain\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`bukti_bayar_id\`) REFERENCES \`bukti_bayar\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`proyek_id\`) REFERENCES \`proyek\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`testimoni_id\`) REFERENCES \`testimoni\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`media_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "produk_id", "penawaran_id", "pembayaran_id", "pesan_id", "pesan_umum_id", "desain_id", "bukti_bayar_id", "proyek_id", "testimoni_id", "users_id", "media_id") SELECT "id", "order", "parent_id", "path", "produk_id", "penawaran_id", "pembayaran_id", "pesan_id", "pesan_umum_id", "desain_id", "bukti_bayar_id", "proyek_id", "testimoni_id", "users_id", "media_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_produk_id_idx\` ON \`payload_locked_documents_rels\` (\`produk_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_penawaran_id_idx\` ON \`payload_locked_documents_rels\` (\`penawaran_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pembayaran_id_idx\` ON \`payload_locked_documents_rels\` (\`pembayaran_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pesan_id_idx\` ON \`payload_locked_documents_rels\` (\`pesan_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pesan_umum_id_idx\` ON \`payload_locked_documents_rels\` (\`pesan_umum_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_desain_id_idx\` ON \`payload_locked_documents_rels\` (\`desain_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_bukti_bayar_id_idx\` ON \`payload_locked_documents_rels\` (\`bukti_bayar_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_proyek_id_idx\` ON \`payload_locked_documents_rels\` (\`proyek_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_testimoni_id_idx\` ON \`payload_locked_documents_rels\` (\`testimoni_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`ALTER TABLE \`penawaran_items\` DROP COLUMN \`jaminan\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`revisi\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`berlaku_sampai\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`alasan_batal\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`jadwal_pasang\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`tim_pasang\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`catatan_pasang\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`jadwal_pasang_dikonfirmasi\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`tanggal_selesai\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`permintaan_jadwal_ulang\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`pengingat_pasang_pada\`;`)
  await db.run(sql`ALTER TABLE \`penawaran\` DROP COLUMN \`pengingat_berlaku_pada\`;`)
  await db.run(sql`ALTER TABLE \`pembayaran\` DROP COLUMN \`pengingat_ke\`;`)
  await db.run(sql`ALTER TABLE \`pembayaran\` DROP COLUMN \`pengingat_pada\`;`)
  await db.run(sql`ALTER TABLE \`pengaturan_bayar\` DROP COLUMN \`batas_pelunasan_hari\`;`)
  await db.run(sql`ALTER TABLE \`pengaturan_bayar\` DROP COLUMN \`masa_berlaku_penawaran_hari\`;`)
  await db.run(sql`ALTER TABLE \`pengaturan_bayar\` DROP COLUMN \`pengingat_jam\`;`)
}
