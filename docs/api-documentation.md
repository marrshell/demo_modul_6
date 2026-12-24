# Dokumentasi Endpoint API FlipPlay

Base URL lokal default: `http://127.0.0.1:8000/api`

Semua endpoint terproteksi mewajibkan header:
```http
Accept: application/json
Authorization: Bearer <access_token>
```

## Daftar Endpoint

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Tidak | Publik | Mendaftarkan pengguna baru. Role selalu ditetapkan menjadi `user`. Mengembalikan data user dan token JWT. |
| `POST` | `/api/auth/login` | Tidak | Publik | Mengautentikasi pengguna dengan `email` dan `password`, lalu mengembalikan token JWT (`token.access_token`). |
| `POST` | `/api/auth/logout` | Ya (JWT) | `user`, `creator` | Mencabut (revoke) token JWT yang sedang digunakan sehingga tidak dapat dipakai lagi. |
| `GET` | `/api/auth/me` | Ya (JWT) | `user`, `creator` | Mengambil profil pengguna yang sedang terautentikasi dari token JWT. |
| `GET` | `/api/user` | Ya (JWT) | `user`, `creator` | Mengembalikan object model user yang sedang login. |
| `GET` | `/api/media` | Tidak | Publik | Menampilkan daftar seluruh konten media FlipPlay (mendukung query `?title=...`). |
| `GET` | `/api/media/{media}` | Tidak | Publik | Menampilkan detail satu konten media beserta URL publik thumbnail (`thumbnail_url`). |
| `GET` | `/api/users/{user}/media` | Ya (JWT) | Pemilik koleksi (`user` / `creator`) | Mengambil daftar media dalam koleksi pribadi milik `{user}`. Ditolak `403` jika bukan pemiliknya. |
| `POST` | `/api/users/{user}/media/{media}` | Ya (JWT) | Pemilik koleksi (`user` / `creator`) | Menambahkan `{media}` ke koleksi pribadi `{user}`. |
| `DELETE` | `/api/users/{user}/media/{media}` | Ya (JWT) | Pemilik koleksi (`user` / `creator`) | Menghapus `{media}` dari koleksi pribadi `{user}`. |
| `GET` | `/api/creator/media` | Ya (JWT) | `creator` | Menampilkan daftar konten media di Creator Studio. |
| `POST` | `/api/creator/media` | Ya (JWT) | `creator` | Membuat konten media baru dan mengunggah file `thumbnail` (`multipart/form-data`, JPG/PNG/WEBP maks. 2 MB). |
| `GET` | `/api/creator/media/{media}` | Ya (JWT) | `creator` | Menampilkan detail konten media dari route Creator Studio. |
| `PUT` / `PATCH` | `/api/creator/media/{media}` | Ya (JWT) | `creator` | Memperbarui data konten media dan/atau mengganti thumbnail (gunakan `POST` dengan `_method=PATCH` untuk upload `FormData`). |
| `DELETE` | `/api/creator/media/{media}` | Ya (JWT) | `creator` | Menghapus konten media beserta file thumbnail-nya dari storage. |
| `POST` | `/api/media` | Ya (JWT) | `creator` | Alias kompatibilitas untuk membuat konten media baru. |
| `PUT` / `PATCH` | `/api/media/{media}` | Ya (JWT) | `creator` | Alias kompatibilitas untuk memperbarui konten media. |
| `DELETE` | `/api/media/{media}` | Ya (JWT) | `creator` | Alias kompatibilitas untuk menghapus konten media. |

## Format Respons Error Umum

- **`401 Unauthorized`**: Token tidak dikirim, tidak valid, kedaluwarsa, atau sudah di-logout.
- **`403 Forbidden`**: Pengguna terautentikasi tetapi tidak memiliki role `creator` atau bukan pemilik koleksi.
- **`422 Unprocessable Entity`**: Error validasi input (misalnya judul duplikat, password kurang dari 8 karakter, atau file thumbnail bukan JPG/PNG/WEBP / melebihi 2 MB).
