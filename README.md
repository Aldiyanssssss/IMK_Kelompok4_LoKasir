# LokaKasir

Aplikasi kasir ringan (**Point of Sale / POS**), manajemen stok produk, pembayaran **Tunai & QRIS**, dan laporan penjualan harian untuk UMKM (studi kasus default: **Kedai Ibu Ratna**).

---

## Fitur Utama

- **Login PIN Toko**: Autentikasi menggunakan Nomor HP Toko dan PIN kasir (diverifikasi dengan hash PBKDF2-SHA256).
- **Beranda (Dashboard)**: Ringkasan performa hari ini, status buka/tutup toko, dan akses cepat ke menu utama.
- **Kasir Cepat (POS) & Pembayaran**: Pemilihan menu per kategori, manajemen keranjang, pembayaran **Tunai** (hitung kembalian) maupun **QRIS Statis** (pengaturan gambar QRIS merchant & konfirmasi manual + *idempotency key*), serta tampilan & cetak struk transaksi.
- **Manajemen Produk & Stok**: Tambah/edit produk, atur stok cepat, toggle ketersediaan menu, unggah foto produk, serta fitur arsip & pulihkan (arsip lebih dari 90 hari dibersihkan otomatis).
- **Laporan Penjualan & Ekspor PDF**: Rekap omzet untuk periode **Hari Ini**, **7 Hari Terakhir**, dan **Bulan Ini**, rincian metode pembayaran (Tunai vs QRIS), 3 menu terlaris, serta ekspor laporan ke **PDF** (`jsPDF`).

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, jsPDF
- **Backend**: Python, FastAPI, Uvicorn, PyMySQL, Pydantic
- **Database**: MySQL / MariaDB (kompatibel dengan XAMPP)

---

## Prasyarat

Pastikan perangkat Anda sudah terpasang:

1. **Python** (disarankan 3.10+) dan `pip`
2. **Node.js** (disarankan v20+ atau v22+) dan `npm`
3. **MySQL / MariaDB** (misalnya melalui **XAMPP**)

---

## Struktur Proyek

```text
IMK_K_4/
├── .venv/                  # Virtual environment Python terpadu di root (dibuat otomatis)
├── main.py                 # Entry point tunggal (auto-setup venv, deps, DB MySQL, & run dev)
├── manage_store.py         # Utilitas CLI admin lokal untuk tambah warung & ganti PIN
├── start.bat               # Launcher klik-ganda Windows (menjalankan main.py)
├── backend/                # API server FastAPI + koneksi MySQL
│   ├── .env.example        # Contoh konfigurasi environment backend
│   ├── config.py           # Konfigurasi DB, CORS, direktori upload & dist
│   ├── database.py         # Helper koneksi MySQL & hashing PIN
│   ├── db_init.py          # Inisialisasi & migrasi otomatis database MySQL saat startup
│   ├── main.py             # Endpoint FastAPI & static file serving
│   ├── requirements.txt    # Daftar dependensi Python
│   ├── schemas.py          # Skema request/response Pydantic
│   └── uploads/            # Folder penyimpanan gambar produk & QRIS hasil upload
├── database/               # Skrip SQL referensi & data awal (dijalankan otomatis saat kosong)
│   ├── 01_schema.sql       # Pembuatan database `lokakasir_db` dan seluruh tabel
│   ├── 02_seed.sql         # Data dummy toko, 12 produk awal, dan transaksi
│   └── 03_migration_qris_and_idempotency.sql
├── design/                 # Mockup HTML referensi desain UI
├── scripts/
│   └── dev.mjs             # Wrapper `npm run dev` yang meneruskan ke `main.py`
├── src/                    # Source code frontend React + TypeScript
│   ├── api/client.ts       # Klien HTTP untuk berkomunikasi dengan backend
│   ├── components/         # Komponen UI reusable & modal (termasuk Pengaturan QRIS)
│   ├── context/            # Context pengaturan QRIS
│   ├── screens/            # Halaman Login, Beranda, Kasir, Pembayaran, Produk, Laporan
│   ├── store/usePosStore.ts# State management POS
│   └── utils/              # Utilitas upload gambar & ekspor laporan PDF
├── index.html
├── package.json
└── vite.config.ts          # Konfigurasi Vite + proxy `/api` & `/uploads` ke port 8000
```

