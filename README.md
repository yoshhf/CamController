# Hikvision PTZ Controller (LAN)

Kontrol PTZ lokal untuk kamera **Hikvision DS-2DE4225IW-DE** di jaringan LAN.
Browser (HP/laptop) hanya bicara ke aplikasi Next.js ini; aplikasi yang bicara
ke kamera memakai ISAPI + HTTP Digest. **Kredensial kamera tidak pernah dikirim
ke browser.**

## Fitur

- Pratinjau **live MJPEG** lewat proxy server, pilihan kualitas **Hemat**
  (352×288), **Sedang** (1280×720, default), dan **Tajam** (snapshot
  1920×1080, ±1 fps). Jika stream gagal, pratinjau otomatis beralih ke
  snapshot.
- **Foto Full HD** (1920×1080) sekali klik dan langsung terunduh sebagai
  `ptz-YYYYMMDD-HHmmss.jpg`, plus galeri sesi. Shortcut: `F2`.
- **Tata letak panel dapat diatur**: geser grip untuk mengurutkan, tarik tepi
  bawah untuk tinggi, tarik sudut untuk lebar (desktop). Tersimpan otomatis per
  perangkat, dengan preset Ringkas/Standar/Fokus video, kunci, dan reset.
- Papan PTZ 8 arah (tekan-tahan) dengan **STOP** dan auto-stop pengaman.
- Zoom +/−, kecepatan pan/tilt dan zoom.
- Posisi absolut (pan/tilt/zoom) dan tombol **Home** (preset 1).
- Daftar preset nyata dari kamera, panggil/simpan/hapus (dengan konfirmasi),
  plus pencarian.
- Login aplikasi sendiri (cookie bertanda tangan), rate limit, cek same-origin.

## Struktur singkat

```
src/app/page.tsx            shell: sesi, login, tata letak panel
src/app/api/...             endpoint app -> kamera (termasuk proxy MJPEG)
src/components/             panel pratinjau/PTZ/preset, layout, UI dasar
src/lib/camera/             Digest client + operasi ISAPI (server-side)
src/lib/client/             tipe, fetch API, model tata letak, hooks
docs/                       hasil reverse engineering + arsitektur + hasil tes
```

## Setup

1. **Node.js 20+** (diuji pada Node 26).
2. Salin template env dan isi nilainya:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   | Variabel | Isi |
   | --- | --- |
   | `CAMERA_BASE_URL` | `http://192.168.8.250` |
   | `CAMERA_USERNAME` | `admin` |
   | `CAMERA_PASSWORD` | password kamera (isi manual, jangan di-commit) |
   | `CAMERA_CHANNEL` | `1` |
   | `APP_PASSWORD` | password untuk masuk ke aplikasi ini |
   | `APP_AUTH_SECRET` | acak 32 byte hex |
   | `CAMERA_ENABLE_FOCUS` | `false` (fokus tidak didukung akun/firmware ini) |

   Buat secret:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Install dan jalankan:

   ```powershell
   npm install
   npm run build
   npm run start        # sudah bind ke 0.0.0.0:3000
   ```

   Mode pengembangan: `npm run dev`.

4. Buka di PC: <http://localhost:3000>.
   Buka di HP: **<http://192.168.8.10:3000>** (IP LAN PC ini).

`.env.local` sudah ada di `.gitignore`. Jangan pernah menaruh password kamera
di file lain, di kode, atau di dokumentasi.

## Akses dari HP

1. HP harus di Wi-Fi/LAN yang sama dengan PC dan kamera.
2. Buka `http://192.168.8.10:3000`, masuk dengan `APP_PASSWORD`.
3. Izinkan port 3000 di Windows Firewall **hanya untuk jaringan privat**:

   ```powershell
   New-NetFirewallRule -DisplayName "PTZ Controller 3000" -Direction Inbound `
     -Protocol TCP -LocalPort 3000 -Profile Private -Action Allow
   ```

4. Tidak perlu port forwarding, tunnel, atau akses langsung ke kamera.

Catatan keamanan: aplikasi ini **HTTP polos** di LAN tepercaya. Siapa pun yang
bisa membuka port 3000 dan tahu `APP_PASSWORD` dapat menggerakkan kamera. Jangan
buka port ini ke internet. Untuk HTTPS lokal, tambahkan reverse proxy TLS di PC
yang sama dan akses lewat `https://`.

## Pemakaian

- **Pratinjau**: pilih **Hemat / Sedang / Tajam**. Default “Sedang”
  (1280×720) agar ringan di HP. **Hemat** dan **Sedang** adalah live MJPEG;
  **Tajam** menampilkan snapshot 1920×1080 (±1 fps) karena kamera ini membatasi
  `httpPreview` kanal 101 ke 352×288. Tombol **Layar penuh** memperbesar
  pratinjau. Jika muncul label SNAPSHOT pada Hemat/Sedang, tekan
  **Coba live lagi**.
