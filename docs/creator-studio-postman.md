# Panduan Postman FlipPlay

Import koleksi `postman/FlipPlay.postman_collection.json`, jalankan `php artisan serve`, lalu gunakan base URL `http://127.0.0.1:8000`. Koleksi menyimpan `token`, `media_id`, dan `user_id` sebagai variabel saat tes berhasil.

## Akun demo

Jalankan `php artisan migrate --seed` terlebih dahulu.

- Creator: `creator@example.com` / `password`
- Pengguna umum: daftarkan akun dari request **Register (role tetap user)**.

Jangan gunakan kredensial demo pada aplikasi produksi.

## Urutan pengujian

1. **Register (role tetap user)** — kirim nama, email, password, dan `password_confirmation`. Sekalipun body mengirim `role: creator`, respons harus tetap `user`.
2. **Login gagal** — password keliru harus menghasilkan `401`.
3. **Login user** — respons menyediakan `token.access_token`. Request **Me** dan koleksi pengguna memerlukan header `Authorization: Bearer <token>`.
4. **Creator Studio tanpa token** — **Create media tanpa token** harus ditolak `401`.
5. **Creator Studio sebagai user** — **Create media sebagai user** harus ditolak `403`.
6. **Login creator** — token creator akan menggantikan variabel token koleksi.
7. **Creator Studio CRUD** — gunakan `/api/creator/media` untuk membuat, membaca, mengubah, dan menghapus media. Semua route pada prefix ini memerlukan role creator. `GET /api/media` dan `GET /api/media/{id}` tetap tersedia secara publik untuk katalog.
8. **Upload thumbnail** — pada request create gunakan `Body > form-data`; isi `title`, `type`, `genre` sebagai Text dan `thumbnail` sebagai File (JPG, PNG, atau WEBP, maks. 2 MB). URL ada di `data.thumbnail_url`. Uji URL itu di browser setelah menjalankan `php artisan storage:link`.
9. **Validasi upload** — pada request **Upload thumbnail tidak valid**, pilih file `.txt`; pada request **Thumbnail lebih dari 2 MB**, pilih gambar yang ukurannya di atas 2 MB. Keduanya harus memberi `422`.
10. **Logout** — token yang digunakan pada **Logout** tidak bisa lagi dipakai; panggil **Me setelah logout** untuk memastikan respons `401`. Login kembali untuk memperoleh token baru.
11. **Koleksi pengguna** — route `/api/users/{user}/media` memerlukan token dan hanya menerima akses dari pemilik koleksi; pengguna lain ditolak `403`.

Untuk mengubah thumbnail dari Postman, kirim `POST /api/media/{id}` dengan form-data `_method=PATCH` serta field yang akan diubah dan file `thumbnail`. Ini memakai method spoofing Laravel agar upload multipart dapat diproses.

Jalankan request **Koleksi User** sebelum request **Delete media** di akhir koleksi, karena request koleksi membutuhkan konten yang baru dibuat.

## Ringkasan route

| Route | Akses |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Publik |
| `GET /api/media`, `GET /api/media/{id}` | Publik |
| `POST /api/auth/logout`, `GET /api/auth/me` | JWT (`auth:api`) |
| `GET/POST/DELETE /api/users/{user}/media...` | JWT, hanya pemilik koleksi |
| `GET/POST/PUT/PATCH/DELETE /api/creator/media...` | JWT dan role `creator` |

Endpoint tulis lama `POST/PUT/PATCH/DELETE /api/media...` tetap tersedia untuk kompatibilitas Modul 4 dan juga memerlukan JWT dengan role `creator`.

Selain skenario Postman, cakupan tes otomatis dijalankan dengan `php artisan test`.
