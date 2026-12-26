-- ============================================================================
-- LokaKasir Dummy Data Seed (MySQL / MariaDB - XAMPP)
-- File 2: Insert Data Dummy Toko, Produk, dan Riwayat Transaksi
-- ============================================================================

USE lokakasir_db;

-- ----------------------------------------------------------------------------
-- 1. Data Toko Default (PIN default 6 digit: 123456)
-- ----------------------------------------------------------------------------
INSERT INTO stores (id, name, phone, pin_hash, is_open)
VALUES (
  'store-kedai-ratna',
  'Kedai Ibu Ratna',
  '0812-3456-7890',
  'pbkdf2_sha256$100000$lokakasir_seed_salt_v1$db9fe5465f64a73110664ce2f31e8add9aa45d59165bfb04e4ef339d9d22b459',
  1
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  phone = VALUES(phone),
  pin_hash = VALUES(pin_hash),
  is_open = VALUES(is_open);

-- ----------------------------------------------------------------------------
-- 2. Data Produk Awal (12 Produk)
-- ----------------------------------------------------------------------------
INSERT INTO products (id, store_id, name, price, stock, category, is_available, is_archived, archived_at, image_url)
VALUES
  ('prod-ayam-geprek',  'store-kedai-ratna', 'Ayam Geprek',               18000, 12, 'Makanan', 1, 0, NULL, '/src/assets/images/ayam_geprek_1797313082692.jpg'),
  ('prod-nasi-goreng',  'store-kedai-ratna', 'Nasi Goreng Spesial',       15000, 18, 'Makanan', 1, 0, NULL, '/src/assets/images/nasi_goreng_1797313082235.jpg'),
  ('prod-es-teh',       'store-kedai-ratna', 'Es Teh Manis',               5000, 34, 'Minuman', 1, 0, NULL, '/src/assets/images/es_teh_manis_1797313082877.jpg'),
  ('prod-bakso-kuah',   'store-kedai-ratna', 'Bakso Kuah',                15000,  9, 'Makanan', 1, 0, NULL, '/src/assets/images/bakso_kuah_1797313083246.jpg'),
  ('prod-paket-geprek', 'store-kedai-ratna', 'Paket Hemat Geprek',        21000, 15, 'Paket',   1, 0, NULL, '/src/assets/images/paket_hemat_geprek_1797314947446.jpg'),
  ('prod-es-jeruk',     'store-kedai-ratna', 'Es Jeruk Segar',             7000, 22, 'Minuman', 1, 0, NULL, '/src/assets/images/es_jeruk_segar_1797313084136.jpg'),
  ('prod-kopi-susu',    'store-kedai-ratna', 'Es Kopi Susu Gula Aren',    18000, 24, 'Minuman', 1, 0, NULL, '/src/assets/images/kopi_susu_aren_1797313084213.jpg'),
  ('prod-geprek-matah', 'store-kedai-ratna', 'Ayam Geprek Sambal Matah',  22000,  4, 'Makanan', 1, 0, NULL, '/src/assets/images/geprek_sambal_matah_1797314947203.jpg'),
  ('prod-bakso-urat',   'store-kedai-ratna', 'Bakso Urat Komplit',        20000,  3, 'Makanan', 1, 0, NULL, '/src/assets/images/bakso_urat_komplit_1797314947410.jpg'),
  ('prod-mie-ayam',     'store-kedai-ratna', 'Mie Ayam Jamur',            17000,  0, 'Makanan', 0, 0, NULL, '/src/assets/images/mie_ayam_jamur_1797314947500.jpg'),
  ('prod-es-teh-jumbo', 'store-kedai-ratna', 'Es Teh Manis Jumbo',         6000, 45, 'Minuman', 1, 0, NULL, '/src/assets/images/es_teh_jumbo_1797314946691.jpg'),
  ('prod-pisang-keju',  'store-kedai-ratna', 'Pisang Bakar Keju',         15000, 14, 'Snack',   1, 0, NULL, NULL)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  price = VALUES(price),
  stock = VALUES(stock),
  category = VALUES(category),
  is_available = VALUES(is_available),
  image_url = VALUES(image_url);

-- ----------------------------------------------------------------------------
-- 3. Data Transaksi Dummy (Hari Ini, 7 Hari Terakhir, dan Bulan Ini)
-- Menggunakan tanggal relatif agar laporan Hari Ini / 7 Hari / Bulan Ini
-- selalu terisi secara dinamis dari query SQL kapan pun file di-import.
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO transactions (id, store_id, receipt_no, method, total, cash_received, change_amount, summary_text, created_at)
VALUES
  -- Transaksi Hari Ini (6 transaksi)
  (
    'tx-seed-today-006',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-006'),
    'qris',
    45000,
    NULL,
    0,
    'Nasi Goreng Spesial (2), Es Teh Manis (3)',
    GREATEST(CAST(CURDATE() AS DATETIME), DATE_SUB(NOW(), INTERVAL 15 MINUTE))
  ),
  (
    'tx-seed-today-005',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-005'),
    'tunai',
    68000,
    100000,
    32000,
    'Ayam Geprek (3), Es Jeruk Segar (2)',
    GREATEST(CAST(CURDATE() AS DATETIME), DATE_SUB(NOW(), INTERVAL 30 MINUTE))
  ),
  (
    'tx-seed-today-004',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-004'),
    'qris',
    51000,
    NULL,
    0,
    'Es Kopi Susu Gula Aren (2), Pisang Bakar Keju',
    GREATEST(CAST(CURDATE() AS DATETIME), DATE_SUB(NOW(), INTERVAL 55 MINUTE))
  ),
  (
    'tx-seed-today-003',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-003'),
    'tunai',
    63000,
    70000,
    7000,
    'Paket Hemat Geprek (3)',
    GREATEST(CAST(CURDATE() AS DATETIME), DATE_SUB(NOW(), INTERVAL 90 MINUTE))
  ),
  (
    'tx-seed-today-002',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-002'),
    'qris',
    52000,
    NULL,
    0,
    'Bakso Urat Komplit (2), Es Teh Manis Jumbo (2)',
    GREATEST(CAST(CURDATE() AS DATETIME), DATE_SUB(NOW(), INTERVAL 130 MINUTE))
  ),
  (
    'tx-seed-today-001',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(CURDATE(), '%Y%m%d'), '-001'),
    'tunai',
    67000,
    100000,
    33000,
    'Ayam Geprek Sambal Matah (2), Es Kopi Susu Gula Aren, Es Teh Manis',
    GREATEST(CAST(CURDATE() AS DATETIME), DATE_SUB(NOW(), INTERVAL 180 MINUTE))
  ),

  -- Transaksi 7 Hari Terakhir (kemarin s/d 5 hari lalu)
  (
    'tx-seed-7d-004',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '%Y%m%d'), '-012'),
    'qris',
    130000,
    NULL,
    0,
    'Es Kopi Susu Gula Aren (5), Pisang Bakar Keju (2), Es Teh Manis (2)',
    DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 1 DAY), INTERVAL 15 HOUR)
  ),
  (
    'tx-seed-7d-003',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 DAY), '%Y%m%d'), '-009'),
    'tunai',
    117000,
    150000,
    33000,
    'Nasi Goreng Spesial (4), Ayam Geprek (2), Es Jeruk Segar (3)',
    DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 2 DAY), INTERVAL 12 HOUR)
  ),
  (
    'tx-seed-7d-002',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 4 DAY), '%Y%m%d'), '-015'),
    'qris',
    104000,
    NULL,
    0,
    'Paket Hemat Geprek (3), Es Kopi Susu Gula Aren (2), Es Teh Manis',
    DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 4 DAY), INTERVAL 18 HOUR)
  ),
  (
    'tx-seed-7d-001',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 5 DAY), '%Y%m%d'), '-007'),
    'tunai',
    90000,
    100000,
    10000,
    'Bakso Kuah (4), Es Teh Manis Jumbo (5)',
    DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 5 DAY), INTERVAL 13 HOUR)
  ),

  -- Transaksi Awal Bulan Ini (menjaga rekap Bulan Ini tetap terisi)
  (
    'tx-seed-month-003',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_FORMAT(CURDATE(), '%Y-%m-01'), '%Y%m%d'), '-021'),
    'qris',
    163000,
    NULL,
    0,
    'Es Kopi Susu Gula Aren (6), Nasi Goreng Spesial (3), Es Teh Manis (2)',
    DATE_ADD(CAST(DATE_FORMAT(CURDATE(), '%Y-%m-01') AS DATETIME), INTERVAL 11 HOUR)
  ),
  (
    'tx-seed-month-002',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_FORMAT(CURDATE(), '%Y-%m-01'), '%Y%m%d'), '-014'),
    'tunai',
    137000,
    150000,
    13000,
    'Ayam Geprek (5), Paket Hemat Geprek (2), Es Teh Manis',
    DATE_ADD(CAST(DATE_FORMAT(CURDATE(), '%Y-%m-01') AS DATETIME), INTERVAL 14 HOUR)
  ),
  (
    'tx-seed-month-001',
    'store-kedai-ratna',
    CONCAT('LK-', DATE_FORMAT(DATE_FORMAT(CURDATE(), '%Y-%m-01'), '%Y%m%d'), '-008'),
    'qris',
    111000,
    NULL,
    0,
    'Pisang Bakar Keju (4), Es Kopi Susu Gula Aren (2), Bakso Kuah',
    DATE_ADD(CAST(DATE_FORMAT(CURDATE(), '%Y-%m-01') AS DATETIME), INTERVAL 17 HOUR)
  );

