# LokaKasir

Aplikasi kasir ringan (**Point of Sale / POS**), manajemen stok produk, dan laporan penjualan harian untuk UMKM (studi kasus default: **Kedai Ibu Ratna**).

---

## Fitur Utama

- **Login PIN Toko**: Autentikasi menggunakan Nomor HP Toko dan PIN kasir (diverifikasi dengan hash PBKDF2-SHA256).
- **Beranda (Dashboard)**: Ringkasan performa hari ini, status buka/tutup toko, dan akses cepat ke menu utama.
- **Kasir Cepat (POS) & Pembayaran**: Pemilihan menu per kategori, manajemen keranjang, pembayaran **Tunai** (hitung kembalian) maupun **QRIS**, serta tampilan struk transaksi.
- **Manajemen Produk & Stok**: Tambah/edit produk, atur stok cepat, toggle ketersediaan menu, unggah foto produk, serta fitur arsip & pulihkan (arsip lebih dari 90 hari dibersihkan otomatis).
- **Laporan Penjualan**: Rekap omzet untuk periode **Hari Ini**, **7 Hari Terakhir**, dan **Bulan Ini**, rincian metode pembayaran (Tunai vs QRIS), serta 3 menu terlaris.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend**: Python, FastAPI, Uvicorn, PyMySQL, Pydantic
- **Database**: MySQL / MariaDB (kompatibel dengan XAMPP)

---

## Prasyarat

Pastikan perangkat Anda sudah terpasang:

1. **Node.js** (disarankan v20+ atau v22+) dan **npm**
2. **Python** (disarankan 3.10+) dan **pip**
3. **MySQL / MariaDB** (bisa menggunakan **XAMPP**)

---

## Struktur Proyek

```text
IMK_K_4/
├── backend/                # API server FastAPI + koneksi MySQL
│   ├── .env.example        # Contoh konfigurasi environment backend
│   ├── config.py           # Konfigurasi DB, CORS, direktori upload & dist
│   ├── database.py         # Helper koneksi MySQL & hashing PIN
│   ├── main.py             # Endpoint FastAPI & static file serving
│   ├── requirements.txt    # Daftar dependensi Python
│   ├── schemas.py          # Skema request/response Pydantic
│   └── uploads/            # Folder penyimpanan gambar produk hasil upload
├── database/               # Skrip SQL untuk inisialisasi database
│   ├── 01_schema.sql       # Pembuatan database `lokakasir_db` dan tabel
│   └── 02_seed.sql         # Data dummy toko, 12 produk awal, dan transaksi
├── design/                 # Mockup HTML referensi desain UI
├── scripts/                # Skrip utilitas
│   └── dev.mjs             # Menjalankan backend FastAPI + frontend Vite sekaligus
├── src/                    # Source code frontend React + TypeScript
│   ├── api/client.ts       # Klien HTTP untuk berkomunikasi dengan backend
│   ├── components/         # Komponen UI reusable & modal
│   ├── screens/            # Halaman Login, Beranda, Kasir, Pembayaran, Produk, Laporan
│   └── store/usePosStore.ts# State management POS
├── index.html
├── package.json
└── vite.config.ts          # Konfigurasi Vite + proxy `/api` & `/uploads` ke port 8000
```

---

## Cara Menjalankan Proyek

Setelah prasyarat terpenuhi, cukup siapkan database & dependensi sekali, lalu **jalankan frontend dan backend sekaligus dalam satu perintah**.

### 1. Siapkan Database MySQL

1. Jalankan service **MySQL** (misalnya melalui **XAMPP Control Panel** -> klik **Start** pada **MySQL**).
2. Buat database dan isi data awal dengan mengimpor file SQL secara berurutan:
   - `database/01_schema.sql` (membuat database `lokakasir_db` dan seluruh tabel)
   - `database/02_seed.sql` (mengisi data toko default dengan PIN 6 digit, 12 produk, dan transaksi contoh)

**Opsi A — Lewat phpMyAdmin:**
1. Buka `http://localhost/phpmyadmin`.
2. Masuk ke tab **Import**, pilih `database/01_schema.sql`, lalu jalankan.
3. Ulangi langkah import untuk `database/02_seed.sql`.

