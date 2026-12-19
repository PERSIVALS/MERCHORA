-- MERCHORA | MySQL 8 | Impor file lengkap melalui HeidiSQL atau phpMyAdmin.
-- Akun admin pertama dibuat dari http://localhost/merchora/admin.html
-- File ini tidak menghapus database atau data pesanan.
SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS merchora
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE merchora;

CREATE TABLE IF NOT EXISTS admins (
  id TINYINT UNSIGNED PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  session_version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_limits (
  ip VARCHAR(45) PRIMARY KEY,
  failures INT UNSIGNED NOT NULL DEFAULT 0,
  since DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Identitas pelanggan berdasarkan nomor WhatsApp yang sudah dinormalisasi.
-- Nama pemesan dicatat pada tiap pesanan agar nama lama tetap tersimpan.
CREATE TABLE IF NOT EXISTS customers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(16) NOT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id SMALLINT UNSIGNED PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO products (id, name) VALUES
  (1, 'Kaos Custom'),
  (2, 'Hoodie Custom'),
  (3, 'Tumbler Custom'),
  (4, 'Mug Custom'),
  (5, 'Tote Bag Custom'),
  (6, 'Stiker Custom'),
  (7, 'Pin & Gantungan Kunci'),
  (8, 'Lanyard & ID Card');

-- Kode 0 sampai 9 dipakai untuk pelacakan dan ringkasan dashboard.
CREATE TABLE IF NOT EXISTS order_statuses (
  id TINYINT UNSIGNED PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO order_statuses (id, name) VALUES
  (0, 'Pesanan diterima'),
  (1, 'Menunggu konfirmasi harga'),
  (2, 'Menunggu persetujuan desain'),
  (3, 'Menunggu DP'),
  (4, 'Dalam produksi'),
  (5, 'Quality control'),
  (6, 'Menunggu pelunasan'),
  (7, 'Dalam pengiriman'),
  (8, 'Selesai'),
  (9, 'Dibatalkan');

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(24) NOT NULL UNIQUE,
  customer_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  product_id SMALLINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  color VARCHAR(120) NOT NULL DEFAULT '',
  size VARCHAR(200) NOT NULL DEFAULT '',
  notes TEXT NOT NULL,
  internal_notes TEXT NOT NULL,
  status TINYINT UNSIGNED NOT NULL DEFAULT 0,
  total BIGINT UNSIGNED NOT NULL DEFAULT 0,
  paid BIGINT UNSIGNED NOT NULL DEFAULT 0,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_orders_created (created_at),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_orders_product FOREIGN KEY (product_id) REFERENCES products(id),
  CONSTRAINT fk_orders_status FOREIGN KEY (status) REFERENCES order_statuses(id),
  CONSTRAINT chk_order_quantity CHECK (quantity > 0),
  CONSTRAINT chk_order_paid CHECK (paid <= total)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_files (
  order_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('design','preview') NOT NULL,
  filename VARCHAR(255) NOT NULL,
  content MEDIUMBLOB NOT NULL,
  PRIMARY KEY (order_id, kind),
  CONSTRAINT fk_files_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  status TINYINT UNSIGNED NOT NULL,
  admin_id TINYINT UNSIGNED NULL,
  actor VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_history_status FOREIGN KEY (status) REFERENCES order_statuses(id),
  CONSTRAINT fk_history_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Data yang digunakan bersama oleh dashboard, pelacakan, dan ekspor pesanan.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW order_details AS
SELECT o.*, c.phone, p.name AS product, s.name AS status_name
FROM orders AS o
JOIN customers AS c ON c.id = o.customer_id
JOIN products AS p ON p.id = o.product_id
JOIN order_statuses AS s ON s.id = o.status;
