# Panduan Deployment (Vercel)

Helios Orrery adalah aplikasi web statis murni berbasis **Vite** (*single-page application*). Aplikasi tidak memerlukan backend, database, maupun *environment variable* rahasia untuk produksi.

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

1. Push repositori ke GitHub (`https://github.com/AikoAii/helios-orrery`).
2. Masuk ke Vercel Dashboard → **Add New…** → **Project**.
3. Pilih repositori `helios-orrery`. Vercel membaca `vercel.json` secara otomatis (`npm run build` → `dist`).
4. Klik **Deploy**. Setiap *push* ke branch utama memicu build produksi baru.

### Opsi B — Melalui Vercel CLI (Opsional)

```bash
npm install -g vercel
vercel            # deployment preview
vercel --prod     # deployment produksi
```

---

## Domain Kustom

URL produksi bawaan yang digunakan untuk tag `canonical`, OpenGraph, `sitemap.xml`, `robots.txt`, dan `llms.txt` adalah **`https://helios-orrery.vercel.app`**. Apabila menggunakan domain lain, perbarui URL tersebut pada:

- `index.html`
- `package.json` (`homepage`)
- `public/robots.txt`
- `public/sitemap.xml`
- `public/llms.txt`
- `public/og-image.png` (teks URL footer opsional)

---

## Penjelasan `vercel.json`

| Aturan | Tujuan |
| --- | --- |
| `rewrites` | Mengarahkan rute SPA ke `/index.html` sekaligus mengecualikan `/assets/`, `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest`, `favicon.svg`, `favicon.ico`, serta ekstensi aset statis (`.png`, `.jpg`, `.jpeg`, `.svg`, `.webp`, `.woff2`, `.xml`, `.txt`, `.json`). |
| `/assets/(.*)` | `Cache-Control: public, max-age=31536000, immutable` untuk bundle JS/CSS ber-*hash*. |
| `/index.html` | `Cache-Control: public, max-age=0, must-revalidate` agar rilis baru selalu segera dimuat. |
| `/robots.txt`, `/sitemap.xml` | `Cache-Control: public, max-age=3600`. |
| `/llms.txt` | `Cache-Control: public, max-age=3600` dan `Content-Type: text/plain; charset=utf-8`. |
| `/site.webmanifest` | `Cache-Control: public, max-age=3600` dan `Content-Type: application/manifest+json; charset=utf-8`. |
| Ikon & `og-image.png` | `Cache-Control: public, max-age=86400, must-revalidate`. |
| Header keamanan global | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy: camera=(), microphone=(), geolocation=()`. |

---

## Daftar Periksa Pasca-Deploy

- [ ] Pastikan kanvas 3D **Sol** tampil normal tanpa error konsol dan aset statis (`/favicon.svg`, `/site.webmanifest`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/og-image.png`) mengembalikan HTTP `200`.
- [ ] Uji *deep-link* (termasuk kompatibilitas `scale` & `cam`):
  ```text
  ?sys=hd-110067&body=hd-110067b&lang=en&hz=conservative&scale=log-au&cam=side
  ```
- [ ] Periksa tampilan pada viewport **`1280×720`** (desktop) dan **`390×844`** (mobile).
- [ ] Ubah preset kualitas (misalnya dari `Otomatis (Sedang)` ke `Rendah` atau `Tinggi`) dan aktifkan toggle **Diagnostik GPU** sementara untuk memastikan FPS, *draw call*, tier, dan cache tekstur terbaca tanpa mengganggu kontrol utama.
- [ ] Uji filter kategori pada **Command Palette** (`Berbatu`, `Raksasa / Sub-N`, `HZ`, `Kandidat`, `Misi`) serta ekspor efemeris **JSON / CSV** dan **Capture PNG**.
- [ ] Pastikan audio default dalam kondisi **`muted`**, aktif setelah interaksi pengguna, dan otomatis *suspend* saat tab disembunyikan.
