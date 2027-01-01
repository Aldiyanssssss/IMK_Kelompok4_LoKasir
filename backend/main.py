"""Aplikasi utama FastAPI untuk backend LokaKasir."""

from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
import time
import uuid

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import pymysql

from config import (
    ALLOWED_IMAGE_EXTENSIONS,
    ARCHIVE_RETENTION_DAYS,
    CORS_ORIGINS,
    DEFAULT_STORE_ID,
    DIST_DIR,
    MAX_UPLOAD_BYTES,
    UPLOADS_DIR,
)
from database import (
    db_cursor,
    format_time_label_wib,
    normalize_phone,
    to_epoch_ms,
    verify_pin,
)
from schemas import (
    CheckoutRequest,
    CheckoutResponse,
    LoginRequest,
    ProductCreateRequest,
    ProductOut,
    ProductsListResponse,
    ProductUpdateRequest,
    QrisConfigOut,
    ReportOut,
    ReportPeriod,
    StockAdjustRequest,
    StoreOut,
    StoreStatusUpdate,
    TopMenuOut,
    TransactionItemOut,
    TransactionOut,
)


def _column_exists(cursor, table_name: str, column_name: str) -> bool:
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


def _index_exists(cursor, table_name: str, index_name: str) -> bool:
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


def _ensure_qris_and_idempotency_schema() -> None:
    """Memastikan tabel pengaturan QRIS dan kolom metadata transaksi tersedia."""
    try:
        with db_cursor(commit=True) as (_, cursor):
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
    except Exception:
        # Jangan gagalkan startup apabila MySQL belum aktif saat server dinyalakan
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _ensure_qris_and_idempotency_schema()
    yield