---

## Cara Menjalankan Proyek (1 Perintah)

Proyek ini sudah disiapkan agar pengguna yang baru melakukan `git clone` atau `git pull` tidak perlu setup manual satu per satu.

### 1. Nyalakan MySQL (XAMPP)

Buka **XAMPP Control Panel** lalu klik **Start** pada baris **MySQL**.

> **Catatan:** Anda **tidak perlu** mengimpor file `.sql` secara manual lewat phpMyAdmin. Saat server berjalan, backend otomatis membuat database `lokakasir_db`, tabel-tabelnya, migrasi kolom QRIS, dan mengisi data awal jika tabel toko masih kosong.

### 2. Jalankan Frontend, Virtual Environment, & Backend Sekaligus

Dari folder root proyek (`IMK_K_4`), pilih salah satu cara berikut:

- **Cara A — Lewat Python:**
  ```powershell
  python main.py
  ```
- **Cara B — Lewat npm:**
  ```powershell
  npm run dev
  ```
- **Cara C — Klik ganda di Windows:**
  Klik dua kali file [`start.bat`](start.bat).

Perintah tunggal di atas akan otomatis melakukan:
1. Membuat `.venv/` di root proyek (jika belum ada) dan masuk ke dalamnya.
2. Mengecek dan menginstall dependensi Python dari [`backend/requirements.txt`](backend/requirements.txt) jika ada paket yang belum terpasang atau berubah.
3. Membuat `backend/.env` dari [`backend/.env.example`](backend/.env.example) jika belum ada.
4. Mengecek dan menjalankan `npm install` jika `node_modules/` belum ada atau `package.json` berubah.
5. Menginisialisasi & mengisi data awal database MySQL `lokakasir_db` (jika masih kosong).
6. Menyalakan **Backend FastAPI** (`http://127.0.0.1:8000`) dan **Frontend Vite** (`http://localhost:3000`) secara bersamaan.

Buka aplikasi di browser melalui **`http://localhost:3000`**.

Verifikasi tambahan (opsional):
- Health check API & koneksi DB: `http://127.0.0.1:8000/api/health` (`{"status":"ok","database":"connected"}`)
- Dokumentasi API (Swagger UI): `http://127.0.0.1:8000/docs`

> **Catatan:** Tekan `Ctrl + C` di terminal untuk menghentikan frontend dan backend secara bersamaan.

---

## Opsi Setup & Konfigurasi Lanjutan

- **Menyiapkan lingkungan tanpa menyalakan server:**
  ```powershell
  python main.py --setup-only
  ```
- **Menyesuaikan koneksi MySQL:**
  Edit `backend/.env` (dibuat otomatis saat pertama kali jalan) jika MySQL lokal Anda memakai port atau password berbeda:
  ```env
  DB_HOST=127.0.0.1
  DB_PORT=3306
  DB_USER=root
  DB_PASSWORD=
  DB_NAME=lokakasir_db
  CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
  ```
- **Import SQL manual (opsional):**
  Jika ingin mereset atau mengimpor database secara manual, file SQL tetap tersedia di folder `database/` (`01_schema.sql`, `02_seed.sql`, `03_migration_qris_and_idempotency.sql`).

---

## Akun Login Default

Saat pertama kali dibuka, form Nomor HP dan PIN di halaman login sengaja dikosongkan. Setelah database terinisialisasi otomatis, masukkan kredensial berikut:

- **Nomor HP Toko**: `0812-3456-7890` *(atau `081234567890`)*
- **PIN Default (6 digit)**: `123456`

> Jika lupa PIN saat login, klik tombol **"Lupa PIN? Hubungi Admin (WhatsApp)"** di halaman login untuk diarahkan langsung ke WhatsApp Admin.

### Mengatur Nomor WhatsApp Admin (Lupa PIN)

Saat ini tombol **Lupa PIN** masih memakai nomor placeholder (`6281200000000`). Sebelum digunakan oleh warung/toko atau dideploy online, ganti nomor WhatsApp Admin dengan salah satu cara berikut:

