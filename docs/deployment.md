# Panduan Deployment (Vercel)

Helios Orrery adalah aplikasi web statis murni berbasis **Vite** (*single-page application*). Tidak memerlukan backend, database, maupun *environment variable* rahasia untuk dijalankan di produksi.

---

## Pengaturan Build Vercel

| Pengaturan | Nilai |
| --- | --- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `20.x` atau lebih baru |
| **Environment Variables** | *Tidak diperlukan* |

---

## Langkah Deploy

### Opsi A — Melalui Dashboard GitHub → Vercel (Disarankan)

1. Push repositori ke GitHub (`https://github.com/AikoAii/helios-orrery.git`).
2. Masuk ke Vercel Dashboard → **Add New…** → **Project**.
3. Pilih repositori `helios-orrery`. Vercel akan otomatis membaca `vercel.json` dan mengatur preset **Vite** (`npm run build` → `dist`).
4. Klik **Deploy**. Setiap *push* ke branch utama akan membangun ulang situs secara otomatis.

### Opsi B — Melalui Vercel CLI (Opsional)

```bash
npm install -g vercel
vercel            # deployment preview
vercel --prod     # deployment produksi
```

---

## Penjelasan `vercel.json`

| Aturan | Tujuan |
| --- | --- |
| `rewrites`: `"/((?!assets/).*)"` → `"/index.html"` | Mendukung *deep-link* dan navigasi SPA tanpa menangkap file statis di dalam `/assets/`. |
| `Cache-Control` `/assets/(.*)` → `public, max-age=31536000, immutable` | Bundle JS/CSS ber-*hash* disimpan cache selama 1 tahun penuh secara aman. |
| `Cache-Control` `/index.html` → `public, max-age=0, must-revalidate` | Memastikan browser selalu memuat indeks terbaru setelah rilis baru. |
| `X-Content-Type-Options: nosniff` | Mencegah *MIME-type sniffing*. |
| `Referrer-Policy: strict-origin-when-cross-origin` | Membatasi pengiriman header `Referer` lintas origin. |
| `Permissions-Policy: camera=(), microphone=(), geolocation=()` | Menonaktifkan izin sensor yang tidak dipakai aplikasi. |

---

## Checklist *Smoke-Check* Pasca-Deploy

- [ ] Buka URL utama dan pastikan kanvas 3D **Sol** tampil tanpa error di konsol browser.
- [ ] Uji *deep-link*:
  ```text
  ?sys=trappist-1&body=trappist-1e&lang=en&hz=optimistic
  ```
  Pastikan sistem **TRAPPIST-1**, fokus **TRAPPIST-1e**, bahasa **EN**, dan pita HZ **Optimistic** aktif otomatis.
- [ ] Periksa tata letak responsif pada viewport **`1280×720`** (desktop) dan **`390×844`** (mobile).
- [ ] Ubah preset kualitas (misalnya dari `Otomatis (Sedang)` ke `Rendah` atau `Tinggi`) dan pastikan perubahan berlaku tanpa me-reset fokus/epoch.
- [ ] Klik fitur **Share / Capture PNG** dan pastikan hasil gambar solid (bukan transparan/hitam kosong) lengkap dengan watermark.
- [ ] Pastikan audio default dalam kondisi **`muted`** saat halaman pertama kali dibuka, aktif setelah interaksi tombol mute, dan otomatis *suspend* saat berpindah tab lalu kembali lagi.
