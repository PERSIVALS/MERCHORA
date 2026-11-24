# MERCHORA — Custom Merchandise Website

Prototype website pemesanan custom merchandise dengan fitur Studio Desain.

## Struktur folder

```text
MERCHORA_Project/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
├── assets/
│   ├── merchora-logo-concept.png
│   └── README.txt
└── README.md
```

## Cara menjalankan

1. Ekstrak folder `MERCHORA_Project`.
2. Buka `index.html` menggunakan Chrome, Edge, atau Firefox.
3. Untuk pengembangan, folder ini juga dapat dibuka menggunakan VS Code dan ekstensi Live Server.
4. Pastikan koneksi internet aktif agar foto produk dari Unsplash dapat dimuat.

Tidak memerlukan instalasi Node.js, framework, atau dependency tambahan.

## Fitur prototype

- Halaman utama dan katalog merchandise.
- Filter kategori produk.
- Studio Desain dengan pilihan kaos, hoodie, tote bag, mug, dan tumbler.
- Pengaturan warna produk dan warna tulisan.
- Upload artwork PNG/JPG/WEBP (maksimal 5 MB).
- Pengaturan teks, font, ukuran, dan posisi desain.
- Live mockup preview menggunakan HTML Canvas.
- Unduh preview desain dalam format PNG.
- Lampirkan preview desain ke formulir pemesanan.
- Tracking dan panel admin demo.
- Penyimpanan data pesanan demo menggunakan `localStorage` browser.

## Catatan teknis

- Ini adalah prototype frontend, bukan sistem produksi.
- Data pesanan tersimpan di browser/perangkat yang digunakan dan belum tersinkron ke server atau database.
- Foto produk menggunakan URL Unsplash eksternal.
- Preview mockup merupakan simulasi visual, bukan file produksi cetak dengan spesifikasi warna atau ukuran final.
- Logo konsep pada folder `assets` disediakan sebagai aset opsional dan belum otomatis digunakan pada header.
