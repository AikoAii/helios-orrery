# Helios Orrery

**Helios Orrery** adalah aplikasi visualisasi *orrery* orbit Tata Surya dan eksoplanet 3D interaktif berbasis **Three.js**, **React**, dan **TypeScript**. Seluruh tekstur, shader, diagram SVG, dan sintesis audio berjalan 100% di sisi klien (*client-side only*) tanpa API key, tanpa backend, serta tanpa aset gambar/audio eksternal (*zero external assets*).

## Fitur Utama (Roadmap Phase 0–6 Selesai)

- **4 Sistem Bintang Interaktif**
  - **Tata Surya (Sol / G2V)** — Matahari, 8 planet utama, sabuk asteroid utama (`InstancedMesh`), serta 8 bulan utama (Bulan, Phobos, Io, Europa, Ganymede, Callisto, Titan, Triton).
  - **TRAPPIST-1 (M8V)** — 7 planet seukuran Bumi (1b–1h) dalam rantai resonansi orbit Laplace dengan catatan pengamatan JWST (1b, 1c, 1d).
  - **Kepler-186 (M1V)** — 5 planet (186b–186f), dengan status massa *estimated* ditandai eksplisit.
  - **Proxima Centauri (M5.5Ve)** — Proxima d (*confirmed*), Proxima b, dan kandidat Proxima c (*candidate*, masih diperdebatkan; dugaan cincin ditandai hipotetis/belum terkonfirmasi).
- **Sistem Bilingual ID / EN**
  - Toggle `ID | EN` di **Pengaturan / Settings** (preferensi tersimpan di `localStorage`, fallback awal dari `navigator.language`), dengan sinkronisasi `<html lang>`, `<title>`, `<meta name="description">`, dan pemformatan angka/tanggal berbasis `Intl`.
  - Seluruh satuan memakai standar SI (`AU`, `km/s`, `dtk/dtk`, `jam/dtk`, `hari/dtk`, `thn/dtk`).
- **Mekanika Orbit Keplerian & Zona Layak Huni Kopparapu**
  - Solver persamaan Kepler $M = E - e \sin E$ (Newton-Raphson) dan kecepatan *vis-viva* ($v = v_\oplus \sqrt{M_\star (2/r - 1/a)}$).
  - Pita zona layak huni polinomial **Kopparapu et al. (2013/2014)** dengan toggle **Konservatif** (*default*) vs **Optimistis**, termasuk *clamping* otomatis batas bawah `2.600 K` untuk TRAPPIST-1 (`2.566 K`).
  - Pemisahan periode orbit bulan asli (`orbitalPeriodDays`) dari periode animasi visual (`visualOrbitPeriodDays`).
- **Preset Waktu, URL State & Share/Capture**
  - Lompat waktu analitik ke **Perihelion**, **Aphelion** (aman untuk orbit nyaris lingkaran), **`J2000`**, **`Live Sync`**, serta aproksimasi **Equinox / Solstice** (untuk Sol).
  - Serialisasi query URL yang tersanitasi (`system`, `body`, `lang`, `epoch`, `hz`, `orbits`, `labels`).
  - **Share & Capture**: salin tautan tampilan dan ekspor snapshot PNG sinkron (menyalin hasil render aktif — termasuk bloom pada preset `Tinggi` — ke `<canvas>` 2D sementara sebelum watermark dan `toBlob()`).
- **Fitur Edukasi Interaktif (`Edukasi / Learn`)**
  - **Mode Bandingkan (`Compare Mode`)**: bandingkan 2 bintang, planet, atau bulan lintas 4 sistem (diameter, gravitasi, kalkulator berat, atmosfer, suhu, HZ, serta fallback *Split/Zoom* otomatis pada rasio ekstrem).
  - **Skala Nyata (`True Scale Check`)**: skala linear vs logaritmik, termasuk perbandingan langsung orbit TRAPPIST-1 vs Merkurius dan catatan kompresi skala 3D.
  - **Tur Terpandu (`Guided Tour`)**: 3 tur kurasi dwibahasa dengan lompatan kamera otomatis & pembacaan telemetri langsung.
  - **Mini-Challenge**: 8 tugas eksplorasi yang divalidasi langsung terhadap katalog `starSystems.ts` dan batas HZ Kopparapu (progres tersimpan di `localStorage`).
