# 🏢 NgekostHub — Platform Direktori & SaaS Manajemen Multi-Kost Modern

Aplikasi berbasis web *All-in-One* yang menggabungkan **Direktori Pencarian Kost Publik (seperti Mamikos)** dengan **Sistem Manajemen Operasional & Keuangan Kost (SaaS)** untuk banyak pengelola kost (*Multi-Tenant / Multi-Kost*). Setiap pemilik kost dapat mendaftarkan properti kostnya secara mandiri, mendapatkan halaman katalog kost publik yang dinamis (`/kost/[slug]`), mengelola kamar, penghuni, tagihan otomatis, serta mencairkan pendapatan sewa online melalui **Sistem Dompet Escrow & Pencairan Dana (Withdrawal)**.

---

## ✨ Fitur Utama

### 1. 🌐 Direktori & Marketplace Kost Publik (Pencari Kost)
- **Katalog Multi-Kost Interaktif (`/`)**: Pencari kost dapat mencari dan memfilter berbagai kost berdasarkan **Kata Kunci (Nama/Alamat)**, **Kota/Area**, serta **Tipe Kost** (*Kost Putri*, *Kost Putra*, *Kost Campur*).
- **Halaman Detail Kost Dinamis (`/kost/[slug]`)**: Setiap mitra kost memiliki halaman *landing page* eksklusif yang menampilkan:
  - Galeri foto & katalog kamar tersedia maupun terisi secara *real-time*.
  - **Akses & Lingkungan Sekitar Kost Dinamis**: Daftar titik akses strategis di sekitar kost (minimarket, kampus, halte, rumah sakit, dll.) dan **Jam Pelayanan Survey** yang sepenuhnya dapat dikustomisasi oleh masing-masing pemilik kost.
  - **Simulasi & Pengajuan Sewa / Survey Online**: Calon penghuni dapat memilih kamar, menghitung estimasi biaya sewa multi-bulan, menjadwalkan kunjungan survey, atau langsung mengajukan booking kamar.

### 2. 🏠 Pendaftaran & Isolasi Dashboard Mitra Kost (`1 Pengelola = Banyak Lokasi`)
- **Registrasi Mandiri Pengelola Kost (`/daftar-kost`)**: Pemilik kost baru dapat langsung mendaftarkan akun beserta profil kost, rekening bank pencairan, jam survey, dan akses lingkungan sekitar.
- **Multi-Tenant Data Isolation**: Seluruh data kamar, penghuni, pembayaran, pengeluaran, hingga laporan keuangan terisolasi secara ketat berdasarkan `kostId` masing-masing pengelola.
- **Multi-Lokasi**: Satu pengelola dapat menambahkan beberapa lokasi kost, memilih lokasi aktif, dan mengelola data setiap lokasi secara terpisah dari dashboard yang sama.
- **Pengaturan Profil & Lokasi Kost (`/dashboard/pengaturan`)**: Kelola nama kost, tipe kost, kota, alamat, kontak WhatsApp, tata tertib, jam survey, poin akses strategis sekitar kost, dan rekening bank pencairan kapan saja.

### 3. 📊 Manajemen Operasional & Keuangan Kost (Dashboard Pengelola)
- **Dashboard Analitik Real-Time (`/dashboard`)**: Ringkasan laba bersih bulanan, pendapatan sewa prorata, total pengeluaran, tingkat hunian kamar (*occupancy rate*), pintasan saldo Payment Gateway, dan grafik tren pendapatan tahunan.
- **Manajemen Kamar (`/dashboard/kamar`)**: Kelola nomor kamar (unik per kost), tipe kamar, fasilitas, foto kamar, harga sewa bulanan, dan status ketersediaan.
- **Manajemen Penghuni & Siklus Sewa (`/dashboard/penghuni`)**:
  - Pencatatan data penghuni lengkap dengan KTP/NIK, kontak, durasi sewa (`checkInDate` & `checkOutDate`).
  - Otomatisasi pembuatan akun portal penghuni (`TENANT`) beserta pengiriman kredensial login via email.
  - Fitur **Perpanjang Sewa** dan **Check-Out / Berhenti Sewa** terintegrasi.
- **Tagihan, Invoice & e-Kuitansi Otomatis (`/dashboard/pembayaran`)**:
  - Pembuatan tagihan sewa, pengiriman pengingat tagihan (*Auto-Reminder*) via email, serta cetak **Invoice** dan **e-Kuitansi Lunas (PDF)** resmi beridentitas nama kost masing-masing.
