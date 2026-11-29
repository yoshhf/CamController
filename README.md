# Hikvision PTZ Controller (LAN)

Kontrol PTZ lokal untuk kamera **Hikvision DS-2DE4225IW-DE** di jaringan LAN.
Browser (HP/laptop) hanya bicara ke aplikasi Next.js ini; aplikasi yang bicara
ke kamera memakai ISAPI + HTTP Digest. **Kredensial kamera tidak pernah dikirim
ke browser.**

## Fitur

- Papan PTZ 8 arah (tekan-tahan) dengan **STOP** dan auto-stop pengaman.
- Zoom +/−, kecepatan pan/tilt dan zoom.
- Posisi absolut (pan/tilt/zoom) dan tombol **Home** (preset 1).
- Daftar preset nyata dari kamera dengan 2 mode: **keypad** (satu klik langsung
  jalan) dan **edit** (simpan/hapus).
- Pratinjau live go2rtc yang memenuhi panel (fallback snapshot bila go2rtc
  tidak dikonfigurasi).
- Login aplikasi sendiri (cookie bertanda tangan), rate limit, cek same-origin.

## Struktur singkat

```
src/app/page.tsx            UI (login + kontrol + preset)
src/app/api/...             endpoint app -> kamera
src/lib/camera/             Digest client + operasi ISAPI (server-side)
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
   | `GO2RTC_BASE_URL` | `http://192.168.8.10:1984` — kosongkan untuk snapshot saja |
   | `GO2RTC_STREAM_SRC` | `kamera` (nama stream di `go2rtc.yaml`) |
   | `GO2RTC_STREAM_MODE` | `webrtc,mse` (mode player yang diizinkan, fallback otomatis) |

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

- **Gerak**: tahan tombol arah. Lepas = berhenti. Tombol tengah **STOP** selalu
  tersedia. Gerakan juga berhenti otomatis saat tab kehilangan fokus/tersembunyi
  atau setelah batas waktu pengaman.
- **Zoom**: tombol Zoom +/− (bergerak ~0,9 detik lalu berhenti).
- **Posisi absolut**: isi pan (0–3600), tilt (0–900), zoom (10–250) lalu
  “Pergi ke posisi”.
- **Preset**: tab Preset punya dua mode. **Jalankan** = keypad/streamdeck, klik
  satu kartu langsung memanggil preset (tanpa tombol “Pergi”). **Edit** = pilih
  kartu untuk mengisi form, simpan posisi kamera saat ini, atau hapus preset.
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
| Snapshot hitam/kosong | Stream 101 belum siap atau exposure; klik “Ambil ulang”. |
| Preview Live kosong / “error” | go2rtc tidak jalan atau `GO2RTC_BASE_URL` salah. Cek `http://192.168.8.10:1984/` di browser, lalu klik “Sambung ulang”. |
| Live jalan di PC, tidak di HP | HP harus bisa menjangkau host go2rtc (port 1984) di LAN. `GO2RTC_BASE_URL` harus IP LAN, bukan `localhost`. |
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