- **Kartu Telemetri Bertab (`Ringkas` / `Teknis`) & Label Anti-Tabrakan**
  - **Ringkas (*Explore*):** lencana status (`Confirmed` / `Candidate` / `Estimated`), kalkulator berat badan interaktif, waktu tempuh cahaya & wahana (**Voyager 1** `~17 km/s` jelajah, **Parker Solar Probe** `~192 km/s` puncak perihelion dengan catatan eksplisit), diagram SVG **struktur interior**, grafik batang **komposisi atmosfer**, analogi ukuran, fakta unik, dan daftar misi.
  - **Teknis (*Science*):** elemen Keplerian ($a, e, i, q, Q, \nu$), persamaan *vis-viva* *live*, batas HZ Konservatif vs Optimistis, keterangan `AU = Satuan Astronomi (149,6 juta km)`, rotasi sidereal vs hari surya, tautan sumber resmi, dan transparansi model.
  - Layar *mobile* menampilkan *bottom-sheet / drawer* yang bisa diperluas/diringkas.
  - Label 3D + SVG *leader lines* dihitung langsung lewat DOM ref (tanpa React re-render per frame), dengan *deadzone* anti-jitter, pengurutan bebas persilangan, dan penyembunyian label bulan saat *Overview*.
- **VFX Prosedural, Preset Kualitas GPU & Texture Cache**
  - Shader khusus: bintang spektral (`G2V` emas hangat vs katai merah `M`), *twinkling starfield*, pita **Bima Sakti** prosedural, *ecliptic stardust* (`Medium`/`High`), **orbital wake** `LineLoop` bebas *seam* `0 ↔ 2π` (**0** draw call tambahan), **bayangan cincin analitik** ray-sphere (Saturnus, Uranus, Proxima c), dan **lampu kota malam Bumi** termask terminator.
  - Rotasi aksial deterministik murni dari `epochDays` (termasuk rotasi *retrograde* Venus & Uranus).
  - **Preset kualitas GPU** (`Otomatis | Rendah | Sedang | Tinggi`): deteksi otomatis GPU (`SwiftShader`/`llvmpipe` → `Rendah`, tak dikenal/terintegrasi/mobile → `Sedang`, diskrit desktop → `Tinggi`), *selective bloom* (`UnrealBloomPass` + `OutputPass`) khusus `Tinggi` di GPU nyata, dan pergantian preset mulus tanpa mereset epoch/fokus.
  - **Cache tekstur sadar resolusi** (`${bodyId}:${resolution}:${variant}`) dengan pelepasan otomatis tekstur resolusi lama saat ganti preset.
  - Optimasi *draw call* (*Sol Overview* turun dari baseline `64` ke `~51` di `Medium`/`High` dan `~50` di `Low`) dengan menyembunyikan `selectionRing` idle serta orbit bulan saat *Overview*.
- **Audio Observatorium Prosedural (`AudioEngine`, Web Audio API)**
  - 100% sintesis tanpa MP3/WAV/OGG; selalu **muted secara default** di setiap muat halaman dan hanya membuat `AudioContext` setelah interaksi eksplisit pengguna (*lazy init*).
  - Dilengkapi limiter `DynamicsCompressorNode`, ramping parameter bebas klik/pop, *auto-suspend* pada `visibilitychange`, dan *fallback no-op* aman di environment tanpa `AudioContext`.
  - **Ambient bed** adaptif spektral bintang (Sol hangat vs TRAPPIST-1/Proxima rendah & redup) dengan *crossfade* halus.
  - **SFX kuningan lembut** (klik mekanis, *whoosh* fokus kamera yang diredam bila `reduceMotion` aktif, *chime* pentatonis pindah sistem, akor resolusi saat menyelesaikan *Mini-Challenge* / *Guided Tour*).
  - **Sonifikasi opsional (default `OFF`)**: umpan balik nada saat menggeser skala waktu & *ping* lintasan **Perihelion / Aphelion** melalui subscriber non-React `telemetryStore` dengan *cooldown* & *rate-guard* kecepatan tinggi.