- **Pencatatan Pengeluaran (`/dashboard/pengeluaran`) & Laporan Keuangan (`/dashboard/laporan`)**:
  - Lacak biaya operasional kost (listrik, air, kebersihan, perawatan) dan unduh laporan laba-rugi dalam format **PDF** maupun **Excel (`.xlsx`)**.

### 4. 🏦 Sistem Payment Gateway Terpusat, Dompet Escrow & Pencairan (`/dashboard/pencairan`)
Karena sistem menggunakan **1 Payment Gateway Terpusat (Pakasir — QRIS / Virtual Account / Transfer Online)** untuk kemudahan seluruh mitra kost tanpa perlu mengurus izin *merchant* sendiri-sendiri:
1. **Pembayaran Online Terpusat**: Saat penghuni dari kost mana pun membayar tagihan via Payment Gateway, webhook otomatis memverifikasi status pembayaran menjadi `LUNAS` dan mengirimkan e-Kuitansi PDF.
2. **Buku Besar & Dompet Saldo per Kost (*Escrow Ledger*)**: Dana yang masuk dari Payment Gateway otomatis tercatat sebagai **Saldo Dompet Gateway** milik kost terkait (terpisah dari pencatatan pembayaran tunai langsung ke pemilik kost).
3. **Pengajuan Pencairan Dana (*Withdrawal Request*)**: Pemilik kost dapat mengajukan penarikan saldo kapan saja ke rekening bank mereka (BCA, Mandiri, BRI, BNI, BSI, E-Wallet, dll.).
4. **Panel Verifikasi Pencairan (Super Admin Platform)**: Pengelola utama platform dapat memantau dan memproses pencairan dana mitra kost (`PENDING` → `DIPROSES` → `SELESAI` / `DITOLAK`) beserta catatan bukti transfer.

### 5. 📱 Portal Mandiri Penghuni Kost (`/tenant/dashboard`)
- Penghuni memiliki dashboard khusus untuk melihat informasi kamar, masa aktif sewa, riwayat pembayaran, mengunduh Invoice/Kuitansi PDF, serta membayar tagihan langsung secara online (QRIS / Virtual Account) maupun konfirmasi pembayaran.

---

## 💡 Model Bisnis & Rencana Monetisasi Platform (Tahap Awal — Ramah Pemilik & Penyewa)

Platform mendukung model SaaS berlangganan per lokasi kost:
- **Gratis**: 1 lokasi, maksimal 5 kamar.
- **Basic**: 1 lokasi, maksimal 25 kamar, reminder email dan halaman publik.
- **Pro**: maksimal 3 lokasi, 100 kamar, payment gateway, laporan lanjutan, dan multi-user.
- Paket, harga, batas lokasi/kamar, dan status subscription dapat dikelola Super Admin melalui `/super-admin`.

### Menambahkan Super Admin secara manual di Supabase

Role `SUPER_ADMIN` sudah tersedia pada enum `Role`. Buat akun terlebih dahulu melalui
Supabase Authentication, lalu jalankan query berikut di **Supabase SQL Editor** dengan
email akun yang akan dijadikan Super Admin:

```sql
INSERT INTO "User" ("id", "email", "name", "role")
SELECT
  id::text,
  email,
  COALESCE(raw_user_meta_data->>'name', email),
  'SUPER_ADMIN'::"Role"
FROM auth.users
WHERE email = 'admin@example.com'
ON CONFLICT ("id") DO UPDATE
SET
  "email" = EXCLUDED."email",
  "name" = EXCLUDED."name",
  "role" = 'SUPER_ADMIN'::"Role",
  "updatedAt" = NOW();
```

Role ini adalah role tingkat platform. Super Admin tidak menjadi pemilik salah satu
kost, tetapi dapat melihat seluruh user pengelola, seluruh lokasi kost, jumlah
penghuni, serta mengatur paket dan status subscription dari `/super-admin`.

Control center Super Admin memiliki sidebar khusus untuk ringkasan platform,
pengguna, lokasi dan subscription, paket SaaS, laporan, serta halaman
kustomisasi identitas platform. Pengaturan kustomisasi dapat diakses melalui
`/super-admin/settings` untuk mengubah nama platform, URL logo, warna aksen, dan
email support.

