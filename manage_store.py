"""Utilitas CLI admin lokal untuk mengelola akun warung/toko LokaKasir."""

from __future__ import annotations

import argparse
import os
from pathlib import Path
import re
import subprocess
import sys

if os.name == "nt":
    import ctypes
    import msvcrt
else:
    import termios
    import tty

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"
VENV_DIR = ROOT_DIR / ".venv"


def _get_venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"


def _ensure_venv_and_backend_imports() -> None:
    venv_python = _get_venv_python()
    if venv_python.is_file() and Path(sys.prefix).resolve() != VENV_DIR.resolve():
        proc = subprocess.run([str(venv_python), str(Path(__file__).resolve()), *sys.argv[1:]])
        sys.exit(proc.returncode)

    backend_str = str(BACKEND_DIR)
    if backend_str not in sys.path:
        sys.path.insert(0, backend_str)


_ensure_venv_and_backend_imports()

from database import db_cursor, hash_pin, normalize_phone  # noqa: E402
from db_init import ensure_database_initialized  # noqa: E402


def _ensure_db_ready() -> None:
    ok, err = ensure_database_initialized()
    if not ok:
        raise RuntimeError(
            f"Tidak dapat terhubung ke MySQL ({err}). "
            "Pastikan layanan MySQL di XAMPP sudah dijalankan."
        )


def _validate_pin(pin: str) -> str:
    clean = pin.strip()
    if not re.fullmatch(r"\d{6}", clean):
        raise ValueError("PIN harus terdiri dari tepat 6 digit angka (contoh: 654321).")
    return clean


def _validate_phone(phone: str) -> tuple[str, str]:
    clean = phone.strip()
    digits = normalize_phone(clean)
    if len(digits) < 6 or len(clean) > 32:
        raise ValueError("Nomor HP harus berisi minimal 6 digit dan maksimal 32 karakter.")
    return clean, digits