app = FastAPI(
    title="LokaKasir API",
    description="Backend FastAPI + MySQL untuk aplikasi kasir UMKM LokaKasir",
    version="1.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


def _row_to_store(row: dict) -> StoreOut:
    return StoreOut(
        id=row["id"],
        name=row["name"],
        phone=row["phone"],
        isOpen=bool(row["is_open"]),
    )


def _row_to_product(row: dict) -> ProductOut:
    return ProductOut(
        id=row["id"],
        name=row["name"],
        price=int(row["price"]),
        stock=int(row["stock"]),
        category=row["category"],
        available=bool(row["is_available"]),
        archived=bool(row["is_archived"]),
        archivedAt=to_epoch_ms(row["archived_at"]),
        image=row["image_url"],
    )


def _remove_uploaded_file_if_unused(image_url: str | None) -> None:
    """Menghapus file lokal di folder uploads/ jika sudah tidak dipakai."""
    if not image_url or not image_url.startswith("/uploads/"):
        return
    filename = image_url.removeprefix("/uploads/").strip()
    if not filename or "/" in filename or "\\" in filename:
        return
    target = (UPLOADS_DIR / filename).resolve()
    if target.parent == UPLOADS_DIR.resolve() and target.is_file():
        try:
            target.unlink()
        except OSError:
            pass


def _fetch_all_products(cursor, store_id: str) -> list[ProductOut]:
    cursor.execute(
        """
        SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
        FROM products
        WHERE store_id = %s
        ORDER BY created_at DESC, name ASC
        """,
        (store_id,),
    )
    return [_row_to_product(r) for r in cursor.fetchall()]


def _validate_image_magic_bytes(contents: bytes, ext: str) -> bool:
    """Memvalidasi header binary file gambar agar ekstensi palsu ditolak."""
    if ext in {".jpg", ".jpeg"}:
        return contents.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return contents.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return len(contents) >= 12 and contents[:4] == b"RIFF" and contents[8:12] == b"WEBP"
    return False


def _row_to_qris_config(row: dict | None, store_name: str | None = None) -> QrisConfigOut:
    if not row or not row.get("qris_image_url"):
        return QrisConfigOut(
            configured=False,
            mode=row["qris_mode"] if row and row.get("qris_mode") else "static",
            imageUrl=None,
            imageName=None,
            merchantName=(row.get("qris_merchant_name") if row else None) or store_name,
            nmid=row.get("qris_nmid") if row else None,
            uploadedAt=None,
            dynamicGatewayEnabled=bool(row["payment_gateway_enabled"]) if row else False,
            paymentGatewayProvider=row.get("payment_gateway_provider") if row else None,
        )
    return QrisConfigOut(
        configured=True,
        mode=row["qris_mode"] or "static",
        imageUrl=row["qris_image_url"],
        imageName=row["qris_image_name"],
        merchantName=row["qris_merchant_name"] or store_name,
        nmid=row["qris_nmid"],
        uploadedAt=to_epoch_ms(row["qris_uploaded_at"]),
        dynamicGatewayEnabled=bool(row["payment_gateway_enabled"]),
        paymentGatewayProvider=row["payment_gateway_provider"],
    )


def _fetch_transaction_by_id(cursor, store_id: str, tx_id: str) -> TransactionOut | None:
    cursor.execute(
        """
        SELECT id, receipt_no, method, payment_mode, payment_status,
               total, cash_received, change_amount, summary_text, created_at
        FROM transactions
        WHERE store_id = %s AND id = %s
        LIMIT 1
        """,
        (store_id, tx_id),
    )
    row = cursor.fetchone()
    if not row:
        return None
    cursor.execute(
        """
        SELECT product_id, product_name, unit_price, qty, category
        FROM transaction_items
        WHERE transaction_id = %s
        ORDER BY id ASC
        """,
        (tx_id,),
    )
    items = [
        TransactionItemOut(
            productId=item_row["product_id"],
            name=item_row["product_name"],
            price=int(item_row["unit_price"]),
            qty=int(item_row["qty"]),
            category=item_row["category"],
        )
        for item_row in cursor.fetchall()
    ]
    created_at: datetime = row["created_at"]
    return TransactionOut(
        id=row["id"],
        receiptNo=row["receipt_no"],
        timeLabel=format_time_label_wib(created_at),
        timestamp=to_epoch_ms(created_at) or 0,
        method=row["method"],
        paymentMode=row.get("payment_mode"),
        paymentStatus=row.get("payment_status"),
        total=int(row["total"]),
        cashReceived=int(row["cash_received"]) if row["cash_received"] is not None else None,
        change=int(row["change_amount"]),
        items=items,
        summaryText=row["summary_text"],
    )


def _fetch_transactions_with_items(cursor, store_id: str, limit: int = 50) -> list[TransactionOut]:
    cursor.execute(
        """
        SELECT id, receipt_no, method, payment_mode, payment_status,
               total, cash_received, change_amount, summary_text, created_at
        FROM transactions
        WHERE store_id = %s
        ORDER BY created_at DESC, id DESC
        LIMIT %s
        """,
        (store_id, limit),
    )
    tx_rows = cursor.fetchall()
    if not tx_rows:
        return []

    tx_ids = [r["id"] for r in tx_rows]
    placeholders = ", ".join(["%s"] * len(tx_ids))
    cursor.execute(
        f"""
        SELECT transaction_id, product_id, product_name, unit_price, qty, category
        FROM transaction_items
        WHERE transaction_id IN ({placeholders})
        ORDER BY id ASC
        """,
        tuple(tx_ids),
    )
    items_by_tx: dict[str, list[TransactionItemOut]] = {tx_id: [] for tx_id in tx_ids}
    for item_row in cursor.fetchall():
        items_by_tx[item_row["transaction_id"]].append(
            TransactionItemOut(
                productId=item_row["product_id"],
                name=item_row["product_name"],
                price=int(item_row["unit_price"]),
                qty=int(item_row["qty"]),
                category=item_row["category"],
            )
        )

    result: list[TransactionOut] = []
    for row in tx_rows:
        created_at: datetime = row["created_at"]
        result.append(
            TransactionOut(
                id=row["id"],
                receiptNo=row["receipt_no"],
                timeLabel=format_time_label_wib(created_at),
                timestamp=to_epoch_ms(created_at) or 0,
                method=row["method"],
                paymentMode=row.get("payment_mode"),
                paymentStatus=row.get("payment_status"),
                total=int(row["total"]),
                cashReceived=(
                    int(row["cash_received"]) if row["cash_received"] is not None else None
                ),
                change=int(row["change_amount"]),
                items=items_by_tx.get(row["id"], []),
                summaryText=row["summary_text"],
            )
        )
    return result


def _format_trend(current_sales: int, previous_sales: int) -> str:
    if previous_sales <= 0:
        return "+100,0%" if current_sales > 0 else "0,0%"
    pct = ((current_sales - previous_sales) / previous_sales) * 100.0
    sign = "+" if pct >= 0 else ""
    return f"{sign}{pct:.1f}%".replace(".", ",")


@app.get("/api/health")
def health_check():
    """Memeriksa kesehatan API dan koneksi database MySQL."""
    try:
        with db_cursor() as (_, cursor):
            cursor.execute("SELECT 1 AS ok")
            cursor.fetchone()
        return {"status": "ok", "database": "connected"}
    except pymysql.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Koneksi database gagal: {exc}",
        ) from exc