Ganti `admin@example.com` dengan email akun Supabase yang benar. Setelah query
berhasil, logout lalu login kembali. Saat login, akun Super Admin akan langsung
diarahkan ke `/super-admin`.

Untuk memastikan UUID dan role sudah benar, jalankan pengecekan ini:

```sql
SELECT
  auth.id AS auth_id,
  auth.email AS auth_email,
  app."id" AS app_id,
  app."role"
FROM auth.users AS auth
LEFT JOIN "User" AS app ON app."id" = auth.id::text
WHERE auth.email = 'admin@example.com';
```

Nilai `auth_id` dan `app_id` harus sama, serta `app."role"` harus
`SUPER_ADMIN`. Setelah mengubah role, logout dari aplikasi, hapus sesi lama bila
perlu, lalu login kembali.

Agar platform dapat tumbuh cepat di tahap awal tanpa membebani pemilik kost maupun penyewa kamar, rencana skema bisnis & monetisasi yang diterapkan disusun secara bertahap dan ringan:

### 1. Skema Biaya Transaksi Tahap Awal (*Low-Friction Fee*)
Alih-alih memotong komisi persentase besar (seperti 5%–10% yang memberatkan pemilik kost karena nominal sewa kost ratusan ribu hingga jutaan rupiah), platform menerapkan **Biaya Layanan Flat (Tetap) yang Sangat Ringan**:
- **Opsi A — Biaya Layanan Flat Transaksi Online (Rp 2.500 – Rp 5.000 per pembayaran):**
  - Dikenakan hanya ketika penghuni membayar melalui Payment Gateway otomatis (QRIS / Virtual Account) untuk menutup biaya infrastruktur gateway + margin platform.
  - Pembayaran tunai (*Cash*) yang dicatat manual oleh pemilik kost di dashboard **100% Gratis (Rp 0)**.
- **Opsi B — Gratis Biaya Transaksi, Biaya Admin Hanya Saat Pencairan Dana (*Withdrawal Fee* Rp 5.000):**
  - Seluruh uang sewa online masuk 100% utuh ke saldo dompet pemilik kost.
  - Pemilik kost hanya dikenakan biaya admin tetap **Rp 5.000 per penarikan saldo (Withdraw)** ke rekening bank mereka (berapa pun nominal penarikannya, misal menarik Rp 5.000.000 sekaligus tetap hanya Rp 5.000).

### 2. Model SaaS *Freemium* untuk Pengelola Kost
- **Paket Starter (Gratis Selamanya):**
  - Masuk direktori publik NgekostHub, halaman profil kost dinamis, manajemen kamar & penghuni (hingga kuota kamar tertentu, misal 10 kamar), serta pencatatan pembayaran standar.
- **Paket Juragan PRO (Langganan Ringan Rp 35.000 – Rp 49.000 / bulan per Kost):**
  - Unlimited kamar & penghuni.
  - Pengingat tagihan otomatis (*Auto-Reminder* H-3 jatuh tempo via Email & WhatsApp).
  - Cetak e-Kuitansi & Invoice PDF otomatis berlogo/nama kost + Export Laporan Keuangan bulanan/tahunan ke Excel & PDF.

### 3. Fitur Promosi / *Featured Kost* ("Kost Pilihan / Mitra Terverifikasi")
- Pemilik kost dapat mengaktifkan slot **Kost Unggulan (*Featured Listing*)** dengan biaya terjangkau (misal Rp 15.000/minggu atau Rp 45.000/bulan) agar properti kost mereka tampil paling atas (*Pinned*) di halaman pencarian utama lengkap dengan badge **"Mitra Terverifikasi"**.

---

## 🛠️ Tech Stack

