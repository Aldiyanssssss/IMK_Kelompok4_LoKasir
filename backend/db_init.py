"""Inisialisasi dan migrasi otomatis database MySQL LokaKasir."""

from __future__ import annotations

from pathlib import Path
import threading

import pymysql
from pymysql.cursors import DictCursor

from config import BASE_DIR, DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER

SQL_DIR = BASE_DIR.parent / "database"
SCHEMA_FILE = SQL_DIR / "01_schema.sql"
SEED_FILE = SQL_DIR / "02_seed.sql"

_init_lock = threading.Lock()
_initialized = False


def _split_sql_statements(sql_text: str) -> list[str]:
    """Memecah skrip SQL menjadi daftar statement tanpa merusak string literal."""
    statements: list[str] = []
    buf: list[str] = []
    i = 0
    n = len(sql_text)
    in_single = False
    in_double = False
    in_backtick = False
    in_line_comment = False
    in_block_comment = False

    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""

        if in_line_comment:
            if ch == "\n":
                in_line_comment = False
                buf.append(ch)
            i += 1
            continue

        if in_block_comment:
            if ch == "*" and nxt == "/":
                in_block_comment = False
                i += 2
            else:
                i += 1
            continue

        if not (in_single or in_double or in_backtick):
            if ch == "-" and nxt == "-" and (i + 2 >= n or sql_text[i + 2] in " \t\r\n"):
                in_line_comment = True
                i += 2
                continue
            if ch == "#":
                in_line_comment = True
                i += 1
                continue
            if ch == "/" and nxt == "*":
                in_block_comment = True
                i += 2
                continue

        if ch == "'" and not (in_double or in_backtick):
            if in_single and nxt == "'":
                buf.append("''")
                i += 2
                continue
            if in_single and i > 0 and sql_text[i - 1] == "\\":
                buf.append(ch)
                i += 1
                continue
            in_single = not in_single
            buf.append(ch)
            i += 1
            continue

        if ch == '"' and not (in_single or in_backtick):
            if not (in_double and i > 0 and sql_text[i - 1] == "\\"):
                in_double = not in_double
            buf.append(ch)
            i += 1
            continue

        if ch == "`" and not (in_single or in_double):
            in_backtick = not in_backtick
            buf.append(ch)
            i += 1
            continue

        if ch == ";" and not (in_single or in_double or in_backtick):
            stmt = "".join(buf).strip()
            if stmt:
                statements.append(stmt)
            buf = []
            i += 1
            continue

        buf.append(ch)
        i += 1

    trailing = "".join(buf).strip()
    if trailing:
        statements.append(trailing)
    return statements


def _run_sql_file(cursor: DictCursor, sql_file: Path, *, skip_db_directives: bool = True) -> None:
    """Menjalankan seluruh statement dari file .sql."""
    if not sql_file.is_file():
        return
    sql_text = sql_file.read_text(encoding="utf-8")
    for stmt in _split_sql_statements(sql_text):
        upper = stmt.lstrip().upper()
        if skip_db_directives and (upper.startswith("CREATE DATABASE") or upper.startswith("USE ")):
            continue
        cursor.execute(stmt)


def _column_exists(cursor: DictCursor, table_name: str, column_name: str) -> bool:
    cursor.execute(
        """
        SELECT 1
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = %s
          AND COLUMN_NAME = %s
        LIMIT 1
        """,
        (table_name, column_name),
    )
    return cursor.fetchone() is not None


def _index_exists(cursor: DictCursor, table_name: str, index_name: str) -> bool:
    cursor.execute(
        """
        SELECT 1
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = %s
          AND INDEX_NAME = %s
        LIMIT 1
        """,
        (table_name, index_name),
    )
    return cursor.fetchone() is not None


