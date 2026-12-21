# Helios Orrery

Atlas orbit 3D interaktif berbasis browser yang memvisualisasikan **4 sistem bintang**, **23 planet**, **8 bulan termodelkan**, dan **17 misi luar angkasa unik** menggunakan **Three.js**, **React 19**, dan **TypeScript**.

Seluruh tekstur planet, bintang, lampu kota sisi malam Bumi, pita Bima Sakti, serta audio sintetis dihasilkan secara prosedural di sisi klien (**tanpa aset media eksternal**). Tipografi antarmuka memuat Google Fonts (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`) dengan *fallback* font sistem saat offline atau diblokir jaringan.

---

## Ringkasan Fitur

| Area | Cakupan Utama |
| --- | --- |
| **Visualisasi 3D & VFX** | Orbit Keplerian 3D, *starfield* bertwinkling, pita Bima Sakti prosedural, debu ekliptika, korona & atmosfer Fresnel, lampu kota Bumi, *orbital wake trail*, dan *selective bloom* (tier `High`). |
| **Model Fisika & Data** | Solusi persamaan Kepler (Newton-Raphson), kecepatan *vis-viva*, pita Zona Layak Huni (HZ) **Kopparapu et al. (2013/2014)** mode *Konservatif* & *Optimistis*, serta 11 sumber referensi resmi terverifikasi (`2026-12-20`). |
| **UI/UX & Navigasi** | Dwibahasa **ID / EN**, *Command Palette* pencarian cepat, panel telemetri ringkas (`TelemetryCard`), label anti-tabrakan (*leader lines*), tampilan responsif `1280×720` hingga `390×844`, preset waktu (`J2000`, `Live Sync`, *Equinox/Solstice*, lompat *Perihelion/Aphelion*), *URL deep-link*, dan tangkapan PNG ber-watermark. |
| **Fitur Edukasi Interaktif** | Menu **`Edukasi` / `Learn`**: *Compare Mode*, *True Scale Overlay*, *Guided Tour*, dan *Mini-Challenge* (termasuk toggle mode HZ). |
| **Kualitas GPU & Performa** | Deteksi GPU otomatis (`auto \| low \| medium \| high`), cache tekstur berbasis resolusi (`bodyId:resolution:variant`), pengurangan *draw call* objek tak aktif, *code splitting* Rolldown, serta isolasi render `telemetryStore` (~130 ms). |
| **Audio Prosedural** | Sintesis **Web Audio API** murni (*ambient drone* sesuai kelas spektral bintang, efek antarmuka, sonifikasi *apside* & skala waktu). Default **`muted`** di setiap sesi dan otomatis *suspend* saat tab disembunyikan. |

---

## Pintasan Keyboard

| Tombol | Aksi |
| --- | --- |
| `Ctrl+K` / `Cmd+K` / `/` | Buka atau tutup *Command Palette* pencarian |
| `Space` | Putar / jeda simulasi |
| `H` | Sembunyikan / tampilkan `ControlDock` |
| `Esc` | Tutup modal/overlay aktif atau kembali ke tampilan *Overview* |
| `ArrowLeft` / `ArrowRight` | Pindah fokus ke benda langit sebelumnya / berikutnya |

---

## Menjalankan di Lokal

```bash
git clone https://github.com/AikoAii/helios-orrery.git
cd helios-orrery
npm install
npm run dev
```

Server pengembangan berjalan di `http://localhost:3000`.

### Skrip `package.json`

| Skrip | Perintah | Fungsi |
| --- | --- | --- |
| `npm run dev` | `vite --port=3000 --host=0.0.0.0` | Menjalankan dev server lokal di port 3000 |
| `npm run build` | `vite build` | Membangun bundle produksi statis ke `dist/` |
| `npm run preview` | `vite preview` | Pratinjau lokal hasil build `dist/` |
| `npm run clean` | `rmSync('dist', ...)` | Menghapus direktori hasil build `dist/` |
| `npm run lint` | `tsc --noEmit` | Pengecekan tipe TypeScript tanpa output file |
| `npm test` | `tsx --test ...` | Menjalankan **50/50** unit test di 8 file pengujian |

---

## Struktur Proyek

```text
helios-orrery/
├── docs/                 # Dokumentasi arsitektur, sains, dan deployment
├── public/               # Ikon, web manifest, OG image, robots.txt, sitemap.xml, llms.txt
├── index.html            # Entry point HTML, metadata SEO/GEO, & JSON-LD
├── vercel.json           # Konfigurasi hosting statis, rewrite SPA, cache, & header keamanan
├── vite.config.ts        # Konfigurasi Vite, alias @, & Rolldown code splitting
└── src/
    ├── audio/            # AudioEngine Web Audio API prosedural & profil spektral
    ├── components/       # UI React (Header, ControlDock, TelemetryCard, modal edukasi)
    ├── data/             # Katalog 4 sistem bintang & 11 sumber referensi resmi
    ├── i18n/             # Provider & kamus dwibahasa ID / EN tanpa library eksternal
    ├── simulation/       # Persamaan Kepler, vis-viva, HZ Kopparapu, & preset waktu
    ├── state/            # telemetryStore ringan di luar render tree App utama
    ├── three/            # OrreryEngine, shader GLSL, tekstur prosedural, & preset GPU
    ├── types/            # Tipe TypeScript bersama
    └── utils/            # Layout label, pencarian katalog, URL state, & logika edukasi
```

---

## Teknologi

- **React 19** & **TypeScript 7**
- **Vite 8** (dengan Rolldown *code splitting*)
- **Three.js** (`OrbitControls`, `EffectComposer` / `UnrealBloomPass` pada tier `High`)
- **Tailwind CSS 4**
- **Lucide React**
- **Web Audio API** (sintesis prosedural murni)

---

## Dokumentasi Lanjutan

- [Arsitektur & Performa](docs/architecture.md) — aliran data, isolasi render, modul inti, dan metrik build.
- [Model Ilmiah & Sumber Data](docs/science.md) — persamaan orbit, pita HZ Kopparapu 2013/2014, daftar sumber terverifikasi, dan keterbatasan visual.
- [Panduan Deployment Vercel](docs/deployment.md) — pengaturan build statis, `vercel.json`, domain kustom, dan daftar periksa pasca-deploy.

---

## Catatan Ilmiah

Helios Orrery menggunakan jarak visual, radius benda, dan laju rotasi/orbit bulan yang dikompresi agar seluruh sistem bintang terbaca nyaman di satu kanvas 3D. Nilai fisika utama (sumbu semi-mayor, eksentrisitas, kecepatan *vis-viva*, dan batas HZ) dihitung dari parameter terverifikasi — termasuk penandaan eksplisit untuk kandidat yang masih diperdebatkan (`Proxima c`) serta batas domain suhu model Kopparapu (`TRAPPIST-1` di-*clamp* pada `2.600 K`).

---

## Lisensi & Kontribusi

Proyek ini dirilis di bawah [MIT License](LICENSE) — Copyright © 2026 **AikoAii**.

Menemukan koreksi data astronomi, referensi baru, atau kendala kompatibilitas WebGL? Silakan buka *Issue* di [GitHub](https://github.com/AikoAii/helios-orrery/issues) beserta sumber atau detail perangkatnya.

**Dibuat oleh AikoAii**
