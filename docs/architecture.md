# Arsitektur & Performa

Dokumen ini menjelaskan prinsip desain, aliran data, modul inti, serta metrik build **Helios Orrery v2.0.0**.

---

## Prinsip Desain

- **Client-side only & tanpa aset media eksternal**: seluruh geometri, tekstur (planet, lampu kota sisi malam Bumi, pita Bima Sakti, korona bintang), shader GLSL, dan suara disintesis secara prosedural di browser tanpa backend maupun database.
- **Isolasi render ketat**: telemetri waktu nyata (~130 ms) dikelola di luar state `App` induk sehingga kontrol utama (`ControlDock` ber-`React.memo`) dan `DiagnosticsOverlay` (polling 500 ms hanya saat aktif) tidak memicu re-render pada pohon utama.
- **Kompositor ringan**: permukaan panel memakai warna solid semi-opak agar beban GPU tetap rendah pada perangkat terintegrasi maupun mobile.
- **Degradasi aman**: fallback no-op saat `AudioContext` tidak tersedia, deteksi otomatis renderer perangkat lunak (`SwiftShader` / `llvmpipe`) ke preset `Low`, serta sanitasi ketat terhadap *URL query params* dan `localStorage`.

---

## Aliran Data

```text
                        ┌─────────────────────────────────────────┐
                        │     OrreryEngine (Three.js RAF loop)    │
                        │  - Solusi Kepler & rotasi deterministik │
                        │  - Mode jarak Compressed / Log-AU       │
                        │  - Culling ring / orbit bulan tak aktif │
                        └───────┬─────────────────┬───────────────┘
                                │                 │
               (~130 ms tick)   │                 │ (proyeksi 3D → 2D per frame)
                                ▼                 ▼
                   ┌──────────────────┐   ┌───────────────────────────────┐
                   │  telemetryStore  │   │  LabelOverlay (DOM/SVG refs)  │
                   │ (external store) │   │  - Anti-jitter & anti-silang  │
                   └────┬─────────┬───┘   └───────────────────────────────┘
                        │         │
      useSyncExternalStore        │ (non-React subscribe)
                        ▼         ▼
       ┌─────────────────────┐  ┌─────────────────────────┐
       │ Pembaca Daun (Leaf) │  │ AudioEngine (Web Audio) │
       │ - Header (epoch)    │  │ - Drone spektral &      │
       │ - TelemetryCard     │  │   modulasi vis-viva     │
       │ - MiniChallenge     │  │ - Auto-suspend saat tab │
       └─────────────────────┘  │   disembunyikan         │
                                └─────────────────────────┘

       DiagnosticsOverlay (opsional, default mati, poll 500 ms)
       ControlDock (React.memo)  <-- terisolasi dari tick ~130 ms
```

---

## Modul Inti

| Modul | Lokasi | Mekanisme Kunci |
| --- | --- | --- |
| **`OrreryEngine` & `engine/`** | `src/three/OrreryEngine.ts`, `src/three/engine/*` | Loop `requestAnimationFrame`, transisi skala `Compressed` ↔ `Log-AU`, preset kamera `Ecliptic` / `Polar` / `Side`, `BodyFactory`, `CameraRig`, `MissionMarkers`, `OrbitVisuals`, `PostPipeline`, `SceneBackdrop`, `getDiagnostics()` (FPS, *draw call*, tier GPU, ukuran cache tekstur), serta `captureFrame()`. |
| **`qualityPresets`** | `src/three/qualityPresets.ts` | Resolusi tier `'auto' \| 'low' \| 'medium' \| 'high'`. Software GL → `low` (`256 px`, `900` bintang, `0` debu); GPU terintegrasi/mobile/tak dikenal → `medium` (`512 px`, `2.000` bintang, `280` debu, tanpa bloom); GPU diskrit desktop → `high` (`1.024 px`, `3.200` bintang, `520` debu, *selective bloom*). |
| **`textures`** | `src/three/textures.ts` | Cache tekstur prosedural berkunci `${bodyId}:${resolution}:${variant}`. Tekstur `:global:` dipertahankan lintas pergantian preset, sementara entri lama dibersihkan via `disposeTexturesNotMatchingResolution` / `disposeAllCachedTextures`. |
| **`shaders`** | `src/three/shaders.ts` | Shader GLSL kustom untuk korona bintang, atmosfer Fresnel, pita Bima Sakti, dan debu ekliptika (`fog: false`). |
| **`DiagnosticsOverlay`** | `src/components/DiagnosticsOverlay.tsx` | Panel daun opsional (default mati) di dalam `SettingsPopover.tsx` yang membaca FPS, *draw call* (termasuk akumulasi multi-pass saat bloom aktif), tier GPU, dan jumlah entri cache tekstur `bodyId:resolution:variant`. |
| **`labelLayout`** | `src/utils/labelLayout.ts` | Tata letak label anti-tabrakan dengan peredaman *anti-jitter*, pengurutan agar *leader lines* tidak bersilangan, serta penyembunyian label bulan pada tampilan *Overview*. |
| **`urlState` & `ephemerisExport`** | `src/utils/urlState.ts`, `src/utils/ephemerisExport.ts` | Serialisasi dan sanitasi parameter URL `?sys=&body=&lang=&epoch=&hz=&orbits=&labels=&scale=&cam=` (kompatibel mundur dengan tautan v1.0.0) serta ekspor efemeris epoch aktif ke JSON dan CSV (RFC 4180). |
| **`AudioEngine`** | `src/audio/AudioEngine.ts` | `AudioContext` *lazy*, selalu `muted: true` saat sesi dimuat, `DynamicsCompressorNode`, modulasi halus *drone* spektral berdasarkan rasio kecepatan *vis-viva*, `visibilitychange` auto-suspend, dan *cooldown* peristiwa *apside*. |
| **`searchCatalog`** | `src/utils/searchCatalog.ts` | Indeks pencarian terpadu untuk 6 sistem, 6 bintang, 32 planet, 8 bulan, dan 19 misi dengan filter kategori/status (`all`, `rocky`, `giant`, `hz`, `candidate`, `mission`). |
| **`i18n`** | `src/i18n/` | Provider & kamus dwibahasa `id` / `en` bertipe aman tanpa library pihak ketiga dengan paritas kunci 100%, sinkronisasi ke `<html lang>`, `<title>`, `description`, `og:title`, dan `og:description`. |