@app.post("/api/auth/login", response_model=StoreOut)
def login_store(payload: LoginRequest):
    """Memverifikasi nomor HP toko dan PIN kasir terhadap tabel stores."""
    input_phone = normalize_phone(payload.phone)
    if not input_phone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nomor HP toko wajib diisi.",
        )

    with db_cursor() as (_, cursor):
        cursor.execute("SELECT id, name, phone, pin_hash, is_open FROM stores")
        stores = cursor.fetchall()

    matched_store = None
    for store in stores:
        if normalize_phone(store["phone"]) == input_phone:
            matched_store = store
            break

    if not matched_store or not verify_pin(payload.pin, matched_store["pin_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Nomor HP atau PIN toko tidak sesuai.",
        )

    return _row_to_store(matched_store)


@app.get("/api/store", response_model=StoreOut)
def get_store(store_id: str = DEFAULT_STORE_ID):
    """Mengambil informasi toko aktif."""
    with db_cursor() as (_, cursor):
        cursor.execute(
            "SELECT id, name, phone, is_open FROM stores WHERE id = %s",
            (store_id,),
        )
        row = cursor.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Data toko tidak ditemukan.")
    return _row_to_store(row)


@app.patch("/api/store/status", response_model=StoreOut)
def update_store_status(payload: StoreStatusUpdate, store_id: str = DEFAULT_STORE_ID):
    """Mengubah status buka/tutup toko."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id, name, phone, is_open FROM stores WHERE id = %s",
            (store_id,),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Data toko tidak ditemukan.")

        next_is_open = (
            1 if payload.isOpen else 0
        ) if payload.isOpen is not None else (0 if row["is_open"] else 1)

        cursor.execute(
            "UPDATE stores SET is_open = %s WHERE id = %s",
            (next_is_open, store_id),
        )
        cursor.execute(
            "SELECT id, name, phone, is_open FROM stores WHERE id = %s",
            (store_id,),
        )
        updated = cursor.fetchone()
    return _row_to_store(updated)


@app.get("/api/store/qris", response_model=QrisConfigOut)
def get_store_qris(store_id: str = DEFAULT_STORE_ID):
    """Mengambil konfigurasi gambar QRIS merchant untuk toko aktif."""
    with db_cursor() as (_, cursor):
        cursor.execute("SELECT id, name FROM stores WHERE id = %s", (store_id,))
        store_row = cursor.fetchone()
        if not store_row:
            raise HTTPException(status_code=404, detail="Data toko tidak ditemukan.")

        cursor.execute(
            """
            SELECT store_id, qris_mode, qris_image_url, qris_image_name,
                   qris_merchant_name, qris_nmid, qris_uploaded_at,
                   payment_gateway_provider, payment_gateway_enabled
            FROM store_payment_settings
            WHERE store_id = %s
            """,
            (store_id,),
        )
        row = cursor.fetchone()

    # Pastikan file lokal yang direferensikan masih ada di disk
    if row and row.get("qris_image_url") and row["qris_image_url"].startswith("/uploads/"):
        filename = row["qris_image_url"].removeprefix("/uploads/").strip()
        target = (UPLOADS_DIR / filename).resolve()
        if target.parent != UPLOADS_DIR.resolve() or not target.is_file():
            row = {**row, "qris_image_url": None, "qris_image_name": None, "qris_uploaded_at": None}

    return _row_to_qris_config(row, store_name=store_row["name"])


@app.post("/api/store/qris", response_model=QrisConfigOut)
async def save_store_qris(
    file: UploadFile | None = File(default=None),
    merchantName: str | None = Form(default=None),
    nmid: str | None = Form(default=None),
    store_id: str = DEFAULT_STORE_ID,
):
    """Mengunggah atau memperbarui gambar QRIS resmi milik merchant."""
    clean_merchant = merchantName.strip()[:150] if merchantName and merchantName.strip() else None
    clean_nmid = nmid.strip()[:64] if nmid and nmid.strip() else None

    new_url: str | None = None
    new_original_name: str | None = None
    dest_path: Path | None = None

    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Format gambar QRIS harus JPG, JPEG, PNG, atau WebP.",
            )
        if file.content_type and file.content_type.lower() not in {
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
        }:
            raise HTTPException(
                status_code=400,
                detail="Tipe file QRIS tidak valid. Gunakan JPG, JPEG, PNG, atau WebP.",
            )

        contents = await file.read()
        if len(contents) == 0:
            raise HTTPException(status_code=400, detail="File gambar QRIS kosong.")
        if len(contents) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=400,
                detail="Ukuran gambar QRIS maksimal 5 MB.",
            )
        if not _validate_image_magic_bytes(contents, ext):
            raise HTTPException(
                status_code=400,
                detail="Isi file bukan gambar JPG, PNG, atau WebP yang valid.",
            )

        saved_name = f"qris_{uuid.uuid4().hex}{ext}"
        dest_path = UPLOADS_DIR / saved_name
        dest_path.write_bytes(contents)
        new_url = f"/uploads/{saved_name}"
        new_original_name = Path(file.filename).name[:255]

    try:
        with db_cursor(commit=True) as (_, cursor):
            cursor.execute("SELECT id, name FROM stores WHERE id = %s", (store_id,))
            store_row = cursor.fetchone()
            if not store_row:
                raise HTTPException(status_code=404, detail="Data toko tidak ditemukan.")

            cursor.execute(
                """
                SELECT qris_image_url, qris_image_name, qris_merchant_name, qris_nmid, qris_uploaded_at
                FROM store_payment_settings
                WHERE store_id = %s
                FOR UPDATE
                """,
                (store_id,),
            )
            existing = cursor.fetchone()

            if new_url is None and (not existing or not existing.get("qris_image_url")):
                raise HTTPException(
                    status_code=400,
                    detail="Pilih file gambar QRIS terlebih dahulu.",
                )

            old_url = existing["qris_image_url"] if existing else None
            final_url = new_url if new_url is not None else old_url
            final_name = (
                new_original_name
                if new_original_name is not None
                else (existing["qris_image_name"] if existing else None)
            )
            final_merchant = (
                clean_merchant
                if clean_merchant is not None
                else (existing["qris_merchant_name"] if existing and existing["qris_merchant_name"] else store_row["name"])
            )
            final_nmid = (
                clean_nmid
                if nmid is not None
                else (existing["qris_nmid"] if existing else None)
            )

            cursor.execute(
                """
                INSERT INTO store_payment_settings (
                  store_id, qris_mode, qris_image_url, qris_image_name,
                  qris_merchant_name, qris_nmid, qris_uploaded_at
                )
                VALUES (%s, 'static', %s, %s, %s, %s, NOW())
                ON DUPLICATE KEY UPDATE
                  qris_mode = 'static',
                  qris_image_url = VALUES(qris_image_url),
                  qris_image_name = VALUES(qris_image_name),
                  qris_merchant_name = VALUES(qris_merchant_name),
                  qris_nmid = VALUES(qris_nmid),
                  qris_uploaded_at = IF(%s = 1, NOW(), qris_uploaded_at)
                """,
                (
                    store_id,
                    final_url,
                    final_name,
                    final_merchant,
                    final_nmid,
                    1 if new_url is not None else 0,
                ),
            )

            cursor.execute(
                """
                SELECT store_id, qris_mode, qris_image_url, qris_image_name,
                       qris_merchant_name, qris_nmid, qris_uploaded_at,
                       payment_gateway_provider, payment_gateway_enabled
                FROM store_payment_settings
                WHERE store_id = %s
                """,
                (store_id,),
            )
            updated = cursor.fetchone()

        if new_url is not None and old_url and old_url != new_url:
            _remove_uploaded_file_if_unused(old_url)

        return _row_to_qris_config(updated, store_name=store_row["name"])
    except Exception:
        if dest_path is not None and dest_path.is_file():
            try:
                dest_path.unlink()
            except OSError:
                pass
        raise


@app.delete("/api/store/qris", response_model=QrisConfigOut)
def delete_store_qris(store_id: str = DEFAULT_STORE_ID):
    """Menghapus gambar QRIS merchant dari pengaturan toko."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute("SELECT id, name FROM stores WHERE id = %s", (store_id,))
        store_row = cursor.fetchone()
        if not store_row:
            raise HTTPException(status_code=404, detail="Data toko tidak ditemukan.")

        cursor.execute(
            "SELECT qris_image_url FROM store_payment_settings WHERE store_id = %s",
            (store_id,),
        )
        existing = cursor.fetchone()
        old_url = existing["qris_image_url"] if existing else None

        cursor.execute(
            """
            UPDATE store_payment_settings
            SET qris_image_url = NULL,
                qris_image_name = NULL,
                qris_uploaded_at = NULL
            WHERE store_id = %s
            """,
            (store_id,),
        )

    if old_url:
        _remove_uploaded_file_if_unused(old_url)

    return _row_to_qris_config(None, store_name=store_row["name"])


@app.post("/api/upload")
async def upload_product_image(file: UploadFile = File(...)):
    """Menyimpan gambar produk ke folder uploads/ dan mengembalikan path URL."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="Nama file tidak valid.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Format gambar harus JPG, PNG, atau WebP.",
        )

    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="File yang diunggah harus berupa gambar.",
        )

    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="File gambar kosong.")
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=400,
            detail="Ukuran gambar maksimal 5 MB.",
        )
    if not _validate_image_magic_bytes(contents, ext):
        raise HTTPException(
            status_code=400,
            detail="Isi file bukan gambar JPG, PNG, atau WebP yang valid.",
        )

    saved_name = f"prod_{uuid.uuid4().hex}{ext}"
    dest = UPLOADS_DIR / saved_name
    dest.write_bytes(contents)

    return {"url": f"/uploads/{saved_name}"}


@app.get("/api/products", response_model=ProductsListResponse)
def list_products(store_id: str = DEFAULT_STORE_ID):
    """Mengambil seluruh produk sekaligus membersihkan arsip > 90 hari secara otomatis."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            """
            SELECT id, image_url
            FROM products
            WHERE store_id = %s
              AND is_archived = 1
              AND archived_at IS NOT NULL
              AND archived_at <= DATE_SUB(NOW(), INTERVAL %s DAY)
            """,
            (store_id, ARCHIVE_RETENTION_DAYS),
        )
        expired_rows = cursor.fetchall()
        purged_count = len(expired_rows)

        if purged_count > 0:
            expired_ids = [r["id"] for r in expired_rows]
            placeholders = ", ".join(["%s"] * len(expired_ids))
            cursor.execute(
                f"DELETE FROM products WHERE id IN ({placeholders})",
                tuple(expired_ids),
            )
            for row in expired_rows:
                _remove_uploaded_file_if_unused(row["image_url"])

        products = _fetch_all_products(cursor, store_id)

    return ProductsListResponse(products=products, autoPurgedCount=purged_count)


@app.post("/api/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreateRequest, store_id: str = DEFAULT_STORE_ID):
    """Menambahkan produk baru ke database."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Nama produk wajib diisi.")

    product_id = f"prod-{int(time.time() * 1000)}-{uuid.uuid4().hex[:6]}"
    is_available = 1 if payload.stock > 0 else 0
    image_url = payload.image.strip() if payload.image and payload.image.strip() else None

    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            """
            INSERT INTO products (id, store_id, name, price, stock, category, is_available, is_archived, image_url)
            VALUES (%s, %s, %s, %s, %s, %s, %s, 0, %s)
            """,
            (
                product_id,
                store_id,
                clean_name,
                payload.price,
                payload.stock,
                payload.category,
                is_available,
                image_url,
            ),
        )
        cursor.execute(
            """
            SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
            FROM products
            WHERE id = %s
            """,
            (product_id,),
        )
        created = cursor.fetchone()
    return _row_to_product(created)