def _slugify_store_id(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")
    base = f"store-{slug[:48]}" if slug else "store-warung"
    return base.rstrip("-")


def _find_store(cursor, target: str) -> dict | None:
    clean = target.strip()
    if not clean:
        return None
    cursor.execute("SELECT id, name, phone, is_open FROM stores ORDER BY created_at ASC")
    rows = cursor.fetchall()
    for row in rows:
        if row["id"] == clean:
            return row
    target_digits = normalize_phone(clean)
    if target_digits:
        for row in rows:
            if normalize_phone(row["phone"]) == target_digits:
                return row
    return None


def _phone_exists(cursor, digits: str, exclude_store_id: str | None = None) -> dict | None:
    cursor.execute("SELECT id, name, phone FROM stores")
    for row in cursor.fetchall():
        if exclude_store_id and row["id"] == exclude_store_id:
            continue
        if normalize_phone(row["phone"]) == digits:
            return row
    return None


def _get_all_stores_summary() -> list[dict]:
    _ensure_db_ready()
    with db_cursor() as (_, cursor):
        cursor.execute(
            """
            SELECT
              s.id,
              s.name,
              s.phone,
              s.is_open,
              (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id AND p.is_archived = 0) AS product_count,
              (SELECT COUNT(*) FROM transactions t WHERE t.store_id = s.id) AS tx_count,
              (SELECT CASE WHEN q.qris_image_url IS NOT NULL AND q.qris_image_url <> '' THEN 1 ELSE 0 END
               FROM store_payment_settings q WHERE q.store_id = s.id LIMIT 1) AS has_qris
            FROM stores s
            ORDER BY s.created_at ASC, s.name ASC
            """
        )
        return cursor.fetchall()


def list_stores() -> list[dict]:
    rows = _get_all_stores_summary()

    print("\n=== Daftar Warung / Toko Terdaftar ===")
    if not rows:
        print("(Belum ada data toko)")
        return []

    for idx, row in enumerate(rows, start=1):
        status_label = "BUKA" if row["is_open"] else "TUTUP"
        qris_label = "QRIS aktif" if row.get("has_qris") else "QRIS belum diatur"
        print(
            f"{idx}. {row['name']} [{row['id']}]\n"
            f"   No HP : {row['phone']} | Status: {status_label}\n"
            f"   Data  : {row['product_count']} produk, {row['tx_count']} transaksi, {qris_label}"
        )
    print()
    return rows


def add_store(
    name: str,
    phone: str,
    pin: str,
    store_id: str | None = None,
    is_open: bool = True,
) -> dict:
    clean_name = name.strip()
    if not clean_name or len(clean_name) > 150:
        raise ValueError("Nama warung wajib diisi (maksimal 150 karakter).")
    clean_phone, digits = _validate_phone(phone)
    clean_pin = _validate_pin(pin)

    _ensure_db_ready()
    with db_cursor(commit=True) as (_, cursor):
        conflict = _phone_exists(cursor, digits)
        if conflict:
            raise ValueError(
                f"Nomor HP {clean_phone} sudah terdaftar pada warung '{conflict['name']}' ({conflict['id']})."
            )

        candidate_id = store_id.strip() if store_id and store_id.strip() else _slugify_store_id(clean_name)
        if len(candidate_id) > 64:
            candidate_id = candidate_id[:64]

        cursor.execute("SELECT id FROM stores WHERE id = %s", (candidate_id,))
        if cursor.fetchone():
            if store_id and store_id.strip():
                raise ValueError(f"ID toko '{candidate_id}' sudah digunakan.")
            suffix = 2
            while True:
                next_id = f"{candidate_id[:58]}-{suffix}"
                cursor.execute("SELECT id FROM stores WHERE id = %s", (next_id,))
                if not cursor.fetchone():
                    candidate_id = next_id
                    break
                suffix += 1

        pin_hash = hash_pin(clean_pin)
        cursor.execute(
            """
            INSERT INTO stores (id, name, phone, pin_hash, is_open)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (candidate_id, clean_name, clean_phone, pin_hash, 1 if is_open else 0),
        )

    print(
        f"\n[sukses] Warung '{clean_name}' berhasil ditambahkan.\n"
        f"         ID Toko : {candidate_id}\n"
        f"         No HP   : {clean_phone}\n"
        f"         PIN     : {clean_pin}\n"
        "         Warung ini siap login dengan katalog produk kosong miliknya sendiri.\n"
    )
    return {"id": candidate_id, "name": clean_name, "phone": clean_phone}


def reset_store_pin(target: str, new_pin: str) -> None:
    clean_pin = _validate_pin(new_pin)
    _ensure_db_ready()
    with db_cursor(commit=True) as (_, cursor):
        store = _find_store(cursor, target)
        if not store:
            raise ValueError(f"Warung dengan ID atau Nomor HP '{target}' tidak ditemukan.")
        cursor.execute(
            "UPDATE stores SET pin_hash = %s WHERE id = %s",
            (hash_pin(clean_pin), store["id"]),
        )
    print(f"\n[sukses] PIN untuk '{store['name']}' ({store['phone']}) berhasil diperbarui.\n")


def update_store(target: str, name: str | None = None, phone: str | None = None) -> None:
    _ensure_db_ready()
    with db_cursor(commit=True) as (_, cursor):
        store = _find_store(cursor, target)
        if not store:
            raise ValueError(f"Warung dengan ID atau Nomor HP '{target}' tidak ditemukan.")

        next_name = name.strip() if name and name.strip() else store["name"]
        if len(next_name) > 150:
            raise ValueError("Nama warung maksimal 150 karakter.")

        if phone and phone.strip():
            next_phone, digits = _validate_phone(phone)
            conflict = _phone_exists(cursor, digits, exclude_store_id=store["id"])
            if conflict:
                raise ValueError(
                    f"Nomor HP {next_phone} sudah dipakai warung '{conflict['name']}'."
                )
        else:
            next_phone = store["phone"]

        cursor.execute(
            "UPDATE stores SET name = %s, phone = %s WHERE id = %s",
            (next_name, next_phone, store["id"]),
        )
    print(f"\n[sukses] Data warung '{store['id']}' diperbarui -> {next_name} ({next_phone}).\n")


def delete_store(target: str) -> None:
    _ensure_db_ready()
    with db_cursor(commit=True) as (_, cursor):
        store = _find_store(cursor, target)
        if not store:
            raise ValueError(f"Warung dengan ID atau Nomor HP '{target}' tidak ditemukan.")
        cursor.execute("DELETE FROM stores WHERE id = %s", (store["id"],))
    print(f"\n[sukses] Warung '{store['name']}' ({store['id']}) beserta datanya telah dihapus.\n")


def _enable_windows_ansi() -> bool:
    """Mengaktifkan dukungan ANSI escape code pada terminal Windows 10/11."""
    if os.name != "nt":
        return True
    try:
        kernel32 = ctypes.windll.kernel32
        handle = kernel32.GetStdHandle(-11)  # STD_OUTPUT_HANDLE
        mode = ctypes.c_uint32()
        if kernel32.GetConsoleMode(handle, ctypes.byref(mode)):
            return bool(kernel32.SetConsoleMode(handle, mode.value | 0x0004))
    except Exception:
        pass
    return False


def _read_key() -> str:
    """Membaca satu tombol keyboard (termasuk panah atas/bawah, Enter, Backspace, Esc)."""
    if os.name == "nt":
        ch = msvcrt.getwch()
        if ch in ("\x00", "\xe0"):
            ext = msvcrt.getwch()
            return {"H": "UP", "P": "DOWN", "K": "LEFT", "M": "RIGHT"}.get(ext, "")
        if ch == "\x03":
            raise KeyboardInterrupt
        if ch in ("\r", "\n"):
            return "ENTER"
        if ch in ("\x08", "\x7f"):
            return "BACKSPACE"
        if ch == "\x1b":
            return "ESC"
        return ch

    fd = sys.stdin.fileno()
    old_settings = termios.tcgetattr(fd)
    try:
        tty.setraw(fd)
        ch = sys.stdin.read(1)
        if ch == "\x03":
            raise KeyboardInterrupt
        if ch in ("\r", "\n"):
            return "ENTER"
        if ch in ("\x08", "\x7f"):
            return "BACKSPACE"
        if ch == "\x1b":
            seq = sys.stdin.read(1)
            if seq == "[":
                code = sys.stdin.read(1)
                return {"A": "UP", "B": "DOWN", "C": "RIGHT", "D": "LEFT"}.get(code, "")
            return "ESC"
        return ch
    finally:
        termios.tcsetattr(fd, termios.TCSADRAIN, old_settings)


class ActionCancelled(Exception):
    """Dilempar saat pengguna menekan tombol Esc untuk membatalkan aksi."""


def _prompt_line(prompt_label: str, *, mask: bool = False) -> str:
    """Membaca satu baris input (opsional bertanda '*') dan membatalkan jika Esc ditekan."""
    if not sys.stdin.isatty():
        return input(f"{prompt_label}: ")

    sys.stdout.write(f"{prompt_label}: ")
    sys.stdout.flush()
    chars: list[str] = []

    while True:
        key = _read_key()
        if key == "ENTER":
            sys.stdout.write("\n")
            sys.stdout.flush()
            return "".join(chars)
        if key == "ESC":
            sys.stdout.write("\n")
            sys.stdout.flush()
            raise ActionCancelled()
        if key == "BACKSPACE":
            if chars:
                chars.pop()
                sys.stdout.write("\b \b")
                sys.stdout.flush()
            continue
        if key in ("UP", "DOWN", "LEFT", "RIGHT", ""):
            continue
        if len(key) == 1 and key.isprintable():
            chars.append(key)
            sys.stdout.write("*" if mask else key)
            sys.stdout.flush()


def _prompt_pin_with_confirm(prompt_label: str = "PIN 6 digit") -> str:
    while True:
        pin = _prompt_line(prompt_label, mask=True).strip()
        try:
            _validate_pin(pin)
        except ValueError as exc:
            print(f"[error] {exc}")
            continue
        confirm = _prompt_line("Ulangi PIN 6 digit", mask=True).strip()
        if pin != confirm:
            print("[error] Konfirmasi PIN tidak cocok. Silakan ulangi.")
            continue
        return pin


def _select_with_arrows(
    title: str,
    options: list[tuple[str, str]],
    *,
    allow_cancel: bool = False,
    cancel_hint: str = "Esc untuk batal",
) -> str | None:
    """Menampilkan menu pilihan interaktif yang bisa dinavigasi dengan tombol panah."""
    if not options:
        return None

    if not sys.stdin.isatty() or not sys.stdout.isatty():
        print(f"\n{title}")
        for idx, (_key, label) in enumerate(options, start=1):
            print(f"  {idx}. {label}")
        raw = input("Pilih nomor: ").strip()
        if raw.isdigit() and 1 <= int(raw) <= len(options):
            return options[int(raw) - 1][0]
        return None

    ansi_ok = _enable_windows_ansi()
    selected_idx = 0

    print(f"\n{title}")
    hint = "Panah Atas/Bawah untuk memilih, Enter untuk lanjut"
    if allow_cancel:
        hint += f", {cancel_hint}"
    print(f"({hint})\n")

    def _render(first_draw: bool) -> None:
        if not first_draw and ansi_ok:
            sys.stdout.write(f"\x1b[{len(options)}A")
        for idx, (_key, label) in enumerate(options):
            marker = ">" if idx == selected_idx else " "
            line = f"  {marker} {label}"
            if ansi_ok:
                sys.stdout.write(f"\r\x1b[2K{line}\n")
            else:
                print(line)
        sys.stdout.flush()

    _render(first_draw=True)

    while True:
        key = _read_key()
        if key in ("UP", "LEFT", "k", "K", "w", "W"):
            selected_idx = (selected_idx - 1) % len(options)
            _render(first_draw=False)
        elif key in ("DOWN", "RIGHT", "j", "J", "s", "S"):
            selected_idx = (selected_idx + 1) % len(options)
            _render(first_draw=False)
        elif key == "ENTER":
            print()
            return options[selected_idx][0]
        elif key in ("ESC", "q", "Q") and allow_cancel:
            print()
            return None
        elif key.isdigit():
            for idx, (opt_key, _) in enumerate(options):
                if opt_key == key:
                    selected_idx = idx
                    _render(first_draw=False)
                    print()
                    return opt_key


def _pick_store_interactive(rows: list[dict]) -> dict | None:
    if not rows:
        print("(Belum ada data toko)\n")
        return None

    options = [
        (
            row["id"],
            f"{row['name']} ({row['phone']}) — {row['product_count']} produk, {row['tx_count']} transaksi",
        )
        for row in rows
    ]
    picked_id = _select_with_arrows(
        "Pilih Warung / Toko:",
        options,
        allow_cancel=True,
    )
    if not picked_id:
        print("[batal] Aksi dibatalkan.\n")
        return None
    for row in rows:
        if row["id"] == picked_id:
            return row
    return None


def _interactive_menu() -> int:
    menu_options = [
        ("1", "1. Lihat daftar warung/toko"),
        ("2", "2. Tambah warung/toko baru"),
        ("3", "3. Ganti / reset PIN warung"),
        ("4", "4. Ubah nama atau nomor HP warung"),
        ("5", "5. Hapus warung"),
        ("0", "0. Keluar"),
    ]

    while True:
        menu = _select_with_arrows(
            "=== Utilitas Admin Toko LokaKasir ===",
            menu_options,
            allow_cancel=True,
            cancel_hint="Esc untuk keluar",
        )
        try:
            if menu in ("0", None):
                print("Keluar dari utilitas admin.")
                return 0
            if menu == "1":
                list_stores()
            elif menu == "2":
                print("(Tekan Esc kapan saja untuk membatalkan)\n")
                name = _prompt_line("Nama warung baru (misal: Warung Mbak Sari)").strip()
                phone = _prompt_line("Nomor HP login (misal: 0813-1111-2222)").strip()
                pin = _prompt_pin_with_confirm()
                custom_id = _prompt_line("ID toko opsional (Enter untuk otomatis)").strip() or None
                add_store(name=name, phone=phone, pin=pin, store_id=custom_id)
            elif menu == "3":
                rows = _get_all_stores_summary()
                selected = _pick_store_interactive(rows)
                if selected:
                    print("(Tekan Esc kapan saja untuk membatalkan)\n")
                    new_pin = _prompt_pin_with_confirm(f"PIN baru untuk {selected['name']}")
                    reset_store_pin(selected["id"], new_pin)
            elif menu == "4":
                rows = _get_all_stores_summary()
                selected = _pick_store_interactive(rows)
                if selected:
                    print("(Tekan Esc kapan saja untuk membatalkan, Enter untuk lewati field)\n")
                    new_name = _prompt_line(f"Nama baru [{selected['name']}]").strip() or None
                    new_phone = _prompt_line(f"Nomor HP baru [{selected['phone']}]").strip() or None
                    update_store(selected["id"], name=new_name, phone=new_phone)
            elif menu == "5":
                rows = _get_all_stores_summary()
                selected = _pick_store_interactive(rows)
                if selected:
                    print("(Tekan Esc kapan saja untuk membatalkan)\n")
                    confirm = _prompt_line(
                        f"Ketik HAPUS untuk menghapus '{selected['name']}' beserta semua produk/transaksinya"
                    ).strip()
                    if confirm == "HAPUS":
                        delete_store(selected["id"])
                    else:
                        print("[batal] Penghapusan dibatalkan.\n")
        except ActionCancelled:
            print("[batal] Aksi dibatalkan.\n")
        except Exception as exc:
            print(f"\n[error] {exc}\n")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Utilitas admin lokal untuk mengelola akun warung LokaKasir tanpa tombol daftar di UI."
    )
    subparsers = parser.add_subparsers(dest="command")

    subparsers.add_parser("list", help="Tampilkan semua warung yang terdaftar.")

    p_add = subparsers.add_parser("add", help="Tambahkan warung/toko baru.")
    p_add.add_argument("--name", required=True, help="Nama warung/toko.")
    p_add.add_argument("--phone", required=True, help="Nomor HP untuk login.")
    p_add.add_argument("--pin", required=True, help="PIN login 6 digit angka.")
    p_add.add_argument("--id", dest="store_id", default=None, help="ID toko opsional.")
    p_add.add_argument("--closed", action="store_true", help="Set status awal toko menjadi tutup.")

    p_pin = subparsers.add_parser("reset-pin", help="Ganti PIN login warung.")
    p_pin.add_argument("--target", required=True, help="ID toko atau Nomor HP warung.")
    p_pin.add_argument("--pin", required=True, help="PIN baru 6 digit angka.")

    p_upd = subparsers.add_parser("update", help="Ubah nama atau Nomor HP warung.")
    p_upd.add_argument("--target", required=True, help="ID toko atau Nomor HP warung.")
    p_upd.add_argument("--name", default=None, help="Nama warung baru.")
    p_upd.add_argument("--phone", default=None, help="Nomor HP baru.")

    p_del = subparsers.add_parser("delete", help="Hapus warung beserta datanya.")
    p_del.add_argument("--target", required=True, help="ID toko atau Nomor HP warung.")
    p_del.add_argument("--yes", action="store_true", help="Konfirmasi hapus tanpa prompt.")

    args = parser.parse_args()

    if not args.command:
        return _interactive_menu()

    if args.command == "list":
        list_stores()
    elif args.command == "add":
        add_store(
            name=args.name,
            phone=args.phone,
            pin=args.pin,
            store_id=args.store_id,
            is_open=not args.closed,
        )
    elif args.command == "reset-pin":
        reset_store_pin(args.target, args.pin)
    elif args.command == "update":
        update_store(args.target, name=args.name, phone=args.phone)
    elif args.command == "delete":
        if not args.yes:
            ans = input(f"Yakin hapus warung '{args.target}'? (y/N): ").strip().lower()
            if ans != "y":
                print("[batal] Penghapusan dibatalkan.")
                return 0
        delete_store(args.target)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("\nDibatalkan.")
        sys.exit(0)
    except Exception as exc:
        print(f"[error] {exc}", file=sys.stderr)
        sys.exit(1)
