"""Helper koneksi database MySQL dan utilitas keamanan PIN."""

from contextlib import contextmanager
from datetime import datetime
import hashlib
import hmac
import re
import secrets
from typing import Iterator

import pymysql
from pymysql.cursors import DictCursor

from config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USER
from db_init import ensure_database_initialized, is_database_initialized


def get_connection() -> pymysql.connections.Connection:
    """Membuka koneksi baru ke MySQL dengan DictCursor."""
    if not is_database_initialized():
        ensure_database_initialized()
    return pymysql.connect(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
    )


@contextmanager
def db_cursor(commit: bool = False) -> Iterator[tuple[pymysql.connections.Connection, DictCursor]]:
    """Context manager koneksi dan cursor dengan auto-commit / rollback."""
    conn = get_connection()
    cursor = conn.cursor()
    try:
        yield conn, cursor
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def hash_pin(pin: str, iterations: int = 100_000) -> str:
    """Membuat hash PBKDF2-SHA256 untuk PIN kasir."""
    salt = secrets.token_hex(12)
    dk = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), salt.encode("utf-8"), iterations)
    return f"pbkdf2_sha256${iterations}${salt}${dk.hex()}"


def verify_pin(pin: str, stored_hash: str) -> bool:
    """Memverifikasi PIN plain-text terhadap hash PBKDF2-SHA256."""
    try:
        algorithm, iter_str, salt, expected_hex = stored_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        dk = hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), salt.encode("utf-8"), iterations)
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def normalize_phone(phone: str) -> str:
    """Menormalisasi nomor telepon dengan menyisakan digit saja."""
    return re.sub(r"\D", "", phone or "")


def format_time_label_wib(dt: datetime) -> str:
    """Memformat waktu transaksi menjadi label HH:MM WIB."""
    return dt.strftime("%H:%M WIB")


def to_epoch_ms(dt: datetime | None) -> int | None:
    """Mengonversi datetime menjadi epoch milidetik."""
    if dt is None:
        return None
    return int(dt.timestamp() * 1000)