**Opsi B — Lewat Terminal / MySQL CLI:**
```bash
mysql -u root < database/01_schema.sql
mysql -u root < database/02_seed.sql
```
*(Tambahkan `-p` jika user `root` MySQL Anda menggunakan password.)*

---

### 2. Siapkan Dependensi & Konfigurasi (Sekali Saja)

#### A. Dependensi Backend (Python)

Masuk ke folder `backend`, buat virtual environment, dan install paket Python:

- **Windows (PowerShell):**
  ```powershell
  cd backend
  python -m venv .venv
  .\.venv\Scripts\Activate.ps1
  pip install -r requirements.txt
  Copy-Item .env.example .env
  cd ..
  ```
- **macOS / Linux:**
  ```bash
  cd backend
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements.txt
  cp .env.example .env
  cd ..
  ```

Sesuaikan isi `backend/.env` jika konfigurasi MySQL Anda berbeda dari default berikut:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=lokakasir_db
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

#### B. Dependensi Frontend (Node.js)

Dari folder root proyek (`IMK_K_4`), jalankan:

```bash
npm install
```

---

### 3. Jalankan Frontend & Backend Sekaligus (Satu Perintah)

Dari folder root proyek (`IMK_K_4`), jalankan:

```bash
npm run dev
```

Perintah tersebut (`scripts/dev.mjs`) akan otomatis menyalakan:
- **Backend FastAPI** di `http://127.0.0.1:8000` (menggunakan `backend/.venv` jika tersedia)
- **Frontend React + Vite** di `http://localhost:3000` (proxy `/api` dan `/uploads` otomatis diarahkan ke port `8000`)

Buka aplikasi di browser melalui **`http://localhost:3000`**.

Verifikasi tambahan (opsional):
- Health check API & koneksi DB: `http://127.0.0.1:8000/api/health` (`{"status":"ok","database":"connected"}`)
- Dokumentasi API (Swagger UI): `http://127.0.0.1:8000/docs`

> **Catatan:** Tekan `Ctrl + C` di terminal untuk menghentikan frontend dan backend secara bersamaan.

---

## Akun Login Default

Saat pertama kali dibuka, form Nomor HP dan PIN di halaman login sengaja dikosongkan. Setelah mengimpor `database/02_seed.sql`, masukkan kredensial berikut:

- **Nomor HP Toko**: `0812-3456-7890` *(atau `081234567890`)*
- **PIN Default (6 digit)**: `123456`

> Jika lupa saat pengujian, Anda juga bisa mengklik tombol **"Lupa PIN? Bantuan"** di halaman login.

---

## Menjalankan Build Produksi (Single Server)

Backend FastAPI juga dapat menyajikan hasil build frontend secara langsung dari folder `dist/`:

1. Build frontend dari folder root proyek:
   ```bash
   npm run build
   ```
2. Pastikan service MySQL menyala, lalu jalankan backend di folder `backend/`:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```
3. Akses aplikasi langsung melalui `http://127.0.0.1:8000`.

---

## Skrip npm yang Tersedia

Jalankan dari folder root proyek:

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan backend FastAPI (`:8000`) & frontend Vite (`:3000`) sekaligus |
| `npm run dev:frontend` | Menjalankan dev server Vite (frontend saja) di port `3000` |
| `npm run build` | Membuild aplikasi frontend ke folder `dist/` |
| `npm run preview` | Pratinjau lokal hasil build `dist/` |
| `npm run lint` | Pengecekan tipe TypeScript (`tsc --noEmit`) |
| `npm run clean` | Menghapus folder `dist/` |

---

## Troubleshooting

- **`Koneksi database gagal` saat cek `/api/health`:**
  Pastikan MySQL sudah aktif, database `lokakasir_db` sudah dibuat dari `database/01_schema.sql`, dan kredensial di `backend/.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) sudah benar.
- **Gagal login atau data produk kosong di frontend:**
  Pastikan backend `uvicorn` aktif di port `8000` dan `database/02_seed.sql` sudah diimpor.
- **Error PowerShell `Activate.ps1 cannot be loaded because running scripts is disabled`:**
  Jalankan `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` di PowerShell, atau panggil Python langsung dari `.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000`.