- **Foto Full HD**: tombol **Ambil foto Full HD** (atau `F2`) mengambil frame
  1920×1080 dari stream 101 dan langsung mengunduhnya. Thumbnail tersimpan di
  galeri sesi dan bisa diunduh ulang.
- **Tata letak dua bagian**:
  - **Bagian atas**: Tampilan kamera full seperti YouTube — tanpa navbar, tanpa
    teks, menyangga dari atas layar. Lebar penuh kiri-kanan, ukuran fixed 16:9.
  - **Bagian bawah**: Dibagi menjadi 2 tab: (1) Kontrol PTZ dan (2) Preset.
    Navigation tombol di bagian paling bawah (tanpa celah/gap) untuk berganti
    tab. Setiap tab memiliki logo setting di kanan atas tanpa outline.
- **Preset view**:
  - **Default**: daftar preset dengan nama, aksi (simpan/hapus) tersembunyi.
  - **Stream Deck**: kotak kotak dengan judul di tengah dan tombol aksi di
    sekelilingnya seperti stream deck.
- **Navigasi tab bawah**: 2 tombol di bagian bawah paling bawah (tanpa celah)
  untuk berganti antara Kontrol PTZ dan Preset. Setiap tombol berlogo setting
  (⚙️) tanpa outline di kanan atas.
- **Layar penuh**: memperbesar pratinjau ke ukuran penuh layar.
- **Atur ulang**: kembali ke layout default.
- **Foto Full HD**: tombol **Ambil foto Full HD** (atau `F2`) mengambil frame
  1920×1080 dari stream 101 dan langsung mengunduhnya. Thumbnail tersimpan di
  galeri sesi dan bisa diunduh ulang.
- **Gerak**: tahan tombol arah. Lepas = berhenti. Tombol tengah **STOP** selalu
  tersedia. Gerakan juga berhenti otomatis saat tab kehilangan fokus/tersembunyi
  atau setelah batas waktu pengaman.
- **Zoom**: tombol Zoom +/− (bergerak ~0,9 detik lalu berhenti).
- **Posisi absolut**: isi pan (0–3600), tilt (0–900), zoom (10–250) lalu
  “Pergi ke posisi”.
- **Preset**: klik “Pergi” untuk memanggil. “Simpan preset” menyimpan posisi
  kamera **saat ini** ke ID yang dipilih (nama maksimal 20 karakter).
- **Home**: kembali ke preset 1.

## Troubleshooting

| Gejala | Penyebab / solusi |
| --- | --- |
| “Terputus” di header | PC tidak bisa menjangkau kamera. Cek `ping 192.168.8.250`, kabel/Wi-Fi, dan IP kamera. |
| 502 “Camera rejected the stored credentials” | `CAMERA_PASSWORD` salah, atau akun dikunci. Perbaiki `.env.local` lalu restart. |
| 504 pada saat memanggil kamera | Jaringan lambat. Naikkan `CAMERA_TIMEOUT_MS`. |
| 401 terus setelah login | Cookie sesi kedaluwarsa (12 jam) atau `APP_AUTH_SECRET` berubah saat app berjalan. Login ulang. |
| 403 pada POST | Permintaan bukan dari origin aplikasi (proteksi CSRF), atau `APP_PASSWORD` salah. |
| 429 | Rate limit. Tunggu beberapa detik. |
| Snapshot hitam/kosong | Stream 101 belum siap atau exposure; tekan “Coba live lagi”. |
| Pratinjau berubah ke SNAPSHOT | Kamera hanya melayani satu stream pratinjau; tunggu sebentar lalu “Coba live lagi”. |
| Foto tidak terunduh | Izinkan unduhan otomatis untuk situs ini di browser, atau klik thumbnail di galeri sesi. |
| Fokus tidak muncul | Normal: kamera menjawab 403 untuk akun ini. `CAMERA_ENABLE_FOCUS=false`. |
| HP tidak bisa membuka | Pastikan HP di LAN sama + rule firewall profil Private. |

## Keamanan (ringkas)

- Semua mutasi wajib: cookie sesi + `Origin` sama + rate limit.
- Input browser divalidasi zod dengan batas sesuai kemampuan kamera.
- Tidak ada proxy HTTP umum; browser tidak bisa memilih URL tujuan.
- Error disanitasi; nilai env tidak pernah dicatat/dikirim ke browser.
- `.env.local` tidak masuk Git.

## Dokumentasi

`docs/01`…`docs/11`: ringkasan perangkat, autentikasi, analisis UI/DOM/JS/network,
referensi API, matriks fitur, hasil tes, arsitektur, dan rencana lanjutan.