- **Isolasi Performa & Aksesibilitas**
  - Langganan telemetri ~130 ms diisolasi di `telemetryStore.ts` (`useSyncExternalStore`) sehingga `App` dan `ControlDock` (`React.memo`, ≤ 4 baris) tidak ikut *re-render* setiap tick.
  - *Command Palette* (`/`, `Ctrl+K`), toggle **Kurangi gerak (*Reduce motion*)**, serta nol `backdrop-filter`, `backdrop-blur`, dan `animate-pulse`.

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
npm run build    # Build produksi ke dist/ (dengan code splitting Rolldown)
npm run preview  # Pratinjau lokal hasil build dist/
```

### Suite Unit Test (`npm test` — 50 tes)
- `src/simulation/orbitalMath.test.ts` — solver Kepler, *vis-viva*, Kopparapu HZ, preset waktu (`J2000`, `Live Sync`, Perihelion/Aphelion, Equinox/Solstice)
- `src/i18n/i18n.test.ts` — paritas kamus ID/EN dan pemformatan `Intl`
- `src/utils/labelLayout.test.ts` — anti-tabrakan label, urutan tanpa persilangan, *damping* anti-jitter
- `src/utils/searchCatalog.test.ts` — pencarian lintas 4 sistem, bintang, planet, bulan
- `src/utils/urlState.test.ts` — serialisasi & sanitasi query parameter URL
- `src/utils/eduLogic.test.ts` — *Compare Mode*, *True Scale*, integritas *Guided Tour* & *Mini-Challenge*
- `src/three/qualityPresets.test.ts` — pemetaan tier GPU, rotasi aksial deterministik (*retrograde*), kontinuitas *orbital wake* `0 ↔ 2π`
- `src/audio/audioConfig.test.ts` — profil spektral, sanitasi `localStorage`, *cooldown/warp-guard* apside `0 ↔ 2π`, fallback no-op Node

## Struktur Proyek

```text
src/
├── App.tsx                       # Shell utama, mount WebGL, audio wiring, shortcut keyboard
├── state/telemetryStore.ts       # External store isolasi update telemetri ~130 ms
├── audio/                        # audioConfig (pure + rate limiter) & AudioEngine (Web Audio)
├── components/
│   ├── ControlDock.tsx           # Dock kontrol bawah (React.memo, ≤ 4 baris)
│   ├── EpochReadout.tsx          # Pembaca tanggal epoch terisolasi
│   ├── LabelOverlay.tsx          # Layer label 3D & SVG leader lines
│   ├── CommandPalette.tsx        # Dialog pencarian cepat (/ atau Ctrl+K)
│   ├── ShareMenu.tsx             # Salin tautan & unduh snapshot PNG sinkron
│   ├── SettingsPopover.tsx       # Bahasa ID/EN, Kualitas GPU, Audio Observatorium, Reduce Motion
│   ├── TelemetryCard.tsx         # Kartu bertab (desktop) / bottom-sheet (mobile)
│   ├── edu/                      # LearnMenu, CompareModal, TrueScaleOverlay, GuidedTour, MiniChallenge
│   └── telemetry/                # ExploreTab, ScienceTab, PlanetDiagrams
├── data/                         # starSystems, tours, challenges
├── i18n/                         # Modul bilingual ID/EN tanpa library eksternal
├── simulation/orbitalMath.ts     # Solver Kepler, vis-viva, Kopparapu HZ, preset waktu
├── three/                        # OrreryEngine, shaders GLSL, textures (cached), qualityPresets
└── utils/                        # labelLayout, searchCatalog, urlState, eduLogic
```

## Struktur Chunk Hasil Build (`vite.config.ts`)

Build produksi memanfaatkan `build.rolldownOptions.output.codeSplitting` untuk memisahkan dependensi besar dari logika aplikasi:
- `index-*.css` — styling Tailwind v4 & token tema
- `index-*.js` — kode aplikasi, data ilmiah, i18n, shader, dan `AudioEngine`
- `react-vendor-*.js` — `react` & `react-dom`
- `three-addons-*.js` — `three` & addon (*OrbitControls*, *RoomEnvironment*, *EffectComposer*, *UnrealBloomPass*, *OutputPass*)

## Kejujuran Model & Batasan

- **Model Keplerian Ideal vs JPL Horizons:** Lintasan orbit memakai solver dua benda ideal (elips Kepler murni tanpa perturbasi gravitasi antar-planet/N-body), cocok untuk visualisasi edukasi dan **bukan** pengganti ephemeris presisi **JPL Horizons**.
- **Kompresi Skala Visual:** Radius planet, jarak orbit, dan kecepatan orbit bulan dikompresi agar seluruh sistem terbaca bersamaan dalam satu layar 3D (bandingkan dengan fitur **Skala Nyata**).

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

### Daftar Cek Verifikasi Manual Sumber Data
- Pastikan keempat koefisien HZ **Kopparapu** berasal dari satu tabel konsisten (erratum 2013 vs 2014) serta konfirmasi DOI kanoniknya.
- Verifikasi langsung halaman tabel satelit **JPL SSD** untuk angka bulan Jupiter (`115`) dan Saturnus (`293`).
- Pastikan DOI kanonik **Piaulet-Ghorayeb et al. (2025)** untuk JWST NIRSpec TRAPPIST-1d.
- Cek ulang *deep-link* sub-halaman NASA NSSDCA per planet, halaman kecepatan misi Voyager 1 / Parker Solar Probe, dan persentase eksosfer Merkurius (`trace: true`).