1. **Langsung di kode frontend** — buka [`src/screens/LoginScreen.tsx`](src/screens/LoginScreen.tsx), lalu ubah konstanta `ADMIN_WHATSAPP_NUMBER`:
   ```ts
   const ADMIN_WHATSAPP_NUMBER = (
     (import.meta.env.VITE_ADMIN_WHATSAPP as string | undefined) || '6281234567890'
   ).replace(/\D/g, '');
   ```
   *(Gunakan format kode negara tanpa `+` atau spasi, misalnya `0812-3456-7890` menjadi `6281234567890`.)*
2. **Atau lewat environment Vite** — buat file `.env` di root proyek dan isi:
   ```env
   VITE_ADMIN_WHATSAPP=6281234567890
   ```
   *(Jika memakai build produksi, jalankan ulang `npm run build` setelah mengubah nomor.)*

---

## Mengelola Multi-Toko / Tambah Warung Baru (CLI Admin)

Aplikasi mendukung **banyak warung dalam 1 server lokal**: tiap perangkat/sesi login (misalnya laptop via `localhost` dan HP via IP Wi-Fi) dapat masuk ke akun warung berbeda dan otomatis melihat **produk, stok, QRIS, transaksi, serta laporan masing-masing** tanpa tombol daftar publik di UI.

Pastikan **MySQL (XAMPP)** aktif, lalu jalankan dari root proyek:

- **Mode menu interaktif:**
  ```powershell
  python manage_store.py
  ```
- **Atau langsung lewat argumen CLI:**
  ```powershell
  # Lihat daftar warung terdaftar
  python manage_store.py list

  # Tambah warung baru
  python manage_store.py add --name "Warung Mbak Sari" --phone "0813-1111-2222" --pin 654321

  # Ganti / reset PIN warung
  python manage_store.py reset-pin --target "0813-1111-2222" --pin 112233
  ```

---

## Menjalankan Build Produksi (Single Server)

Backend FastAPI juga dapat menyajikan hasil build frontend secara langsung dari folder `dist/`:

1. Build frontend dari folder root proyek:
   ```powershell
   npm run build
   ```
2. Pastikan service MySQL menyala, lalu jalankan backend menggunakan `.venv` di root:
   ```powershell
   cd backend
   ..\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```
3. Akses aplikasi langsung melalui `http://127.0.0.1:8000`.

---

## Skrip & Perintah yang Tersedia

| Perintah | Fungsi |
| :--- | :--- |
| `python main.py` / `npm run dev` / `start.bat` | Auto-setup `.venv`, dependensi, DB MySQL, lalu jalankan backend (`:8000`) & frontend (`:3000`) |
| `python main.py --setup-only` | Menyiapkan `.venv`, dependensi Python & Node, `.env`, dan cek DB tanpa menjalankan server |
| `python manage_store.py` | Utilitas CLI admin untuk melihat, menambah, mengubah, atau mereset PIN warung |
| `npm run dev:frontend` | Menjalankan dev server Vite (frontend saja) di port `3000` |
| `npm run build` | Membuild aplikasi frontend ke folder `dist/` |
| `npm run preview` | Pratinjau lokal hasil build `dist/` |
| `npm run lint` | Pengecekan tipe TypeScript (`tsc --noEmit`) |
| `npm run clean` | Menghapus folder `dist/` |

---

## Troubleshooting

- **`MySQL belum terjangkau` / `Koneksi database gagal`:**
  Pastikan **MySQL** sudah berstatus **Running** di XAMPP Control Panel, dan kredensial di `backend/.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) sesuai dengan MySQL lokal Anda. Setelah MySQL dinyalakan, refresh browser atau klik **"Coba Lagi"** — database akan terinisialisasi otomatis.
- **`Python tidak ditemukan` atau `node/npm tidak ditemukan`:**
  Pastikan Python 3.10+ dan Node.js v20+ sudah terpasang dan ditambahkan ke `PATH` sistem.
- **Error PowerShell `Activate.ps1 cannot be loaded because running scripts is disabled`:**
  Anda tidak perlu mengaktifkan `.venv` secara manual jika menjalankan lewat `python main.py`, `npm run dev`, atau `start.bat`. Jika tetap ingin mengaktifkan manual di PowerShell, jalankan `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.
