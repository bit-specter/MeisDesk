# MEIS Desk

MEIS Desk adalah aplikasi manajemen klien dan project berbasis React, Express, dan MySQL. Aplikasi ini memiliki fitur autentikasi user, halaman workspace, CRUD clients, serta CRUD projects yang terhubung dengan database `meisdesk_db`.

## Prasyarat

- Node.js dan npm
- MySQL Server
- phpMyAdmin atau MySQL CLI

## Setup Database

1. Pastikan MySQL Server sudah berjalan.
2. Buat database baru dengan nama `meisdesk_db`.
3. Import file SQL yang ada di root project:

   ```bash
   meisdesk_db.sql
   ```

   Jika menggunakan phpMyAdmin:

   - Buka phpMyAdmin.
   - Pilih database `meisdesk_db`.
   - Masuk ke tab Import.
   - Pilih file `meisdesk_db.sql`.
   - Klik Import.

   Jika menggunakan MySQL CLI:

   ```bash
   mysql -u root -p meisdesk_db < meisdesk_db.sql
   ```

## Setup Backend

1. Masuk ke folder backend:

   ```bash
   cd backend
   ```

2. Install dependency:

   ```bash
   npm install
   ```

3. Buat atau sesuaikan file `.env` di folder `backend`:

   ```env
   PORT=5000
   DB_HOST=localhost
   DB_USER=root
   DB_PASS=
   DB_NAME=meisdesk_db
   JWT_SECRET=change-this-secret
   ```

4. Jalankan backend:

   ```bash
   npm run dev
   ```

5. Backend berjalan di:

   ```bash
   http://localhost:5000
   ```

## Setup Frontend

1. Buka terminal baru, lalu masuk ke folder frontend:

   ```bash
   cd frontend
   ```

2. Install dependency:

   ```bash
   npm install
   ```

3. Jalankan frontend:

   ```bash
   npm run dev
   ```

4. Frontend berjalan di:

   ```bash
   http://localhost:5173
   ```

## Menjalankan Backend dan Frontend Bersamaan

Dari root project, install semua dependency:

```bash
npm run install:all
```

Lalu jalankan backend dan frontend sekaligus:

```bash
npm run dev
```

## Route Aplikasi

- `/login` untuk masuk ke akun.
- `/register` untuk membuat akun.
- `/workspace` untuk ringkasan dashboard.
- `/clients` untuk CRUD clients.
- `/projects` untuk CRUD projects.
