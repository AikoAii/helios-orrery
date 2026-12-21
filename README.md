# Helios Orrery

**Helios Orrery** adalah aplikasi visualisasi *orrery* orbit Tata Surya dan eksoplanet 3D interaktif berbasis **Three.js**, **React**, dan **TypeScript**. Seluruh tekstur, shader, dan diagram berjalan di sisi klien (*client-side only*) tanpa API key maupun aset media/audio eksternal.

## Fitur Utama (MVP)

- **4 Sistem Bintang Interaktif**
  - **Tata Surya (Sol / G2V)** — Matahari, 8 planet utama, sabuk asteroid utama (`InstancedMesh`), serta bulan utama (Bulan, Phobos, Io, Europa, Ganymede, Callisto, Titan, Triton).
  - **TRAPPIST-1 (M8V)** — 7 planet seukuran Bumi (1b–1h) dengan rantai resonansi orbit Laplace dan pembaruan hasil JWST (1b, 1c, 1d).
  - **Kepler-186 (M1V)** — 5 planet (186b–186f), dengan status massa *estimated* ditandai eksplisit.
  - **Proxima Centauri (M5.5Ve)** — Proxima d (*confirmed*), Proxima b, dan kandidat Proxima c (*candidate*, masih diperdebatkan; dugaan cincin ditandai hipotetis/belum terkonfirmasi).
- **Sistem Bilingual ID / EN**
  - Toggle `ID | EN` terintegrasi di menu **Pengaturan / Settings** (preferensi tersimpan di `localStorage`, fallback awal dari `navigator.language`), dengan sinkronisasi `<html lang>`, `<title>`, `<meta name="description">`, dan pemformatan angka/tanggal berbasis `Intl`.
  - Satuan diseragamkan ke standar SI (`AU`, `km/s`, `dtk/dtk`, `jam/dtk`, `hari/dtk`, `thn/dtk`).
- **Mekanika Orbit Keplerian & Zona Layak Huni Kopparapu**
  - Solver persamaan Kepler $M = E - e \sin E$ (Newton-Raphson) dan kecepatan *vis-viva* ($v = v_\oplus \sqrt{M_\star (2/r - 1/a)}$).
  - Batas zona layak huni polinomial **Kopparapu et al. (2013/2014)** dengan pembedaan mode **Konservatif** (*default*) vs **Optimistis**, termasuk *clamping* otomatis batas bawah `2.600 K` untuk TRAPPIST-1 (`2.566 K`).
  - Pemisahan periode orbit bulan asli (`orbitalPeriodDays`) dari periode animasi visual (`visualOrbitPeriodDays`).
- **Label 3D Anti-Tabrakan & SVG Leader Lines**
  - Posisi label & garis penghubung `<line>` SVG diperbarui langsung lewat DOM ref di dalam loop render (tanpa React re-render per frame).
  - Menerapkan *screen-space relaxation*, pengurutan agar *leader lines* tidak bersilangan, redaman anti-jitter (*damping* + *deadzone*), serta penghindaran area *Header*, *TelemetryCard*, dan *ControlDock*.
  - Label bulan otomatis disembunyikan di tampilan *Overview* dan hanya tampil ketika fokus ke planet induknya.
- **Kartu Telemetri Bertab (`Ringkas` / `Teknis`)**
  - **Ringkas (*Explore*):** lencana status (`Confirmed` / `Candidate` / `Estimated`), perbandingan gravitasi & **kalkulator berat badan interaktif**, estimasi waktu tempuh cahaya dan wahana (**Voyager 1** `~17 km/s` jelajah & **Parker Solar Probe** `~192 km/s` dengan catatan eksplisit bahwa angka Parker adalah kecepatan puncak perihelion), diagram SVG **struktur interior**, grafik batang **komposisi atmosfer** (dengan label *eksosfer sangat tipis* untuk Merkurius), analogi ukuran, fakta unik, dan daftar misi.
  - **Teknis (*Science*):** parameter Keplerian lengkap ($a, e, i, q, Q, \nu$), substitusi rumus *vis-viva* *live*, perbandingan HZ Konservatif & Optimistis, keterangan `AU = Satuan Astronomi (149,6 juta km)`, rotasi sidereal vs hari surya, tautan sumber resmi, dan catatan transparansi model.
  - Di layar sempit (*mobile*), kartu otomatis tampil sebagai *bottom-sheet / drawer* yang dapat diperluas/diringkas dan di-scroll.
- **Command Palette, Preferensi & Isolasi Performa**
  - Pencarian cepat lintas 4 sistem bintang, seluruh bintang, planet, dan bulan lewat tombol **Cari**, `/`, atau `Ctrl+K` / `Cmd+K` dengan navigasi keyboard penuh (`↑`/`↓`, `Enter`, `Esc`).
  - Toggle **Kurangi gerak (*Reduce motion*)** di *SettingsPopover* (menghormati `prefers-reduced-motion`).
  - Langganan snapshot telemetri ~130 ms diisolasi melalui *external store* (`telemetryStore.ts` + `useSyncExternalStore`) sehingga `App` dan `ControlDock` (dibungkus `React.memo`) tidak ikut *re-render* setiap tick simulasi.

## Pintasan Keyboard

| Tombol | Fungsi |
| --- | --- |
| `/` atau `Ctrl+K` | Buka *Command Palette* pencarian cepat |
| `Space` | Putar / jeda simulasi |
| `H` | Sembunyikan / tampilkan *control dock* |
| `Esc` | Tutup dialog/palette atau kembali ke *Overview* |
| `←` / `→` | Pindah fokus ke benda langit sebelumnya / berikutnya |

