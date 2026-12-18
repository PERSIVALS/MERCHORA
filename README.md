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

## Live Try-On

Buka `index.html` atau `studio.html` di Microsoft Edge atau Google Chrome, lalu pilih **Live Try-On**. Klik **Aktifkan kamera** dan izinkan akses jika browser memintanya. Kamera berhenti saat tab disembunyikan atau halaman ditinggalkan.

Untuk pembukaan langsung dari File Explorer, simpan folder proyek lengkap agar katalog, model, dan mesin 3D bisa dimuat dari disk. Live Try-On dapat dipakai tanpa internet dalam mode ini. Jika aset, model, atau skrip pelacakan diperbarui, jalankan `python build-try-on-offline.py` dari folder proyek untuk memperbarui paket lokal.

Saat dihosting, gunakan HTTPS. Server lokal pada port 4183 tetap tersedia untuk pengembangan melalui `Mulai Try-On.cmd`.

Video kamera tampil langsung di browser pada 1280 x 720. Three.js 0.180.0 dan WebGL 2 menggambar pakaian pada kanvas transparan di atas video. Kedua lapisan memakai pencerminan dan ukuran yang sama. Kecepatan pratinjau kamera mengikuti perangkat. Pembaruan pose dan segmentasi bisa lebih lambat.

MediaPipe Tasks Vision 0.10.32 memproses salinan 448 x 252 secara lokal. Pose Landmarker Lite dan Selfie Multiclass memakai dua Web Worker terpisah dengan maksimal satu pekerjaan aktif per model. Saat pekerja sibuk, frame antara dilewati agar tidak terjadi antrean. Jika browser tidak mendukung Worker untuk MediaPipe, halaman memakai pelacakan pose saja pada thread utama.

Mesh mengikuti bahu, pinggul, siku, dan pergelangan. Segmentasi membantu mengukur tinggi bahu dan lebar pakaian. Shader menampilkan kembali wajah serta tangan di depan pakaian virtual. Pilih atasan tipis yang pas badan dan gunakan pencahayaan dari depan. Pakaian asli yang longgar atau berlengan panjang tetap bisa terlihat di luar potongan virtual. Saat tubuh membelakangi kamera atau berputar terlalu jauh, hadapkan kembali dada ke kamera.

Deploy `assets/try-on/` bersama halaman, CSS, dan JavaScript. Pastikan hosting menyajikan `.mjs` sebagai JavaScript dan `.wasm` sebagai `application/wasm`. Saat dihosting, model, runtime, katalog pakaian, dan tekstur dimuat dari origin situs. Aset merupakan mockup tampak depan. Hasil overlay dipengaruhi pose, pencahayaan, dan bentuk pakaian yang dikenakan pengguna.

[Three.js](https://threejs.org/) | [MediaPipe](https://github.com/google-ai-edge/mediapipe) | [Model pose](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) | [Model segmentasi](https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite)
