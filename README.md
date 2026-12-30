# OUR WEDDING

Website pribadi untuk merencanakan pernikahan pada **3 Desember 2028**. Frontend: React + Vite. Database dan autentikasi: Firebase Authentication + Cloud Firestore. Hosting: GitHub Pages.

## Fitur MVP
- Login email/password (satu akun dipakai bersama di dua perangkat).
- Dashboard hitung mundur, ringkasan setoran, pengeluaran, saldo, dan progress target.
- Catat setoran fleksibel dan pengeluaran beserta kategori.
- Target dana pernikahan.
- Checklist persiapan.
- Catatan pasangan.
- Sinkronisasi langsung melalui Firestore.

## 1. Buat proyek Firebase
1. Buka https://console.firebase.google.com/ dan buat proyek `our-wedding`.
2. Tambahkan aplikasi Web bernama `our-wedding-web`. Konfigurasi Web SDK dari screenshot sudah dimasukkan ke `.env.example`.
3. Pada Authentication → Sign-in method, aktifkan **Email/Password**.
4. Pada Authentication → Users, buat satu akun email/password pemilik. Gunakan akun yang sama pada kedua perangkat. Jangan aktifkan pendaftaran publik. Simpan password secara pribadi; jangan kirim ke ChatGPT. Salin UID akun untuk mengunci Firestore Rules.
5. Pada Firestore Database, buat database dalam mode production.
6. Buka detail pengguna Authentication dan salin UID pemilik.
7. UID pemilik sudah diisikan ke `firestore.rules`. Salin isi file tersebut ke Firebase Console → Firestore Database → Rules, lalu klik Publish. Pastikan akun pemilik berhasil login sebelum menguji akses data.

**Penting:** jangan publish rules sebelum mengganti `OWNER_UID`. Jangan gunakan rules `allow read, write: if true`.

## 2. Jalankan lokal
```bash
npm install
cp .env.example .env.local
```
Salin `.env.example` menjadi `.env.local` (konfigurasi Web SDK sudah terisi), lalu:
```bash
npm run dev
```

## 3. Deploy ke GitHub Pages
1. Buat repository GitHub bernama `our-wedding`, lalu push seluruh isi folder ini ke branch `main`.
2. Repository → Settings → Pages → Build and deployment → pilih **GitHub Actions**.
3. Repository → Settings → Secrets and variables → Actions → New repository secret. Tambahkan keenam nilai `VITE_FIREBASE_*` sesuai `.env.local`.
4. Push ke `main` untuk memicu workflow. URL Pages biasanya `https://USERNAME.github.io/our-wedding/`.
5. Firebase Console → Authentication → Settings → Authorized domains: tambahkan `USERNAME.github.io`.

## Catatan keamanan dan data
- Firebase Web API key bukan password admin; keamanan data ditegakkan oleh Firestore Security Rules.
- Rules awal membatasi seluruh dokumen ke satu UID pemilik. Satu akun yang sama dapat digunakan di dua perangkat.
- Jangan pernah memasukkan service-account private key atau Firebase Admin credentials ke frontend atau repository.
- Setoran dan pengeluaran disimpan sebagai dokumen transaksi. Saldo dihitung dari total setoran dikurangi total pengeluaran.
- Versi awal belum menyediakan edit/hapus transaksi karena riwayat keuangan sebaiknya tidak diubah tanpa audit. Fitur audit dan pembatalan transaksi dapat ditambahkan berikutnya.

## Koleksi Firestore
- `transactions`: `kind` (`deposit` / `expense`), `amount` (integer IDR), `description`, `contributor`, `category`, `createdAt`.
- `tasks`: `title`, `done`, `createdAt`, `updatedAt`.
- `notes`: `title`, `body`, `createdAt`.
- `budgets/wedding-target`: `amount`, `label`.
- `activity_logs`: riwayat aktivitas transaksi.