@app.put("/api/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: str,
    payload: ProductUpdateRequest,
    store_id: str = DEFAULT_STORE_ID,
):
    """Memperbarui data produk dengan mempertahankan ID untuk relasi transaksi."""
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Nama produk wajib diisi.")

    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id, image_url FROM products WHERE id = %s AND store_id = %s",
            (product_id, store_id),
        )
        existing = cursor.fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")

        next_available = 1 if (payload.stock > 0 and payload.available) else 0
        next_image = (
            payload.image.strip()
            if payload.image is not None and payload.image.strip()
            else existing["image_url"]
        )

        cursor.execute(
            """
            UPDATE products
            SET name = %s, price = %s, stock = %s, category = %s, is_available = %s, image_url = %s
            WHERE id = %s AND store_id = %s
            """,
            (
                clean_name,
                payload.price,
                payload.stock,
                payload.category,
                next_available,
                next_image,
                product_id,
                store_id,
            ),
        )

        if existing["image_url"] and existing["image_url"] != next_image:
            _remove_uploaded_file_if_unused(existing["image_url"])

        cursor.execute(
            """
            SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
            FROM products
            WHERE id = %s
            """,
            (product_id,),
        )
        updated = cursor.fetchone()
    return _row_to_product(updated)


@app.patch("/api/products/{product_id}/stock", response_model=ProductOut)
def adjust_product_stock(
    product_id: str,
    payload: StockAdjustRequest,
    store_id: str = DEFAULT_STORE_ID,
):
    """Menambah atau mengurangi stok produk secara cepat."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id, stock, is_available FROM products WHERE id = %s AND store_id = %s",
            (product_id, store_id),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")

        next_stock = max(0, int(row["stock"]) + payload.delta)
        if next_stock == 0:
            next_available = 0
        elif payload.delta > 0:
            next_available = 1
        else:
            next_available = int(row["is_available"])

        cursor.execute(
            "UPDATE products SET stock = %s, is_available = %s WHERE id = %s",
            (next_stock, next_available, product_id),
        )
        cursor.execute(
            """
            SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
            FROM products
            WHERE id = %s
            """,
            (product_id,),
        )
        updated = cursor.fetchone()
    return _row_to_product(updated)


@app.patch("/api/products/{product_id}/availability", response_model=ProductOut)
def toggle_product_availability(product_id: str, store_id: str = DEFAULT_STORE_ID):
    """Mengubah status ketersediaan menu (aktif/nonaktif)."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id, stock, is_available FROM products WHERE id = %s AND store_id = %s",
            (product_id, store_id),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")

        next_available = 0 if row["is_available"] else 1
        next_stock = 1 if (next_available == 1 and int(row["stock"]) == 0) else int(row["stock"])

        cursor.execute(
            "UPDATE products SET is_available = %s, stock = %s WHERE id = %s",
            (next_available, next_stock, product_id),
        )
        cursor.execute(
            """
            SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
            FROM products
            WHERE id = %s
            """,
            (product_id,),
        )
        updated = cursor.fetchone()
    return _row_to_product(updated)


