# Helios Orrery

**Helios Orrery** adalah aplikasi visualisasi *orrery* orbit Tata Surya dan eksoplanet 3D interaktif berbasis **Three.js**, **React**, dan **TypeScript**. Aplikasi ini mensimulasikan lintasan orbit elips Kepler secara *real-time*, kecepatan orbit menggunakan persamaan *vis-viva*, transisi kamera teredam (*damped camera focus*), serta kartu telemetri orbit untuk setiap bintang dan planet.

## Fitur Utama

- **4 Sistem Bintang Interaktif**
  - **Solar System (Sol / G2V)** — Matahari, Merkurius, Venus, Bumi (Bulan), Mars (Phobos), sabuk asteroid utama (`InstancedMesh`), Jupiter (Io, Europa, Ganymede, Callisto), Saturnus (cincin Cassini Division & Titan), Uranus (cincin miring), dan Neptunus (Triton).
  - **TRAPPIST-1 (M8V)** — Bintang katai merah ultra-dingin dengan 7 planet seukuran Bumi (1b–1h), termasuk kandidat zona layak huni (1d, 1e, 1f).
  - **Kepler-186 (M1V)** — 5 planet (186b–186f), termasuk Kepler-186f di zona layak huni.
  - **Proxima Centauri (M5.5Ve)** — Bintang terdekat dari Tata Surya dengan Proxima d, Proxima b, dan kandidat Proxima c.
- **Mekanika Orbit Keplerian**
  - Penyelesaian persamaan Kepler $M = E - e \sin E$ dengan metode Newton-Raphson.
  - Perhitungan jarak radial (AU), kecepatan orbit instan (km/s) via *vis-viva*, anomali sejati ($\nu$), waktu tempuh cahaya, perihelion ($q$), aphelion ($Q$), dan estimasi zona layak huni berbasis luminositas bintang.
- **Visual 3D & Shader Prosedural (Tanpa Aset Eksternal)**
  - Seluruh tekstur planet, lapisan awan, cincin planet, *glow* korona bintang, dan kompas ekliptika dibuat secara prosedural menggunakan HTML5 Canvas API.
  - Shader GLSL khusus untuk animasi fotosfer bintang, hamburan atmosfer Fresnel, dan pita zona layak huni.
  - Bingkai kompas ekliptika kuningan (*astrometric brass bezel*) dan pencahayaan lingkungan berbasis `RoomEnvironment` PMREM.
  - Mendukung *fallback* hemat daya otomatis saat berjalan di software WebGL.
- **Kontrol Waktu & Kamera**
  - Putar/jeda, balik arah waktu (*reverse*), reset *epoch* ke `2026-12-20`, slider skala waktu logaritmik, serta preset kecepatan (`0.25×`, `1×`, `4×`, `16×`).
  - Transisi kamera halus ke bintang atau planet mana pun yang otomatis mengikuti pergerakan orbitnya sambil tetap bebas di-*drag* dan di-*zoom*.
  - Toggle visibilitas **Orbits**, **Labels**, dan **Habitable zone**.
  - *Dock* kontrol bawah yang dapat disembunyikan untuk tampilan penuh tanpa gangguan.
- **Kartu Telemetri Orbit**
  - Menampilkan jarak radial, kecepatan orbit, progres fase dari periapsis, sumbu semi-mayor, eksentrisitas, periode orbit, inklinasi, radius/massa ($R_\oplus$, $M_\oplus$), suhu kesetimbangan, kemiringan sumbu, bulan yang dimodelkan, dan ringkasan ilmiah.

## Pintasan Keyboard

| Tombol | Fungsi |
| --- | --- |
| `Space` | Putar / jeda simulasi |
| `H` | Sembunyikan / tampilkan *control dock* |
| `Esc` | Kembali ke tampilan *Overview* sistem |
| `←` / `→` | Pindah fokus ke benda langit sebelumnya / berikutnya |

## Teknologi

- **React 19** & **TypeScript**
- **Vite 8**
- **Three.js** (`OrbitControls`, `RoomEnvironment`, custom GLSL shaders)
- **Tailwind CSS v4**
- **Lucide React** (ikon antarmuka)
- **Node.js built-in test runner** (`node:test`) melalui `tsx`

## Struktur Proyek

```text
.
├── index.html
├── metadata.json
├── package.json
├── vite.config.ts
└── src/
    ├── App.tsx                  # Komponen utama, mount kanvas WebGL, label 3D, pintasan keyboard
    ├── index.css                # Konfigurasi font, Tailwind CSS v4, dan utilitas styling
    ├── main.tsx                 # Entry point React
    ├── components/
    │   ├── ControlDock.tsx      # Dock kontrol bawah (sistem, layer, fokus, skala waktu)
    │   └── TelemetryCard.tsx    # Kartu telemetri orbit bintang & planet
    ├── data/
    │   └── starSystems.ts       # Katalog data Sol, TRAPPIST-1, Kepler-186, dan Proxima Centauri
    ├── simulation/
    │   ├── orbitalMath.ts       # Solver Kepler, vis-viva, kurva orbit, zona layak huni, format
    │   └── orbitalMath.test.ts  # Unit test logika mekanika orbit
    ├── three/
    │   ├── OrreryEngine.ts      # Engine scene Three.js, raycasting, tracking kamera, loop render
    │   ├── shaders.ts           # Shader GLSL bintang, atmosfer Fresnel, dan zona layak huni
    │   └── textures.ts          # Generator tekstur prosedural Canvas 2D
    └── types/
        └── orrery.ts            # Definisi tipe TypeScript
```

## Menjalankan Secara Lokal

Pastikan Node.js sudah terinstal, lalu jalankan:

```bash
# 1. Instal dependensi
npm install

# 2. Jalankan server pengembangan (port 3000)
npm run dev
```

Buka `http://localhost:3000` di browser.

## Skrip Tersedia

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Vite di port `3000` |
| `npm run build` | Membangun bundle produksi ke folder `dist/` |
| `npm run preview` | Menjalankan pratinjau lokal dari hasil build `dist/` |
| `npm run lint` | Menjalankan pemeriksaan tipe TypeScript (`tsc --noEmit`) |
| `npx --yes tsx --test src/simulation/orbitalMath.test.ts` | Menjalankan unit test mekanika orbit Keplerian |

## Catatan

Aplikasi ini berjalan sepenuhnya di sisi klien (*client-side*) tanpa memerlukan API key, database, ataupun koneksi ke aset tekstur eksternal.
