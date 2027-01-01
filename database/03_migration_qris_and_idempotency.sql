-- ============================================================================
-- LokaKasir Database Migration (MySQL / MariaDB)
-- File 3: Pengaturan QRIS Merchant & Idempotency Transaksi
-- Aman dijalankan pada database existing lokakasir_db.
-- ============================================================================

USE lokakasir_db;

-- 1. Buat tabel store_payment_settings jika belum ada
CREATE TABLE IF NOT EXISTS store_payment_settings (
  store_id VARCHAR(64) NOT NULL,
  qris_mode ENUM('static', 'dynamic') NOT NULL DEFAULT 'static',
  qris_image_url VARCHAR(500) NULL DEFAULT NULL,
  qris_image_name VARCHAR(255) NULL DEFAULT NULL,
  qris_merchant_name VARCHAR(150) NULL DEFAULT NULL,
  qris_nmid VARCHAR(64) NULL DEFAULT NULL,
  qris_uploaded_at DATETIME NULL DEFAULT NULL,
  payment_gateway_provider VARCHAR(64) NULL DEFAULT NULL COMMENT 'Disiapkan untuk integrasi QRIS dinamis resmi di masa mendatang',
  payment_gateway_enabled TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (store_id),
  CONSTRAINT fk_payment_settings_store
    FOREIGN KEY (store_id) REFERENCES stores(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tambah kolom idempotency & metadata mode pembayaran pada tabel transactions
-- Jalankan baris ALTER TABLE berikut satu per satu jika menggunakan MySQL versi lama
-- yang belum mendukung sintaks ADD COLUMN IF NOT EXISTS.
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS client_request_id VARCHAR(64) NULL DEFAULT NULL
    COMMENT 'Idempotency key untuk mencegah transaksi tercatat ganda' AFTER receipt_no,
  ADD COLUMN IF NOT EXISTS payment_mode ENUM('cash', 'static_qris', 'dynamic_qris')
    NOT NULL DEFAULT 'cash' AFTER method,
  ADD COLUMN IF NOT EXISTS payment_status ENUM('paid', 'verified_manual')
    NOT NULL DEFAULT 'paid' AFTER payment_mode;

-- Selaraskan payment_mode untuk data transaksi QRIS lama
UPDATE transactions
SET payment_mode = 'static_qris', payment_status = 'verified_manual'
WHERE method = 'qris' AND payment_mode = 'cash';

-- Tambahkan unique index untuk client_request_id (lewati jika index sudah ada)
ALTER TABLE transactions
  ADD UNIQUE KEY uq_transactions_client_req (client_request_id);