@app.patch("/api/products/{product_id}/archive", response_model=ProductOut)
def archive_product(product_id: str, store_id: str = DEFAULT_STORE_ID):
    """Mengarsipkan produk (soft delete dengan retensi 90 hari)."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id FROM products WHERE id = %s AND store_id = %s",
            (product_id, store_id),
        )
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")

        cursor.execute(
            """
            UPDATE products
            SET is_archived = 1, is_available = 0, archived_at = NOW()
            WHERE id = %s
            """,
            (product_id,),
        )
        cursor.execute(
            """
            SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
            FROM products
            WHERE id = %s
            """,
            (product_id,),
        )
        updated = cursor.fetchone()
    return _row_to_product(updated)


@app.patch("/api/products/{product_id}/restore", response_model=ProductOut)
def restore_product(product_id: str, store_id: str = DEFAULT_STORE_ID):
    """Memulihkan produk dari arsip ke daftar aktif."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id, stock FROM products WHERE id = %s AND store_id = %s",
            (product_id, store_id),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")

        next_available = 1 if int(row["stock"]) > 0 else 0
        cursor.execute(
            """
            UPDATE products
            SET is_archived = 0, archived_at = NULL, is_available = %s
            WHERE id = %s
            """,
            (next_available, product_id),
        )
        cursor.execute(
            """
            SELECT id, name, price, stock, category, is_available, is_archived, archived_at, image_url
            FROM products
            WHERE id = %s
            """,
            (product_id,),
        )
        updated = cursor.fetchone()
    return _row_to_product(updated)


