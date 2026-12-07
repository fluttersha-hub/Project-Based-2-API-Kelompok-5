# SIBUK-FATEK API Kelompok 5

Repository ini merupakan hasil pengembangan Project Based 2 pada Mata Kuliah Rekayasa API yang mengembangkan layanan REST API dan GraphQL untuk mengelola data buku dan transaksi peminjaman pada Ruang Baca Fakultas Teknik Universitas Tadulako (SIBUK-FATEK).

API ini mendukung API Versioning (`/v1` dan `/v2`), autentikasi menggunakan API Key dan Bearer Token, serta pembagian hak akses berdasarkan role pengguna, yaitu admin dan mahasiswa.

Sistem juga terintegrasi dengan Open Library API untuk memperoleh informasi tambahan mengenai buku dan Nager.Date API untuk memeriksa informasi hari libur nasional pada tanggal pengembalian buku.

---

## 1. Daftar Anggota Kelompok

| No. | Nama | NIM |
|---|---|---|
| 1 | Amisha | F5512510003 |
| 2 | Rizka Dwi Zaliyanti | F5512510005 |
| 3 | Cindy Novita Auliyah | F5512510021 |
| 4 | Kasih Nurlianita | F5512510032 |

## 2. Struktur Folder Proyek

Berikut susunan folder dan file dalam repository SIBUK-FATEK API:

```text
Project-Based-2-API-Kelompok-5/
│
├── data/
│   ├── buku.json
│   ├── peminjaman.json
│   └── users.json
│
├── graphql/
│   └── schema.js
│
├── postman/
│   └── collection.json
│
├── utils/
│   ├── env.js
│   └── security.js
│
├── .gitignore
├── client.js
├── openapi.yaml
├── package-lock.json
├── package.json
├── README.md
└── serverBuku.js
```

## 3. Cara Menjalankan Project

### Syarat Awal

Pastikan perangkat sudah memiliki:

- Node.js
- npm (Node Package Manager)
- Visual Studio Code
- Postman

### Langkah Instalasi dan Menjalankan Server

1. Clone repository ini:

   ```bash
   git clone https://github.com/fluttersha-hub/Project-Based-2-API-Kelompok-5.git
   cd Project-Based-2-API-Kelompok-5
   ```

2. Instal dependency yang dibutuhkan:

   ```bash
   npm install
   ```

3. Siapkan file `.env` pada folder utama proyek. Panduan pengisiannya dijelaskan pada bagian berikutnya.

4. Jalankan server:

   ```bash
   node serverBuku.js
   ```

5. Untuk menjalankan client, buka terminal baru kemudian ketik:

   ```bash
   node client.js
   ```

## 4. File yang Harus Disiapkan

Sebelum menjalankan proyek, pastikan file konfigurasi `.env` sudah tersedia pada folder utama.

File `.env` digunakan untuk menyimpan konfigurasi yang dibutuhkan oleh server, seperti port, API Key, dan secret untuk autentikasi token.

Contoh format pengisian:

```env
PORT=3000
API_KEY=isi_api_key
TOKEN_SECRET=isi_secret_token
```

Keterangan:

- `PORT` merupakan port yang digunakan untuk menjalankan server.
- `API_KEY` digunakan untuk autentikasi setiap request ke API.
- `TOKEN_SECRET` digunakan untuk proses pembuatan dan verifikasi token.

Nama variabel dan nilainya harus disesuaikan dengan konfigurasi yang digunakan dalam proyek.

File `.env` tidak disertakan dalam repository publik karena berisi informasi rahasia. Oleh karena itu, file tersebut harus dibuat secara manual pada komputer masing-masing sebelum menjalankan server.

## 5. Cara Menjalankan serverBuku.js dan client.js

### A. Menjalankan Server

Buka terminal pada folder utama proyek, kemudian jalankan perintah:

```bash
node serverBuku.js
```

Server berjalan menggunakan port 3000 dengan alamat lokal:

```text
http://localhost:3000
```

Server harus tetap aktif selama proses pengujian API berlangsung.

### B. Menjalankan Client

Setelah server berjalan, buka terminal baru pada folder proyek, kemudian jalankan:

```bash
node client.js
```

File `client.js` digunakan untuk mengirim request ke server dan menampilkan respons yang diberikan oleh API.

## 6. Daftar Akun Uji Coba

Berikut akun yang digunakan untuk pengujian sistem berdasarkan data pengguna pada proyek:

| No. | Username | Nama Pengguna | Role |
|---|---|---|---|
| 1 | `admin_ruangbaca` | Staf Ruang Baca Fatek Untad | Admin |
| 2 | `f5512510003` | Ami | Mahasiswa |
| 3 | `f5512510005` | Rizka | Mahasiswa |
| 4 | `f5512510021` | Cindy | Mahasiswa |
| 5 | `f5512510032` | Kasih | Mahasiswa |

Catatan:

- Password menggunakan password yang telah ditentukan saat pembuatan akun.
- Password disimpan dalam bentuk hash pada file `data/users.json`.
- Password asli tidak dicantumkan dalam README.
- Login dilakukan melalui endpoint `POST /v2/login`.
- Setiap pengguna memiliki hak akses sesuai dengan role masing-masing.

## 7. Dokumentasi API

Dokumentasi API dibuat menggunakan OpenAPI 3.0.3 dan disimpan dalam file `openapi.yaml`.

Pengujian endpoint dilakukan menggunakan Postman dengan beberapa skenario, baik pengujian berhasil maupun pengujian akses yang ditolak.

Koleksi pengujian Postman disimpan dalam folder:

```text
postman/collection.json
```