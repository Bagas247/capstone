// Migrasi awal: seluruh skema (katalog, penawaran, pembayaran, pesan, pengaturan).
// Sengaja memakai IF NOT EXISTS supaya aman dijalankan pada database baru maupun database lama yang dibuat lewat mode dev (push).
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_model\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`bentuk\` text NOT NULL,
  	\`tambahan_per_m2\` numeric,
  	\`keterangan\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_model_order_idx\` ON \`produk_model\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_model_parent_id_idx\` ON \`produk_model\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_warna\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`hex\` text DEFAULT '#c9cdd1' NOT NULL,
  	\`tambahan_per_m2\` numeric,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_warna_order_idx\` ON \`produk_warna\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_warna_parent_id_idx\` ON \`produk_warna\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_kaca\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`tebal_mm\` numeric,
  	\`tambahan_per_m2\` numeric,
  	\`warna_hex\` text DEFAULT '#bfe3d6',
  	\`opasitas\` numeric DEFAULT 0.3,
  	\`buram\` integer,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_kaca_order_idx\` ON \`produk_kaca\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_kaca_parent_id_idx\` ON \`produk_kaca\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_ukuran_standar\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`lebar\` numeric NOT NULL,
  	\`tinggi\` numeric NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_ukuran_standar_order_idx\` ON \`produk_ukuran_standar\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_ukuran_standar_parent_id_idx\` ON \`produk_ukuran_standar\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_aksesoris\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`harga\` numeric NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_aksesoris_order_idx\` ON \`produk_aksesoris\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_aksesoris_parent_id_idx\` ON \`produk_aksesoris\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_fitur\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`teks\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_fitur_order_idx\` ON \`produk_fitur\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_fitur_parent_id_idx\` ON \`produk_fitur\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk_foto\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`gambar_id\` integer NOT NULL,
  	FOREIGN KEY (\`gambar_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_foto_order_idx\` ON \`produk_foto\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_foto_parent_id_idx\` ON \`produk_foto\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_foto_gambar_idx\` ON \`produk_foto\` (\`gambar_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`produk\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`kategori\` text DEFAULT 'Pintu',
  	\`slot_ruangan\` text,
  	\`urutan\` numeric DEFAULT 10,
  	\`tampil\` integer DEFAULT true,
  	\`ringkasan\` text,
  	\`deskripsi\` text,
  	\`harga_dasar_per_m2\` numeric NOT NULL,
  	\`harga_minimum\` numeric,
  	\`garansi\` text DEFAULT '1 tahun rangka & pemasangan',
  	\`estimasi_pengerjaan\` text DEFAULT '7–14 hari kerja',
  	\`label_tinggi\` text DEFAULT 'Tinggi',
  	\`ukuran_lebar_min\` numeric DEFAULT 60,
  	\`ukuran_lebar_max\` numeric DEFAULT 300,
  	\`ukuran_lebar_default\` numeric DEFAULT 90,
  	\`ukuran_tinggi_min\` numeric DEFAULT 60,
  	\`ukuran_tinggi_max\` numeric DEFAULT 300,
  	\`ukuran_tinggi_default\` numeric DEFAULT 210,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`produk_slug_idx\` ON \`produk\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_updated_at_idx\` ON \`produk\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`produk_created_at_idx\` ON \`produk\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_model\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`bentuk\` text NOT NULL,
  	\`tambahan_per_m2\` numeric,
  	\`keterangan\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_model_order_idx\` ON \`_produk_v_version_model\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_model_parent_id_idx\` ON \`_produk_v_version_model\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_warna\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`hex\` text DEFAULT '#c9cdd1' NOT NULL,
  	\`tambahan_per_m2\` numeric,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_warna_order_idx\` ON \`_produk_v_version_warna\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_warna_parent_id_idx\` ON \`_produk_v_version_warna\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_kaca\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`tebal_mm\` numeric,
  	\`tambahan_per_m2\` numeric,
  	\`warna_hex\` text DEFAULT '#bfe3d6',
  	\`opasitas\` numeric DEFAULT 0.3,
  	\`buram\` integer,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_kaca_order_idx\` ON \`_produk_v_version_kaca\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_kaca_parent_id_idx\` ON \`_produk_v_version_kaca\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_ukuran_standar\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`label\` text NOT NULL,
  	\`lebar\` numeric NOT NULL,
  	\`tinggi\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_ukuran_standar_order_idx\` ON \`_produk_v_version_ukuran_standar\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_ukuran_standar_parent_id_idx\` ON \`_produk_v_version_ukuran_standar\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_aksesoris\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`harga\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_aksesoris_order_idx\` ON \`_produk_v_version_aksesoris\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_aksesoris_parent_id_idx\` ON \`_produk_v_version_aksesoris\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_fitur\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`teks\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_fitur_order_idx\` ON \`_produk_v_version_fitur\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_fitur_parent_id_idx\` ON \`_produk_v_version_fitur\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v_version_foto\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`gambar_id\` integer NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`gambar_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_produk_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_foto_order_idx\` ON \`_produk_v_version_foto\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_foto_parent_id_idx\` ON \`_produk_v_version_foto\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_foto_gambar_idx\` ON \`_produk_v_version_foto\` (\`gambar_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`_produk_v\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`parent_id\` integer,
  	\`version_nama\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_kategori\` text DEFAULT 'Pintu',
  	\`version_slot_ruangan\` text,
  	\`version_urutan\` numeric DEFAULT 10,
  	\`version_tampil\` integer DEFAULT true,
  	\`version_ringkasan\` text,
  	\`version_deskripsi\` text,
  	\`version_harga_dasar_per_m2\` numeric NOT NULL,
  	\`version_harga_minimum\` numeric,
  	\`version_garansi\` text DEFAULT '1 tahun rangka & pemasangan',
  	\`version_estimasi_pengerjaan\` text DEFAULT '7–14 hari kerja',
  	\`version_label_tinggi\` text DEFAULT 'Tinggi',
  	\`version_ukuran_lebar_min\` numeric DEFAULT 60,
  	\`version_ukuran_lebar_max\` numeric DEFAULT 300,
  	\`version_ukuran_lebar_default\` numeric DEFAULT 90,
  	\`version_ukuran_tinggi_min\` numeric DEFAULT 60,
  	\`version_ukuran_tinggi_max\` numeric DEFAULT 300,
  	\`version_ukuran_tinggi_default\` numeric DEFAULT 210,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_parent_idx\` ON \`_produk_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_version_slug_idx\` ON \`_produk_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_version_updated_at_idx\` ON \`_produk_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_version_version_created_at_idx\` ON \`_produk_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_created_at_idx\` ON \`_produk_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`_produk_v_updated_at_idx\` ON \`_produk_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`penawaran_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`produk_id\` integer NOT NULL,
  	\`nama_produk\` text,
  	\`ringkasan\` text,
  	\`harga_satuan\` numeric,
  	\`subtotal\` numeric,
  	\`konfigurasi\` text,
  	FOREIGN KEY (\`produk_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`penawaran\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_items_order_idx\` ON \`penawaran_items\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_items_parent_id_idx\` ON \`penawaran_items\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_items_produk_idx\` ON \`penawaran_items\` (\`produk_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`penawaran_riwayat_status\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`status\` text,
  	\`waktu\` text,
  	\`oleh\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`penawaran\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_riwayat_status_order_idx\` ON \`penawaran_riwayat_status\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_riwayat_status_parent_id_idx\` ON \`penawaran_riwayat_status\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`penawaran\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nomor\` text,
  	\`status\` text DEFAULT 'baru',
  	\`status_bayar\` text DEFAULT 'belum',
  	\`estimasi\` numeric,
  	\`desain_id\` integer,
  	\`nama\` text NOT NULL,
  	\`email\` text,
  	\`whatsapp\` text,
  	\`alamat\` text,
  	\`catatan\` text,
  	\`pelanggan_id\` integer,
  	\`jadwal_survei\` text,
  	\`harga_final\` numeric,
  	\`pesan_untuk_pembeli\` text,
  	\`catatan_admin\` text,
  	\`persen_dp\` numeric,
  	\`total_dibayar\` numeric DEFAULT 0,
  	\`disetujui_pada\` text,
  	\`pilihan_bayar\` text,
  	\`token\` text,
  	\`situs\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`desain_id\`) REFERENCES \`desain\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`pelanggan_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_nomor_idx\` ON \`penawaran\` (\`nomor\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_status_bayar_idx\` ON \`penawaran\` (\`status_bayar\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_desain_idx\` ON \`penawaran\` (\`desain_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_email_idx\` ON \`penawaran\` (\`email\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_pelanggan_idx\` ON \`penawaran\` (\`pelanggan_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_token_idx\` ON \`penawaran\` (\`token\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_updated_at_idx\` ON \`penawaran\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`penawaran_created_at_idx\` ON \`penawaran\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`pembayaran\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nomor\` text,
  	\`status\` text DEFAULT 'menunggu' NOT NULL,
  	\`penawaran_id\` integer NOT NULL,
  	\`jenis\` text DEFAULT 'dp' NOT NULL,
  	\`jumlah\` numeric NOT NULL,
  	\`metode\` text,
  	\`metode_detail\` text,
  	\`tenggat\` text,
  	\`dibayar_pada\` text,
  	\`diverifikasi_oleh\` text,
  	\`bukti_id\` integer,
  	\`catatan_pembeli\` text,
  	\`alasan_tolak\` text,
  	\`order_id_gateway\` text,
  	\`snap_token\` text,
  	\`redirect_url\` text,
  	\`gateway_dibuat\` text,
  	\`log_gateway\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`penawaran_id\`) REFERENCES \`penawaran\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`bukti_id\`) REFERENCES \`bukti_bayar\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`pembayaran_nomor_idx\` ON \`pembayaran\` (\`nomor\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pembayaran_status_idx\` ON \`pembayaran\` (\`status\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pembayaran_penawaran_idx\` ON \`pembayaran\` (\`penawaran_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pembayaran_bukti_idx\` ON \`pembayaran\` (\`bukti_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pembayaran_order_id_gateway_idx\` ON \`pembayaran\` (\`order_id_gateway\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pembayaran_updated_at_idx\` ON \`pembayaran\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pembayaran_created_at_idx\` ON \`pembayaran\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`pesan\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`penawaran_id\` integer NOT NULL,
  	\`dari\` text,
  	\`nama\` text,
  	\`isi\` text NOT NULL,
  	\`dibaca_pembeli\` integer DEFAULT false,
  	\`dibaca_staf\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`penawaran_id\`) REFERENCES \`penawaran\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pesan_penawaran_idx\` ON \`pesan\` (\`penawaran_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pesan_dari_idx\` ON \`pesan\` (\`dari\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pesan_updated_at_idx\` ON \`pesan\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pesan_created_at_idx\` ON \`pesan\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`pesan_umum\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`email\` text NOT NULL,
  	\`isi\` text NOT NULL,
  	\`status\` text DEFAULT 'baru',
  	\`balasan\` text,
  	\`dibalas_pada\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pesan_umum_updated_at_idx\` ON \`pesan_umum\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pesan_umum_created_at_idx\` ON \`pesan_umum\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`desain\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`alt\` text DEFAULT 'Desain dari showroom 3D',
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`focal_x\` numeric,
  	\`focal_y\` numeric
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`desain_updated_at_idx\` ON \`desain\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`desain_created_at_idx\` ON \`desain\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`desain_filename_idx\` ON \`desain\` (\`filename\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`bukti_bayar\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`keterangan\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`focal_x\` numeric,
  	\`focal_y\` numeric
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`bukti_bayar_updated_at_idx\` ON \`bukti_bayar\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`bukti_bayar_created_at_idx\` ON \`bukti_bayar\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`bukti_bayar_filename_idx\` ON \`bukti_bayar\` (\`filename\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`proyek\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`judul\` text NOT NULL,
  	\`lokasi\` text NOT NULL,
  	\`tahun\` numeric DEFAULT 2026 NOT NULL,
  	\`tampil\` integer DEFAULT true,
  	\`foto_id\` integer NOT NULL,
  	\`keterangan\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`foto_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_foto_idx\` ON \`proyek\` (\`foto_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_updated_at_idx\` ON \`proyek\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_created_at_idx\` ON \`proyek\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`proyek_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`produk_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`proyek\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`produk_id\`) REFERENCES \`produk\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_rels_order_idx\` ON \`proyek_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_rels_parent_idx\` ON \`proyek_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_rels_path_idx\` ON \`proyek_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`proyek_rels_produk_id_idx\` ON \`proyek_rels\` (\`produk_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`testimoni\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text NOT NULL,
  	\`kota\` text,
  	\`tampil\` integer DEFAULT true,
  	\`isi\` text NOT NULL,
  	\`proyek_id\` integer,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`proyek_id\`) REFERENCES \`proyek\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`testimoni_proyek_idx\` ON \`testimoni\` (\`proyek_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`testimoni_updated_at_idx\` ON \`testimoni\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`testimoni_created_at_idx\` ON \`testimoni\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`users_roles\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` integer NOT NULL,
  	\`value\` text,
  	\`id\` integer PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`users_roles_order_idx\` ON \`users_roles\` (\`order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`users_roles_parent_idx\` ON \`users_roles\` (\`parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`users_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`users_sessions_order_idx\` ON \`users_sessions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`users_sessions_parent_id_idx\` ON \`users_sessions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`users\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`whatsapp\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`email\` text NOT NULL,
  	\`reset_password_token\` text,
  	\`reset_password_expiration\` text,
  	\`salt\` text,
  	\`hash\` text,
  	\`reset_password_requested_at\` text,
  	\`login_attempts\` numeric DEFAULT 0,
  	\`lock_until\` text
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`users_updated_at_idx\` ON \`users\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`users_created_at_idx\` ON \`users\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`users_email_idx\` ON \`users\` (\`email\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`media\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`alt\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`focal_x\` numeric,
  	\`focal_y\` numeric
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`media_updated_at_idx\` ON \`media\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`media_created_at_idx\` ON \`media\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`media_filename_idx\` ON \`media\` (\`filename\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`payload_kv\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`key\` text NOT NULL,
  	\`data\` text NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX IF NOT EXISTS \`payload_kv_key_idx\` ON \`payload_kv\` (\`key\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`payload_locked_documents\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`global_slug\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_global_slug_idx\` ON \`payload_locked_documents\` (\`global_slug\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_updated_at_idx\` ON \`payload_locked_documents\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_created_at_idx\` ON \`payload_locked_documents\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`payload_locked_documents_rels\` (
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
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_produk_id_idx\` ON \`payload_locked_documents_rels\` (\`produk_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_penawaran_id_idx\` ON \`payload_locked_documents_rels\` (\`penawaran_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_pembayaran_id_idx\` ON \`payload_locked_documents_rels\` (\`pembayaran_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_pesan_id_idx\` ON \`payload_locked_documents_rels\` (\`pesan_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_pesan_umum_id_idx\` ON \`payload_locked_documents_rels\` (\`pesan_umum_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_desain_id_idx\` ON \`payload_locked_documents_rels\` (\`desain_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_bukti_bayar_id_idx\` ON \`payload_locked_documents_rels\` (\`bukti_bayar_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_proyek_id_idx\` ON \`payload_locked_documents_rels\` (\`proyek_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_testimoni_id_idx\` ON \`payload_locked_documents_rels\` (\`testimoni_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_locked_documents_rels_media_id_idx\` ON \`payload_locked_documents_rels\` (\`media_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`payload_preferences\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`key\` text,
  	\`value\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_key_idx\` ON \`payload_preferences\` (\`key\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_updated_at_idx\` ON \`payload_preferences\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_created_at_idx\` ON \`payload_preferences\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`payload_preferences_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_preferences\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_rels_order_idx\` ON \`payload_preferences_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_rels_parent_idx\` ON \`payload_preferences_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_rels_path_idx\` ON \`payload_preferences_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_preferences_rels_users_id_idx\` ON \`payload_preferences_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`payload_migrations\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`batch\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_migrations_updated_at_idx\` ON \`payload_migrations\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`payload_migrations_created_at_idx\` ON \`payload_migrations\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`perusahaan_statistik\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`angka\` text NOT NULL,
  	\`label\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`perusahaan\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_statistik_order_idx\` ON \`perusahaan_statistik\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_statistik_parent_id_idx\` ON \`perusahaan_statistik\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`perusahaan_keunggulan\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`judul\` text NOT NULL,
  	\`teks\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`perusahaan\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_keunggulan_order_idx\` ON \`perusahaan_keunggulan\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_keunggulan_parent_id_idx\` ON \`perusahaan_keunggulan\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`perusahaan_proses_kerja\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`judul\` text NOT NULL,
  	\`teks\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`perusahaan\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_proses_kerja_order_idx\` ON \`perusahaan_proses_kerja\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_proses_kerja_parent_id_idx\` ON \`perusahaan_proses_kerja\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`perusahaan_faq\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`tanya\` text NOT NULL,
  	\`jawab\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`perusahaan\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_faq_order_idx\` ON \`perusahaan_faq\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_faq_parent_id_idx\` ON \`perusahaan_faq\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`perusahaan\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`nama\` text DEFAULT 'PT Rangka Kaca Nusantara' NOT NULL,
  	\`nama_pendek\` text DEFAULT 'Rangka Kaca',
  	\`tahun_berdiri\` numeric DEFAULT 2009,
  	\`area_layanan\` text DEFAULT 'Jabodetabek',
  	\`logo_id\` integer,
  	\`judul_hero\` text NOT NULL,
  	\`subjudul_hero\` text,
  	\`tentang\` text,
  	\`syarat_penawaran\` text,
  	\`penandatangan\` text,
  	\`jabatan_penandatangan\` text DEFAULT 'Bagian Penjualan',
  	\`kontak_whatsapp\` text,
  	\`kontak_telepon\` text,
  	\`kontak_email\` text,
  	\`kontak_alamat\` text,
  	\`kontak_jam_buka\` text,
  	\`kontak_maps_url\` text,
  	\`updated_at\` text,
  	\`created_at\` text,
  	FOREIGN KEY (\`logo_id\`) REFERENCES \`media\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`perusahaan_logo_idx\` ON \`perusahaan\` (\`logo_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`pengaturan_bayar_rekening\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`bank\` text NOT NULL,
  	\`nomor\` text NOT NULL,
  	\`atas_nama\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pengaturan_bayar\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pengaturan_bayar_rekening_order_idx\` ON \`pengaturan_bayar_rekening\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX IF NOT EXISTS \`pengaturan_bayar_rekening_parent_id_idx\` ON \`pengaturan_bayar_rekening\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE IF NOT EXISTS \`pengaturan_bayar\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`persen_dp\` numeric DEFAULT 50,
  	\`batas_bayar_jam\` numeric DEFAULT 48,
  	\`petunjuk\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`produk_model\`;`)
  await db.run(sql`DROP TABLE \`produk_warna\`;`)
  await db.run(sql`DROP TABLE \`produk_kaca\`;`)
  await db.run(sql`DROP TABLE \`produk_ukuran_standar\`;`)
  await db.run(sql`DROP TABLE \`produk_aksesoris\`;`)
  await db.run(sql`DROP TABLE \`produk_fitur\`;`)
  await db.run(sql`DROP TABLE \`produk_foto\`;`)
  await db.run(sql`DROP TABLE \`produk\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_model\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_warna\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_kaca\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_ukuran_standar\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_aksesoris\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_fitur\`;`)
  await db.run(sql`DROP TABLE \`_produk_v_version_foto\`;`)
  await db.run(sql`DROP TABLE \`_produk_v\`;`)
  await db.run(sql`DROP TABLE \`penawaran_items\`;`)
  await db.run(sql`DROP TABLE \`penawaran_riwayat_status\`;`)
  await db.run(sql`DROP TABLE \`penawaran\`;`)
  await db.run(sql`DROP TABLE \`pembayaran\`;`)
  await db.run(sql`DROP TABLE \`pesan\`;`)
  await db.run(sql`DROP TABLE \`pesan_umum\`;`)
  await db.run(sql`DROP TABLE \`desain\`;`)
  await db.run(sql`DROP TABLE \`bukti_bayar\`;`)
  await db.run(sql`DROP TABLE \`proyek\`;`)
  await db.run(sql`DROP TABLE \`proyek_rels\`;`)
  await db.run(sql`DROP TABLE \`testimoni\`;`)
  await db.run(sql`DROP TABLE \`users_roles\`;`)
  await db.run(sql`DROP TABLE \`users_sessions\`;`)
  await db.run(sql`DROP TABLE \`users\`;`)
  await db.run(sql`DROP TABLE \`media\`;`)
  await db.run(sql`DROP TABLE \`payload_kv\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_preferences\`;`)
  await db.run(sql`DROP TABLE \`payload_preferences_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_migrations\`;`)
  await db.run(sql`DROP TABLE \`perusahaan_statistik\`;`)
  await db.run(sql`DROP TABLE \`perusahaan_keunggulan\`;`)
  await db.run(sql`DROP TABLE \`perusahaan_proses_kerja\`;`)
  await db.run(sql`DROP TABLE \`perusahaan_faq\`;`)
  await db.run(sql`DROP TABLE \`perusahaan\`;`)
  await db.run(sql`DROP TABLE \`pengaturan_bayar_rekening\`;`)
  await db.run(sql`DROP TABLE \`pengaturan_bayar\`;`)
}