@app.delete("/api/products/{product_id}")
def delete_product_permanently(product_id: str, store_id: str = DEFAULT_STORE_ID):
    """Menghapus produk secara permanen tanpa merusak snapshot riwayat transaksi."""
    with db_cursor(commit=True) as (_, cursor):
        cursor.execute(
            "SELECT id, image_url FROM products WHERE id = %s AND store_id = %s",
            (product_id, store_id),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Produk tidak ditemukan.")

        cursor.execute("DELETE FROM products WHERE id = %s", (product_id,))
        _remove_uploaded_file_if_unused(row["image_url"])

    return {"deleted": True, "id": product_id}


@app.get("/api/transactions", response_model=list[TransactionOut])
def list_transactions(
    store_id: str = DEFAULT_STORE_ID,
    limit: int = Query(default=50, ge=1, le=200),
):
    """Mengambil riwayat transaksi beserta detail itemnya."""
    with db_cursor() as (_, cursor):
        return _fetch_transactions_with_items(cursor, store_id, limit=limit)


@app.post("/api/transactions", response_model=CheckoutResponse, status_code=status.HTTP_201_CREATED)
def create_transaction(payload: CheckoutRequest, store_id: str = DEFAULT_STORE_ID):
    """Menyimpan transaksi baru secara atomik, idempoten, dan mengurangi stok produk."""
    qty_by_product: dict[str, int] = {}
    for item in payload.items:
        qty_by_product[item.productId] = qty_by_product.get(item.productId, 0) + item.qty

    product_ids = list(qty_by_product.keys())
    if not product_ids:
        raise HTTPException(status_code=400, detail="Keranjang pesanan masih kosong.")

    clean_req_id = (
        payload.clientRequestId.strip()[:64]
        if payload.clientRequestId and payload.clientRequestId.strip()
        else None
    )

    with db_cursor(commit=True) as (_, cursor):
        # Cek idempotency untuk mencegah transaksi tercatat dua kali akibat klik berulang
        if clean_req_id:
            cursor.execute(
                """
                SELECT id FROM transactions
                WHERE store_id = %s AND client_request_id = %s
                LIMIT 1
                """,
                (store_id, clean_req_id),
            )
            existing_tx_row = cursor.fetchone()
            if existing_tx_row:
                existing_tx = _fetch_transaction_by_id(cursor, store_id, existing_tx_row["id"])
                if existing_tx:
                    return CheckoutResponse(
                        transaction=existing_tx,
                        products=_fetch_all_products(cursor, store_id),
                    )

        # Validasi konfigurasi & konfirmasi manual QRIS statis
        if payload.method == "qris":
            cursor.execute(
                """
                SELECT qris_image_url
                FROM store_payment_settings
                WHERE store_id = %s
                LIMIT 1
                """,
                (store_id,),
            )
            qris_row = cursor.fetchone()
            if not qris_row or not qris_row.get("qris_image_url"):
                raise HTTPException(
                    status_code=400,
                    detail="QRIS merchant belum dikonfigurasi. Unggah gambar QRIS terlebih dahulu di Pengaturan QRIS.",
                )
            if payload.qrisConfirmed is not True:
                raise HTTPException(
                    status_code=400,
                    detail="Harap verifikasi dan centang konfirmasi bahwa pembayaran QRIS sudah masuk sebelum menyelesaikan transaksi.",
                )

        placeholders = ", ".join(["%s"] * len(product_ids))
        cursor.execute(
            f"""
            SELECT id, name, price, stock, category, is_available, is_archived
            FROM products
            WHERE store_id = %s AND id IN ({placeholders})
            FOR UPDATE
            """,
            (store_id, *product_ids),
        )
        locked_rows = {r["id"]: r for r in cursor.fetchall()}

        total = 0
        line_items: list[dict] = []
        for pid, qty in qty_by_product.items():
            prod = locked_rows.get(pid)
            if not prod:
                raise HTTPException(status_code=404, detail=f"Produk {pid} tidak ditemukan.")
            if prod["is_archived"] or not prod["is_available"]:
                raise HTTPException(
                    status_code=400,
                    detail=f'Produk "{prod["name"]}" sedang tidak tersedia.',
                )
            if int(prod["stock"]) < qty:
                raise HTTPException(
                    status_code=400,
                    detail=f'Stok "{prod["name"]}" tidak mencukupi (sisa {prod["stock"]}).',
                )
            unit_price = int(prod["price"])
            subtotal = unit_price * qty
            total += subtotal
            line_items.append(
                {
                    "product_id": prod["id"],
                    "product_name": prod["name"],
                    "unit_price": unit_price,
                    "qty": qty,
                    "category": prod["category"],
                    "subtotal": subtotal,
                    "next_stock": int(prod["stock"]) - qty,
                }
            )

        if payload.method == "tunai":
            if payload.cashReceived is None or payload.cashReceived < total:
                raise HTTPException(
                    status_code=400,
                    detail="Uang tunai yang diterima kurang dari total tagihan.",
                )
            cash_received = payload.cashReceived
            change_amount = cash_received - total
            payment_mode = "cash"
            payment_status = "paid"
        else:
            cash_received = None
            change_amount = 0
            payment_mode = "static_qris"
            payment_status = "verified_manual"

        today_prefix = datetime.now().strftime("LK-%Y%m%d-")
        cursor.execute(
            """
            SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(receipt_no, '-', -1) AS UNSIGNED)), 0) AS max_seq
            FROM transactions
            WHERE store_id = %s AND receipt_no LIKE %s
            """,
            (store_id, f"{today_prefix}%"),
        )
        max_seq = int(cursor.fetchone()["max_seq"] or 0)
        receipt_no = f"{today_prefix}{max_seq + 1:03d}"

        tx_id = f"tx-{int(time.time() * 1000)}-{uuid.uuid4().hex[:6]}"
        summary_text = ", ".join(
            f'{li["product_name"]} ({li["qty"]})' if li["qty"] > 1 else li["product_name"]
            for li in line_items
        )

        cursor.execute(
            """
            INSERT INTO transactions (
              id, store_id, receipt_no, client_request_id, method,
              payment_mode, payment_status, total, cash_received, change_amount, summary_text
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                tx_id,
                store_id,
                receipt_no,
                clean_req_id,
                payload.method,
                payment_mode,
                payment_status,
                total,
                cash_received,
                change_amount,
                summary_text,
            ),
        )

        for li in line_items:
            cursor.execute(
                """
                INSERT INTO transaction_items (transaction_id, product_id, product_name, unit_price, qty, category, subtotal)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    tx_id,
                    li["product_id"],
                    li["product_name"],
                    li["unit_price"],
                    li["qty"],
                    li["category"],
                    li["subtotal"],
                ),
            )
            next_available = 1 if li["next_stock"] > 0 else 0
            cursor.execute(
                "UPDATE products SET stock = %s, is_available = %s WHERE id = %s",
                (li["next_stock"], next_available, li["product_id"]),
            )

        cursor.execute("SELECT created_at FROM transactions WHERE id = %s", (tx_id,))
        created_at: datetime = cursor.fetchone()["created_at"]
        updated_products = _fetch_all_products(cursor, store_id)

    created_tx = TransactionOut(
        id=tx_id,
        receiptNo=receipt_no,
        timeLabel=format_time_label_wib(created_at),
        timestamp=to_epoch_ms(created_at) or 0,
        method=payload.method,
        paymentMode=payment_mode,
        paymentStatus=payment_status,
        total=total,
        cashReceived=cash_received,
        change=change_amount,
        items=[
            TransactionItemOut(
                productId=li["product_id"],
                name=li["product_name"],
                price=li["unit_price"],
                qty=li["qty"],
                category=li["category"],
            )
            for li in line_items
        ],
        summaryText=summary_text,
    )
    return CheckoutResponse(transaction=created_tx, products=updated_products)