## Menjalankan & Menguji

```bash
npm install      # Instal dependensi
npm run dev      # Server pengembangan (http://localhost:3000)
npm run lint     # Pemeriksaan TypeScript strict (tsc --noEmit)
npm test         # Menjalankan seluruh unit test (node:test via tsx)
npm run build    # Build produksi ke dist/
npm run preview  # Pratinjau lokal hasil build dist/
```

## Struktur Proyek

```text
src/
├── App.tsx                       # Shell utama, mount WebGL, shortcut keyboard, safe obstacles
├── state/telemetryStore.ts       # External store isolasi update telemetri ~130 ms
├── components/
│   ├── ControlDock.tsx           # Dock kontrol bawah (React.memo)
│   ├── EpochReadout.tsx          # Pembaca tanggal epoch terisolasi
│   ├── LabelOverlay.tsx          # Layer label 3D & SVG leader lines
│   ├── CommandPalette.tsx        # Dialog pencarian cepat (/ atau Ctrl+K)
│   ├── SettingsPopover.tsx       # Pengaturan bahasa ID/EN & Reduce Motion
│   ├── TelemetryCard.tsx         # Kartu bertab (desktop) / bottom-sheet (mobile)
│   └── telemetry/
│       ├── ExploreTab.tsx        # Ringkasan ramah pengguna, kalkulator berat, misi
│       ├── ScienceTab.tsx        # Elemen Keplerian, vis-viva live, HZ, sumber
│       └── PlanetDiagrams.tsx    # Diagram SVG interior & batang atmosfer
├── data/starSystems.ts           # Katalog data ilmiah bersumber
├── i18n/                         # Modul bilingual ID/EN tanpa library eksternal
├── simulation/orbitalMath.ts     # Solver Kepler, vis-viva, Kopparapu HZ, waktu tempuh
├── three/                        # OrreryEngine, GLSL shaders, tekstur prosedural
└── utils/                        # labelLayout (anti-tabrakan) & searchCatalog
```

## Kejujuran Model & Batasan

- **Model Keplerian Ideal vs JPL Horizons:** Lintasan orbit dihitung menggunakan solver dua benda ideal (elips Kepler murni tanpa perturbasi gravitasi antar-planet/N-body), sehingga cocok untuk visualisasi edukasi dan **bukan** pengganti ephemeris presisi **JPL Horizons**.
- **Kompresi Skala Visual:** Radius planet, jarak orbit, dan kecepatan orbit bulan dikompresi agar seluruh sistem terbaca bersamaan dalam satu layar 3D.

## Kredit Sumber Ilmiah

- [NASA NSSDCA Planetary Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) — Data fisik Tata Surya.
- [NASA JPL Solar System Dynamics](https://ssd.jpl.nasa.gov/) — Jumlah dan periode orbit satelit alami.
- [NASA Exoplanet Archive](https://exoplanetarchive.ipac.caltech.edu/) & [SIMBAD (CDS)](https://simbad.cds.unistra.fr/) — Parameter dan status eksoplanet.
- Publikasi kanonik:
  - Agol et al. (2021), *PSJ* — [`10.3847/PSJ/abd022`](https://doi.org/10.3847/PSJ/abd022)
  - Greene et al. (2023), *Nature* (TRAPPIST-1b JWST) — [`10.1038/s41586-023-05951-7`](https://doi.org/10.1038/s41586-023-05951-7)
  - Zieba et al. (2023), *Nature* (TRAPPIST-1c JWST) — [`10.1038/s41586-023-06232-z`](https://doi.org/10.1038/s41586-023-06232-z)
  - Quintana et al. (2014), *Science* (Kepler-186f) — [`10.1126/science.1249403`](https://doi.org/10.1126/science.1249403)
  - Anglada-Escudé et al. (2016), *Nature* (Proxima b) — [`10.1038/nature19106`](https://doi.org/10.1038/nature19106)
  - Damasso et al. (2020), *Science Advances* (Proxima c kandidat) — [`10.1126/sciadv.aax7467`](https://doi.org/10.1126/sciadv.aax7467)
  - Faria et al. (2022), *A&A* (Proxima d) — [`10.1051/0004-6361/202142337`](https://doi.org/10.1051/0004-6361/202142337)

### Daftar Cek Verifikasi Manual (Akhir MVP)
- Pastikan keempat koefisien HZ **Kopparapu** berasal dari satu tabel konsisten (erratum 2013 vs 2014) serta konfirmasi DOI kanoniknya.
- Verifikasi langsung halaman tabel satelit **JPL SSD** untuk angka bulan Jupiter (`115`) dan Saturnus (`293`).
- Pastikan DOI kanonik **Piaulet-Ghorayeb et al. (2025)** untuk JWST NIRSpec TRAPPIST-1d.
- Cek ulang *deep-link* sub-halaman NASA NSSDCA per planet, halaman kecepatan misi Voyager 1 / Parker Solar Probe, dan persentase eksosfer Merkurius (`trace: true`).

## Catatan

Proyek ini berjalan sepenuhnya tanpa `backdrop-filter` dan tanpa *pulsing dots*. Rencana fase lanjutan (Phase 4–6) mencakup *Compare Mode*, *True Scale Overlay*, *Guided Tour*, *Share/Capture*, peningkatan VFX/shader adaptif GPU, dan audio sintetis Web Audio *opt-in*.