---

## Metrik Build & Rendering (v2.0.0)

Pengukuran dilakukan langsung melalui `npm run build` (`vite v8.4.6` / bundler Rolldown, **`1.731`** modul, **`0,78 s`**) dan pengujian unit `npm test`.

| Metrik | Baseline v1.0.0 | v2.0.0 | Keterangan |
| --- | ---: | ---: | --- |
| Unit test | `50 / 50` (8 file) | **`64 / 64`** (9 file) | Termasuk tes audio, ekspor, skala, transit, filter pencarian, & i18n |
| `dist/index.html` | `5,72 kB` (`1,93 kB` gz) | **`6,12 kB`** (`2,09 kB` gz) | Metadata SEO/GEO v2.0.0, JSON-LD, & tautan ikon |
| CSS (`dist/assets/*.css`) | `42,55 kB` (`7,97 kB` gz) | **`45,74 kB`** (`8,41 kB` gz) | Tailwind CSS 4 |
| Chunk aplikasi (`index-*.js`) | `334,33 kB` (`85,02 kB` gz) | **`371,40 kB`** (`99,23 kB` gz) | Termasuk 2 sistem baru, filter pencarian, ekspor, & diagnostik GPU |
| Chunk React (`react-vendor-*.js`) | `424,90 kB` (`129,00 kB` gz) | **`424,64 kB`** (`129,14 kB` gz) | `react` & `react-dom` terpisah |
| Chunk Three.js (`three-addons-*.js`) | `600,06 kB` (`146,76 kB` gz) | **`599,10 kB`** (`146,28 kB` gz) | `three-core` digabung ke `three-addons` oleh Rolldown |
| Lazy modal `MiniChallenge-*.js` | — | **`6,17 kB`** (`1,88 kB` gz) | *Code-split* dinamis |
| Lazy modal `GuidedTour-*.js` | — | **`8,83 kB`** (`2,27 kB` gz) | *Code-split* dinamis |
| Lazy modal `TrueScaleOverlay-*.js` | — | **`9,66 kB`** (`2,57 kB` gz) | *Code-split* dinamis |
| Lazy modal `CompareModal-*.js` | — | **`13,74 kB`** (`3,67 kB` gz) | *Code-split* dinamis |
| **Total JS** | `1.359,29 kB` (`360,78 kB` gz) | **`1.433,54 kB`** (`385,05 kB` gz) | Selisih `+74,25 kB` (`+24,27 kB` gz / `+6,7%`) |

> **Catatan *bundle budget***: peringatan Vite untuk chunk > 500 kB hanya muncul pada `three-addons-*.js` (`599,10 kB` / `146,28 kB` gz) yang berasal dari Three.js inti dan addon `OrbitControls`/`EffectComposer`. Tidak ada perubahan `vite.config.ts` yang diperlukan karena keempat modal edukasi sudah terpecah menjadi chunk *lazy-load* kecil (`6–14 kB`).
>
> **Target frame rate**: gunakan toggle **Diagnostik GPU** di menu Pengaturan (`Settings`) untuk memantau FPS, *draw call*, tier GPU, dan ukuran cache tekstur langsung di perangkat target pengguna.