Aplikasi ini dibangun menggunakan ekosistem modern JavaScript/TypeScript:

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router & Server Actions)
- **Bahasa**: [TypeScript](https://www.typescriptlang.org/)
- **Database & Auth**: [Supabase](https://supabase.com/) (PostgreSQL + Supabase Auth SSR)
- **ORM**: [Prisma](https://www.prisma.io/)
- **Payment Gateway**: Integrasi Pakasir Payment Gateway (QRIS & Virtual Account + Webhook Otomatis)
- **Email Service**: Nodemailer / SMTP untuk pengiriman Invoice, Kuitansi PDF, akun penyewa, dan pengingat tagihan
- **Styling & UI**: [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), Radix UI, & Lucide Icons
- **PDF & Export**: `jspdf`, `jspdf-autotable`, `xlsx`
- **Visualisasi Data**: `recharts`

---

## 🗄️ Struktur Utama Database (`prisma/schema.prisma`)

- `User` — Akun pengguna (`OWNER`, `PETUGAS`, `TENANT`) yang terhubung dengan Supabase Auth.
- `Kost` — Data properti kost milik masing-masing pengelola (`name`, `slug`, `type` Putra/Putri/Campur, `city`, `address`, `phone`, `surveyHours`, `nearbyAccess`, `rules`, `photos`, serta info rekening bank pencairan).
- `Room` — Data kamar yang terikat ke masing-masing `Kost` (`kostId`, `number`, `type`, `price`, `facilities`, `status`).
- `Tenant` — Data penghuni kost beserta periode sewa (`checkInDate`, `checkOutDate`, `isActive`).
- `Payment` — Data tagihan & pembayaran sewa (`amount`, `period`, `method`, `status`, `dueDate`, `paymentDate`).
- `Expense` — Pencatatan pengeluaran operasional per `Kost` (`kostId`, `title`, `amount`, `category`, `date`).
- `Withdrawal` — Pencatatan pengajuan pencairan saldo Payment Gateway oleh pemilik kost (`kostId`, `amount`, `bankName`, `accountNumber`, `accountHolder`, `status`, `notes`).

---

## 🚀 Cara Menjalankan Project di Komputer Lokal

### 1. Persyaratan Sistem
Pastikan Anda sudah menginstal:
- **Node.js** (Versi 18 atau ke atas disarankan)
- **Git**

### 2. Kloning Repository
```bash
git clone https://github.com/kuliahhavis-droid/manajemen-kost.git
cd manajemen-kost
```

### 3. Instalasi Dependensi
Jalankan perintah berikut untuk menginstal semua library yang dibutuhkan:
```bash
npm install
```

### 4. Konfigurasi Environment Variables
Buat file bernama `.env` di direktori utama (*root*) proyek Anda dan tambahkan konfigurasi berikut:
```env
# URL dan KEY dari Supabase
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT_ID].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="[ANON_KEY_ANDA]"

# Koneksi Database PostgreSQL untuk Prisma
DATABASE_URL="postgresql://[USER]:[PASSWORD]@[HOST]:[PORT]/[DB_NAME]?pgbouncer=true"
DIRECT_URL="postgresql://[USER]:[PASSWORD]@[HOST]:[PORT]/[DB_NAME]"

# Payment Gateway (Pakasir) & Konfigurasi Email (Opsional)
PAKASIR_SLUG="[SLUG_PROYEK_PAKASIR]"
PAKASIR_API_KEY="[API_KEY_PAKASIR]"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 5. Sinkronisasi Database (Prisma)
Generate Prisma Client dan dorong skema database ke Supabase:
```bash
npx prisma generate
npx prisma db push
```

### 6. Jalankan Aplikasi
Jalankan server pengembangan:
```bash
npm run dev
```
Buka [http://localhost:3000](http://localhost:3000) di browser Anda:
- **Halaman Direktori Kost Publik**: `http://localhost:3000`
- **Halaman Pendaftaran Pengelola Kost Baru**: `http://localhost:3000/daftar-kost`
- **Halaman Login Pengelola & Penghuni**: `http://localhost:3000/login`
- **Dashboard Pengelola Kost**: `http://localhost:3000/dashboard`
- **Menu Saldo & Pencairan Dana**: `http://localhost:3000/dashboard/pencairan`

---

## 📦 Deployment (Vercel)

Aplikasi ini siap di-deploy melalui [Vercel](https://vercel.com/):
1. Login ke Vercel dan buat project baru dari repository GitHub Anda.
2. Masukkan seluruh variabel lingkungan yang ada di file `.env` ke bagian **Environment Variables** di Vercel.
3. Pastikan URL Webhook Pakasir diarahkan ke `https://[DOMAIN_ANDA]/api/webhooks/pakasir`.
4. Klik **Deploy** dan tunggu proses build selesai.

---
*Dibuat untuk mempermudah digitalisasi, pemasaran, dan pengelolaan bisnis kost di seluruh Indonesia. 🚀*