-- ----------------------------------------------------------------------------
-- 4. Detail Item Transaksi Dummy
-- ----------------------------------------------------------------------------
INSERT INTO transaction_items (transaction_id, product_id, product_name, unit_price, qty, category, subtotal)
SELECT * FROM (
  -- tx-seed-today-006 (Total: 30.000 + 15.000 = 45.000)
  SELECT 'tx-seed-today-006' AS transaction_id, 'prod-nasi-goreng' AS product_id, 'Nasi Goreng Spesial' AS product_name, 15000 AS unit_price, 2 AS qty, 'Makanan' AS category, 30000 AS subtotal
  UNION ALL SELECT 'tx-seed-today-006', 'prod-es-teh',       'Es Teh Manis',               5000, 3, 'Minuman', 15000
  -- tx-seed-today-005 (Total: 54.000 + 14.000 = 68.000)
  UNION ALL SELECT 'tx-seed-today-005', 'prod-ayam-geprek',  'Ayam Geprek',               18000, 3, 'Makanan', 54000
  UNION ALL SELECT 'tx-seed-today-005', 'prod-es-jeruk',     'Es Jeruk Segar',             7000, 2, 'Minuman', 14000
  -- tx-seed-today-004 (Total: 36.000 + 15.000 = 51.000)
  UNION ALL SELECT 'tx-seed-today-004', 'prod-kopi-susu',    'Es Kopi Susu Gula Aren',    18000, 2, 'Minuman', 36000
  UNION ALL SELECT 'tx-seed-today-004', 'prod-pisang-keju',  'Pisang Bakar Keju',         15000, 1, 'Snack',   15000
  -- tx-seed-today-003 (Total: 63.000)
  UNION ALL SELECT 'tx-seed-today-003', 'prod-paket-geprek', 'Paket Hemat Geprek',        21000, 3, 'Paket',   63000
  -- tx-seed-today-002 (Total: 40.000 + 12.000 = 52.000)
  UNION ALL SELECT 'tx-seed-today-002', 'prod-bakso-urat',   'Bakso Urat Komplit',        20000, 2, 'Makanan', 40000
  UNION ALL SELECT 'tx-seed-today-002', 'prod-es-teh-jumbo', 'Es Teh Manis Jumbo',         6000, 2, 'Minuman', 12000
  -- tx-seed-today-001 (Total: 44.000 + 18.000 + 5.000 -> wait: 44+18+4? Let's make exact: 22000*2=44000, 18000*1=18000, 5000*1=5000 => 67000, or let's fix total below)
  UNION ALL SELECT 'tx-seed-today-001', 'prod-geprek-matah', 'Ayam Geprek Sambal Matah',  22000, 2, 'Makanan', 44000
  UNION ALL SELECT 'tx-seed-today-001', 'prod-kopi-susu',    'Es Kopi Susu Gula Aren',    18000, 1, 'Minuman', 18000
  UNION ALL SELECT 'tx-seed-today-001', 'prod-es-teh',       'Es Teh Manis',               5000, 1, 'Minuman',  5000

  -- tx-seed-7d-004 (Total: 90.000 + 30.000 + 10.000 = 130.000 -> adjust qty or total)
  UNION ALL SELECT 'tx-seed-7d-004', 'prod-kopi-susu',       'Es Kopi Susu Gula Aren',    18000, 5, 'Minuman', 90000
  UNION ALL SELECT 'tx-seed-7d-004', 'prod-pisang-keju',     'Pisang Bakar Keju',         15000, 2, 'Snack',   30000
  UNION ALL SELECT 'tx-seed-7d-004', 'prod-es-teh',          'Es Teh Manis',               5000, 2, 'Minuman', 10000

  -- tx-seed-7d-003 (Total: 60.000 + 36.000 + 21.000 = 117.000)
  UNION ALL SELECT 'tx-seed-7d-003', 'prod-nasi-goreng',     'Nasi Goreng Spesial',       15000, 4, 'Makanan', 60000
  UNION ALL SELECT 'tx-seed-7d-003', 'prod-ayam-geprek',     'Ayam Geprek',               18000, 2, 'Makanan', 36000
  UNION ALL SELECT 'tx-seed-7d-003', 'prod-es-jeruk',        'Es Jeruk Segar',             7000, 3, 'Minuman', 21000

  -- tx-seed-7d-002 (Total: 63.000 + 36.000 + 5.000 = 104.000)
  UNION ALL SELECT 'tx-seed-7d-002', 'prod-paket-geprek',    'Paket Hemat Geprek',        21000, 3, 'Paket',   63000
  UNION ALL SELECT 'tx-seed-7d-002', 'prod-kopi-susu',       'Es Kopi Susu Gula Aren',    18000, 2, 'Minuman', 36000
  UNION ALL SELECT 'tx-seed-7d-002', 'prod-es-teh',          'Es Teh Manis',               5000, 1, 'Minuman',  5000

  -- tx-seed-7d-001 (Total: 60.000 + 30.000 = 90.000)
  UNION ALL SELECT 'tx-seed-7d-001', 'prod-bakso-kuah',      'Bakso Kuah',                15000, 4, 'Makanan', 60000
  UNION ALL SELECT 'tx-seed-7d-001', 'prod-es-teh-jumbo',    'Es Teh Manis Jumbo',         6000, 5, 'Minuman', 30000

  -- tx-seed-month-003 (Total: 108.000 + 45.000 + 10.000 = 163.000)
  UNION ALL SELECT 'tx-seed-month-003', 'prod-kopi-susu',    'Es Kopi Susu Gula Aren',    18000, 6, 'Minuman', 108000
  UNION ALL SELECT 'tx-seed-month-003', 'prod-nasi-goreng',  'Nasi Goreng Spesial',       15000, 3, 'Makanan',  45000
  UNION ALL SELECT 'tx-seed-month-003', 'prod-es-teh',       'Es Teh Manis',               5000, 2, 'Minuman',  10000

  -- tx-seed-month-002 (Total: 90.000 + 42.000 + 5.000 = 137.000)
  UNION ALL SELECT 'tx-seed-month-002', 'prod-ayam-geprek',  'Ayam Geprek',               18000, 5, 'Makanan',  90000
  UNION ALL SELECT 'tx-seed-month-002', 'prod-paket-geprek', 'Paket Hemat Geprek',        21000, 2, 'Paket',    42000
  UNION ALL SELECT 'tx-seed-month-002', 'prod-es-teh',       'Es Teh Manis',               5000, 1, 'Minuman',   5000

  -- tx-seed-month-001 (Total: 60.000 + 36.000 + 15.000 = 111.000)
  UNION ALL SELECT 'tx-seed-month-001', 'prod-pisang-keju',  'Pisang Bakar Keju',         15000, 4, 'Snack',    60000
  UNION ALL SELECT 'tx-seed-month-001', 'prod-kopi-susu',    'Es Kopi Susu Gula Aren',    18000, 2, 'Minuman',  36000
  UNION ALL SELECT 'tx-seed-month-001', 'prod-bakso-kuah',   'Bakso Kuah',                15000, 1, 'Makanan',  15000
) AS seed_items
WHERE NOT EXISTS (
  SELECT 1 FROM transaction_items ti
  WHERE ti.transaction_id = seed_items.transaction_id
);