def _ensure_qris_and_idempotency_schema(cursor: DictCursor) -> None:
    """Memastikan tabel pengaturan QRIS dan kolom metadata transaksi tersedia."""
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS store_payment_settings (
          store_id VARCHAR(64) NOT NULL,
          qris_mode ENUM('static', 'dynamic') NOT NULL DEFAULT 'static',
          qris_image_url VARCHAR(500) NULL DEFAULT NULL,
          qris_image_name VARCHAR(255) NULL DEFAULT NULL,
          qris_merchant_name VARCHAR(150) NULL DEFAULT NULL,
          qris_nmid VARCHAR(64) NULL DEFAULT NULL,
          qris_uploaded_at DATETIME NULL DEFAULT NULL,
          payment_gateway_provider VARCHAR(64) NULL DEFAULT NULL,
          payment_gateway_enabled TINYINT(1) NOT NULL DEFAULT 0,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (store_id),
          CONSTRAINT fk_payment_settings_store
            FOREIGN KEY (store_id) REFERENCES stores(id)
            ON DELETE CASCADE
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        """
    )
    if not _column_exists(cursor, "transactions", "client_request_id"):
        cursor.execute(
            """
            ALTER TABLE transactions
            ADD COLUMN client_request_id VARCHAR(64) NULL DEFAULT NULL AFTER receipt_no
            """
        )
    if not _column_exists(cursor, "transactions", "payment_mode"):
        cursor.execute(
            """
            ALTER TABLE transactions
            ADD COLUMN payment_mode ENUM('cash', 'static_qris', 'dynamic_qris')
            NOT NULL DEFAULT 'cash' AFTER method
            """
        )
        cursor.execute(
            """
            UPDATE transactions
            SET payment_mode = 'static_qris'
            WHERE method = 'qris'
            """
        )
    if not _column_exists(cursor, "transactions", "payment_status"):
        cursor.execute(
            """
            ALTER TABLE transactions
            ADD COLUMN payment_status ENUM('paid', 'verified_manual')
            NOT NULL DEFAULT 'paid' AFTER payment_mode
            """
        )
        cursor.execute(
            """
            UPDATE transactions
            SET payment_status = 'verified_manual'
            WHERE method = 'qris'
            """
        )
    if not _index_exists(cursor, "transactions", "uq_transactions_client_req"):
        cursor.execute(
            """
            ALTER TABLE transactions
            ADD UNIQUE KEY uq_transactions_client_req (client_request_id)
            """
        )


def is_database_initialized() -> bool:
    """Mengembalikan status apakah inisialisasi DB otomatis sudah berhasil."""
    return _initialized


def ensure_database_initialized(force: bool = False) -> tuple[bool, str | None]:
    """Membuat database, tabel, migrasi, dan data seed awal jika belum ada."""
    global _initialized
    if _initialized and not force:
        return True, None

    with _init_lock:
        if _initialized and not force:
            return True, None

        conn = None
        cursor = None
        try:
            conn = pymysql.connect(
                host=DB_HOST,
                port=DB_PORT,
                user=DB_USER,
                password=DB_PASSWORD,
                charset="utf8mb4",
                cursorclass=DictCursor,
                autocommit=False,
                connect_timeout=5,
            )
            cursor = conn.cursor()

            safe_db_name = DB_NAME.replace("`", "``")
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{safe_db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            cursor.execute(f"USE `{safe_db_name}`")

            _run_sql_file(cursor, SCHEMA_FILE, skip_db_directives=True)
            _ensure_qris_and_idempotency_schema(cursor)

            cursor.execute("SELECT COUNT(*) AS cnt FROM stores")
            row = cursor.fetchone()
            store_count = int(row["cnt"]) if row else 0
            if store_count == 0:
                _run_sql_file(cursor, SEED_FILE, skip_db_directives=True)

            conn.commit()
            _initialized = True
            return True, None
        except Exception as exc:
            if conn is not None:
                try:
                    conn.rollback()
                except Exception:
                    pass
            return False, str(exc)
        finally:
            if cursor is not None:
                try:
                    cursor.close()
                except Exception:
                    pass
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass
