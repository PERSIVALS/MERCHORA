# MERCHORA — Custom Merchandise Website

MERCHORA menyediakan katalog, Studio Desain, Live Try-On, pemesanan, pelacakan, dan dashboard admin. PHP menghubungkan formulir pelanggan dan halaman admin ke MySQL 8.

## Menjalankan lewat Laragon

1. Aktifkan Apache dan MySQL dengan **Start All** di Laragon. Proyek ini sudah ditautkan ke `C:\laragon\www\merchora`. Jika dipindah ke komputer lain, tempatkan proyek di folder `www\merchora` milik Laragon.
2. Sekali saja, buka HeidiSQL atau phpMyAdmin, lalu impor seluruh [database/merchora.sql](database/merchora.sql). File ini membuat dan memilih database `merchora`, menyiapkan tabel beserta relasinya, dan mengisi 8 produk serta 10 status pesanan. Gunakan database kosong untuk instalasi awal.
3. Buka [halaman admin](http://localhost/merchora/admin.html) dari komputer yang menjalankan Laragon. Buat akun admin pertama dengan nama, email, dan kata sandi minimal 10 karakter. Pendaftaran ditutup setelah akun pertama dibuat.
4. Akses [toko](http://localhost/merchora/) atau [Studio Desain](http://localhost/merchora/studio.html) melalui browser. Pelanggan dapat menggunakan kode pesanan lewat **Cek Pesanan** di bagian bawah halaman.

Untuk pemakaian selanjutnya, cukup nyalakan Laragon. Gunakan PHP 8.1+ dengan ekstensi `pdo_mysql`, `fileinfo`, `mbstring`, dan `ctype`, serta MySQL 8. Beberapa foto katalog berasal dari Unsplash dan memerlukan internet.

## Mengelola pesanan

- **Dashboard** menampilkan jumlah pesanan, pembayaran masuk, pesanan terbaru, grafik 7 atau 30 hari, dan produk yang paling banyak dipesan.
- **Pesanan** menyediakan pencarian kode, nama, dan nomor WhatsApp, filter status, produk dan rentang tanggal, pengurutan, serta ekspor CSV untuk seluruh hasil filter. Gunakan tombol muat ulang untuk mengambil data terbaru.
- Pilih **Tambah pesanan** untuk mencatat penjualan manual. Klik kode pesanan untuk melihat kontak, riwayat status, catatan, pratinjau Studio, dan berkas desain. Batas unggahan 5 MB per berkas.
- Di **Edit pesanan**, isi nilai total dan jumlah yang sudah diterima dalam rupiah. Admin mencatat pembayaran secara manual. Kolom catatan internal hanya terlihat oleh admin. Perubahan status terlihat saat pelanggan mengecek kembali kode pesanan.
- Pilih **Dibatalkan** untuk menyimpan riwayat pembatalan. Tombol **Hapus** meminta konfirmasi, lalu menghapus pesanan, lampiran, dan riwayatnya secara permanen. Ringkasan pembayaran dan produk terlaris mengecualikan pesanan batal.
- **Pelanggan** mengelompokkan pesanan berdasarkan nomor WhatsApp. Nomor Indonesia berawalan `0` disimpan dengan awalan `62`. Waktu mengikuti WIB.

## Koneksi dan relasi MySQL

Koneksi lokal di [server/db.php](server/db.php) memakai `127.0.0.1`, port `3306`, database `merchora`, pengguna `root`, dan kata sandi kosong. Jika konfigurasi Laragon berbeda, sesuaikan koneksi di file tersebut atau gunakan variabel lingkungan `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASSWORD`.

| Tabel | Relasi |
| --- | --- |
| `orders` | Mengacu ke `customers`, `products`, dan `order_statuses` |
| `order_files` | Mengacu ke `orders` untuk file desain dan pratinjau |
| `order_history` | Mengacu ke `orders`, `order_statuses`, dan `admins`. Pesanan dari pelanggan memiliki `admin_id` kosong. |
| `login_limits` | Menyimpan batas percobaan masuk per alamat IP secara terpisah |

View `order_details` menggabungkan pesanan, nomor pelanggan, nama produk, dan status. Untuk cadangan lengkap termasuk berkas desain, ekspor database MySQL. Data demo terdahulu tidak diimpor otomatis.

## Berkas utama

| Berkas | Fungsi |
| --- | --- |
| `index.html`, `studio.html`, `js/app.js` | Formulir pelanggan, lampiran, dan pelacakan |
| `admin.html`, `css/admin.css`, `js/admin.js` | Dashboard dan pengelolaan pesanan |
| `api.php`, `server/*.php` | API, akses admin, MySQL, dan laporan |
| `database/merchora.sql` | Database, tabel, relasi, produk, status, dan view MySQL |

## Studio Desain

Buka `studio.html`, pilih produk, lalu unggah gambar lewat tab **Artwork** atau seret berkas ke pratinjau. Tambahkan tulisan lewat tab **Teks**. Gunakan **Perbesar area cetak** untuk mengatur posisi dengan mouse atau sentuhan. Unduhan PNG dan lampiran pesanan menampilkan sisi aktif secara utuh tanpa garis bantu.

Studio memakai `assets/tote_bag_blank.png`, `assets/mug_blank.png`, `assets/tumbler_blank.png`, dan `assets/try-on/hoodie-royal-blue.webp` untuk hoodie depan. Tampilan belakang di `assets/hoodie_back.webp` merupakan simulasi yang dibuat dengan ImageGen bawaan berdasarkan hoodie depan.

<details>
<summary>Prompt untuk tampilan belakang hoodie</summary>

Show the back of this same plain royal blue hoodie, hood resting flat between the shoulders, clean uninterrupted fabric below. Match the front photo’s cut, scale, natural folds and studio lighting. Straight rear view, entire garment centered on transparent background, no person, hanger, text, logos, pocket or drawstrings.

</details>

Saat halaman dibuka lewat HTTP, Studio memuat gambar langsung dari `assets`. Saat dibuka dari File Explorer, Studio memakai `js/studio-file-assets.js` agar browser bisa mengekspor gambar dari kanvas. Setelah mengganti aset, jalankan `python build-studio-offline.py` dari folder proyek. Jika posisi atau proporsi produk berubah, sesuaikan `mockups` di `js/studio.js` dengan koordinat kanvas 900 × 760.

## Live Try-On

Buka `index.html` atau `studio.html` di Microsoft Edge atau Google Chrome, lalu pilih **Live Try-On**. Klik **Aktifkan kamera** dan izinkan akses jika browser memintanya. Kamera berhenti saat tab disembunyikan atau halaman ditinggalkan.

Untuk pembukaan langsung dari File Explorer, simpan folder proyek lengkap agar katalog, model, dan mesin 3D bisa dimuat dari disk. Live Try-On dapat dipakai tanpa internet dalam mode ini. Jika aset, model, atau skrip pelacakan diperbarui, jalankan `python build-try-on-offline.py` dari folder proyek untuk memperbarui paket lokal.

Saat dihosting, gunakan HTTPS. Server lokal pada port 4183 tetap tersedia untuk pengembangan melalui `Mulai Try-On.cmd`.

Video kamera tampil langsung di browser pada 1280 x 720. Three.js 0.180.0 dan WebGL 2 menggambar pakaian pada kanvas transparan di atas video. Kedua lapisan memakai pencerminan dan ukuran yang sama. Kecepatan pratinjau kamera mengikuti perangkat. Pembaruan pose dan segmentasi bisa lebih lambat.

MediaPipe Tasks Vision 0.10.32 memproses salinan 448 x 252 secara lokal. Pose Landmarker Lite dan Selfie Multiclass memakai dua Web Worker terpisah dengan maksimal satu pekerjaan aktif per model. Saat pekerja sibuk, frame antara dilewati agar tidak terjadi antrean. Jika browser tidak mendukung Worker untuk MediaPipe, halaman memakai pelacakan pose saja pada thread utama.

Mesh mengikuti bahu, pinggul, siku, dan pergelangan. Segmentasi membantu mengukur tinggi bahu dan lebar pakaian. Shader menampilkan kembali wajah serta tangan di depan pakaian virtual. Pilih atasan tipis yang pas badan dan gunakan pencahayaan dari depan. Pakaian asli yang longgar atau berlengan panjang tetap bisa terlihat di luar potongan virtual. Saat tubuh membelakangi kamera atau berputar terlalu jauh, hadapkan kembali dada ke kamera.

Deploy `assets/try-on/` bersama halaman, CSS, dan JavaScript. Pastikan hosting menyajikan `.mjs` sebagai JavaScript dan `.wasm` sebagai `application/wasm`. Saat dihosting, model, runtime, katalog pakaian, dan tekstur dimuat dari origin situs. Aset merupakan mockup tampak depan. Hasil overlay dipengaruhi pose, pencahayaan, dan bentuk pakaian yang dikenakan pengguna.

[Three.js](https://threejs.org/) | [MediaPipe](https://github.com/google-ai-edge/mediapipe) | [Model pose](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) | [Model segmentasi](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite)