@app.get("/api/reports", response_model=ReportOut)
def get_report(
    period: ReportPeriod = Query(default="hari-ini"),
    store_id: str = DEFAULT_STORE_ID,
):
    """Menghitung laporan omzet, metode pembayaran, dan 3 menu terlaris langsung dari MySQL."""
    if period == "hari-ini":
        subtitle = "Hari Ini • Shift Pagi–Malam"
        current_filter = "DATE(created_at) = CURDATE()"
        prev_filter = "DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)"
    elif period == "7-hari":
        subtitle = "7 Hari Terakhir • Rekap Mingguan"
        current_filter = "created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)"
        prev_filter = (
            "created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) "
            "AND created_at < DATE_SUB(CURDATE(), INTERVAL 6 DAY)"
        )
    else:
        subtitle = "Bulan Ini • Rekap Bulanan"
        month_start = "DATE_SUB(CURDATE(), INTERVAL DAYOFMONTH(CURDATE()) - 1 DAY)"
        current_filter = f"created_at >= {month_start}"
        prev_filter = (
            f"created_at >= DATE_SUB({month_start}, INTERVAL 1 MONTH) "
            f"AND created_at < {month_start}"
        )

    with db_cursor() as (_, cursor):
        cursor.execute(
            f"""
            SELECT
              COALESCE(SUM(total), 0) AS total_sales,
              COUNT(*) AS total_transactions,
              COALESCE(SUM(CASE WHEN method = 'tunai' THEN total ELSE 0 END), 0) AS tunai_total,
              COALESCE(SUM(CASE WHEN method = 'qris' THEN total ELSE 0 END), 0) AS qris_total
            FROM transactions
            WHERE store_id = %s AND {current_filter}
            """,
            (store_id,),
        )
        summary = cursor.fetchone()

        cursor.execute(
            f"""
            SELECT COALESCE(SUM(total), 0) AS prev_sales
            FROM transactions
            WHERE store_id = %s AND {prev_filter}
            """,
            (store_id,),
        )
        prev_sales = int(cursor.fetchone()["prev_sales"] or 0)

        cursor.execute(
            f"""
            SELECT
              ti.product_name AS name,
              ti.category AS category,
              COALESCE(SUM(ti.qty), 0) AS sold,
              COALESCE(SUM(ti.subtotal), 0) AS revenue
            FROM transaction_items ti
            INNER JOIN transactions t ON t.id = ti.transaction_id
            WHERE t.store_id = %s AND {current_filter.replace('created_at', 't.created_at')}
            GROUP BY ti.product_name, ti.category
            ORDER BY revenue DESC, sold DESC
            """,
            (store_id,),
        )
        top_rows = cursor.fetchall()

    total_sales = int(summary["total_sales"] or 0)
    total_transactions = int(summary["total_transactions"] or 0)
    tunai_total = int(summary["tunai_total"] or 0)
    qris_total = int(summary["qris_total"] or 0)

    average_per_buyer = round(total_sales / total_transactions) if total_transactions > 0 else 0
    if total_sales > 0:
        tunai_pct = round((tunai_total / total_sales) * 100)
        qris_pct = 100 - tunai_pct
    else:
        tunai_pct = 0
        qris_pct = 0

    return ReportOut(
        period=period,
        subtitle=subtitle,
        totalSales=total_sales,
        totalTransactions=total_transactions,
        averagePerBuyer=average_per_buyer,
        tunaiTotal=tunai_total,
        qrisTotal=qris_total,
        tunaiPct=tunai_pct,
        qrisPct=qris_pct,
        trend=_format_trend(total_sales, prev_sales),
        topMenus=[
            TopMenuOut(
                name=r["name"],
                sold=int(r["sold"]),
                category=r["category"],
                revenue=int(r["revenue"]),
            )
            for r in top_rows
        ],
    )


@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    """Menyajikan file hasil build frontend React (dist/) dari server FastAPI."""
    if full_path == "api" or full_path.startswith("api/") or full_path == "uploads" or full_path.startswith("uploads/"):
        raise HTTPException(status_code=404, detail="Endpoint tidak ditemukan.")

    dist_root = DIST_DIR.resolve()
    index_file = dist_root / "index.html"
    if not index_file.is_file():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Frontend belum di-build. Jalankan 'npm run build' terlebih dahulu.",
        )

    if full_path:
        candidate = (dist_root / full_path).resolve()
        if candidate.is_relative_to(dist_root) and candidate.is_file():
            return FileResponse(candidate)

    return FileResponse(index_file)
