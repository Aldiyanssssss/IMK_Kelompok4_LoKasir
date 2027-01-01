-- ============================================================================
-- LokaKasir Database Schema (MySQL / MariaDB - XAMPP)
-- File 1: Create Database & Tables
-- ============================================================================

CREATE DATABASE IF NOT EXISTS lokakasir_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lokakasir_db;

-- ----------------------------------------------------------------------------
-- 1. Tabel Toko / Akun Kasir
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stores (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  pin_hash VARCHAR(255) NOT NULL COMMENT 'Hash PBKDF2-SHA256 untuk PIN 6 digit kasir',
  is_open TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_stores_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel Produk & Stok
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(64) NOT NULL,
  store_id VARCHAR(64) NOT NULL,
  name VARCHAR(150) NOT NULL,
  price INT UNSIGNED NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  category ENUM('Makanan', 'Minuman', 'Paket', 'Snack', 'Lainnya') NOT NULL DEFAULT 'Makanan',
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  is_archived TINYINT(1) NOT NULL DEFAULT 0,
  archived_at DATETIME NULL DEFAULT NULL,
  image_url VARCHAR(500) NULL DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_products_store_status (store_id, is_archived, is_available),
  KEY idx_products_store_category (store_id, category),
  CONSTRAINT fk_products_store
    FOREIGN KEY (store_id) REFERENCES stores(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel Transaksi / Header Struk
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(64) NOT NULL,
  store_id VARCHAR(64) NOT NULL,
  receipt_no VARCHAR(50) NOT NULL,
  client_request_id VARCHAR(64) NULL DEFAULT NULL COMMENT 'Idempotency key untuk mencegah transaksi tercatat ganda',
  method ENUM('tunai', 'qris') NOT NULL,
  payment_mode ENUM('cash', 'static_qris', 'dynamic_qris') NOT NULL DEFAULT 'cash',
  payment_status ENUM('paid', 'verified_manual') NOT NULL DEFAULT 'paid',
  total INT UNSIGNED NOT NULL,
  cash_received INT UNSIGNED NULL DEFAULT NULL,
  change_amount INT UNSIGNED NOT NULL DEFAULT 0,
  summary_text VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_transactions_store_receipt (store_id, receipt_no),
  UNIQUE KEY uq_transactions_client_req (client_request_id),
  KEY idx_transactions_store_created (store_id, created_at),
  KEY idx_transactions_store_method_created (store_id, method, created_at),
  CONSTRAINT fk_transactions_store
    FOREIGN KEY (store_id) REFERENCES stores(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel Detail Item Transaksi (Snapshot Produk)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transaction_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  transaction_id VARCHAR(64) NOT NULL,
  product_id VARCHAR(64) NULL,
  product_name VARCHAR(150) NOT NULL,
  unit_price INT UNSIGNED NOT NULL,
  qty INT UNSIGNED NOT NULL,
  category ENUM('Makanan', 'Minuman', 'Paket', 'Snack', 'Lainnya') NOT NULL DEFAULT 'Makanan',
  subtotal INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_items_transaction (transaction_id),
  KEY idx_items_product (product_id),
  KEY idx_items_name_category (product_name, category),
  CONSTRAINT fk_items_transaction
    FOREIGN KEY (transaction_id) REFERENCES transactions(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_items_product
    FOREIGN KEY (product_id) REFERENCES products(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel Pengaturan Pembayaran & QRIS Merchant
-- ----------------------------------------------------------------------------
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
