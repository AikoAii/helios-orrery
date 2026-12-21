# Arsitektur & Performa

Dokumen ini menjelaskan prinsip desain, aliran data, modul inti, serta metrik build **Helios Orrery** saat ini.

---

## Prinsip Desain

- **Client-side only & tanpa aset media eksternal**: seluruh geometri, tekstur (planet, lampu kota sisi malam Bumi, pita Bima Sakti, korona bintang), shader GLSL, dan suara disintesis secara prosedural di browser tanpa backend maupun database.
- **Isolasi render ketat**: telemetri waktu nyata (~130 ms) dikelola di luar state `App` induk sehingga kontrol utama (`ControlDock` ber-`React.memo`, ≤ 4 baris) tidak ikut re-render pada setiap tick.
- **Kompositor ringan**: permukaan panel memakai warna solid semi-opak agar beban GPU tetap rendah pada perangkat terintegrasi maupun mobile.
- **Degradasi aman**: fallback no-op saat `AudioContext` tidak tersedia, deteksi otomatis renderer perangkat lunak (`SwiftShader` / `llvmpipe`) ke preset `Low`, serta sanitasi ketat terhadap *URL query params* dan `localStorage`.

---

## Aliran Data

```text
                        ┌─────────────────────────────────────────┐
                        │     OrreryEngine (Three.js RAF loop)    │
                        │  - Solusi Kepler & rotasi deterministik │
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
       │ - Header (epoch)    │  │ - Sonifikasi apside     │
       │ - TelemetryCard     │  │ - Auto-suspend saat tab │
       │ - Edu overlays      │  │   disembunyikan         │
       └─────────────────────┘  └─────────────────────────┘

       ControlDock (React.memo, ≤ 4 baris)  <-- terisolasi dari tick ~130 ms
```

---

## Modul Inti

| Modul | Lokasi | Mekanisme Kunci |
| --- | --- | --- |
| **`OrreryEngine`** | `src/three/OrreryEngine.ts` | Loop `requestAnimationFrame`, pacing renderer perangkat lunak, `visible = false` untuk `selectionRing` dan orbit bulan tak aktif, transisi warp (menghormati `reduceMotion`), serta `captureFrame()` yang menyalin `renderActivePath()` secara sinkron ke `<canvas>` 2D sementara sebelum watermark dan `toBlob('image/png')`. |
| **`qualityPresets`** | `src/three/qualityPresets.ts` | Resolusi tier `'auto' \| 'low' \| 'medium' \| 'high'`. Software GL → `low` (`256 px`, `900` bintang, `0` debu); GPU terintegrasi/mobile/tak dikenal → `medium` (`512 px`, `2.000` bintang, `280` debu, tanpa bloom); GPU diskrit desktop → `high` (`1.024 px`, `3.200` bintang, `520` debu, *selective bloom*). Memuat `computeOrbitalWakeFade` dan `computeDeterministicAxialAngleRad`. |
| **`textures`** | `src/three/textures.ts` | Cache tekstur prosedural berkunci `${bodyId}:${resolution}:${variant}`. Tekstur `:global:` dipertahankan lintas pergantian preset, sementara entri lama dibersihkan via `disposeTexturesNotMatchingResolution` / `disposeAllCachedTextures`. |
| **`shaders`** | `src/three/shaders.ts` | Shader GLSL kustom untuk korona bintang, atmosfer Fresnel, pita Bima Sakti, dan debu ekliptika (`fog: false` untuk memastikan kesesuaian saat *scene fog* tidak aktif). |
| **`labelLayout`** | `src/utils/labelLayout.ts` | Tata letak label anti-tabrakan dengan peredaman *anti-jitter*, pengurutan agar *leader lines* tidak bersilangan, serta penyembunyian label bulan pada tampilan *Overview*. |
| **`urlState`** | `src/utils/urlState.ts` | Serialisasi dan sanitasi parameter URL `?sys=&body=&lang=&epoch=&hz=&orbits=&labels=` dengan batas tanggal `[1900-01-01, 2200-01-01]` UTC dan *fallback* aman untuk nilai tak valid. |
| **`AudioEngine`** | `src/audio/AudioEngine.ts` | `AudioContext` *lazy* (hanya dibuat saat interaksi unmute pertama), selalu `muted: true` saat sesi dimuat, `DynamicsCompressorNode` (`threshold -12 dB`, `knee 18`, `ratio 8`), *ramping* `setTargetAtTime` / `linearRampToValueAtTime`, `visibilitychange` auto-suspend, dan *cooldown* peristiwa *apside*. |
| **`i18n`** | `src/i18n/` | Provider & kamus dwibahasa `id` / `en` bertipe aman tanpa library pihak ketiga, sinkronisasi otomatis ke `<html lang>`, `<title>`, `description`, `og:title`, dan `og:description`, serta pemformat angka/tanggal berbasis `Intl` (`id-ID` / `en-US`). |

---

## Metrik Build & Rendering Saat Ini

Pengukuran dilakukan langsung melalui `npm run build` (`vite v8.4.4` / bundler Rolldown, `1.709` modul, `~0,71 s`) dan pengujian unit `npm test`.

| Metrik | Nilai Saat Ini | Keterangan |
| --- | ---: | --- |
| Unit test | **`50 / 50`** | 8 file pengujian (`npm test`) |
| *Draw calls* (*Sol Overview*) | **`~51`** (`Medium` / `High`), **`~50`** (`Low`) | `selectionRing` dan orbit bulan tak aktif disembunyikan |
| `dist/index.html` | `5,72 kB` (`1,93 kB` gz) | Termasuk metadata SEO/GEO, JSON-LD, & tautan ikon |
| CSS (`dist/assets/*.css`) | `42,55 kB` (`7,97 kB` gz) | Tailwind CSS 4 |
| Chunk aplikasi (`index-*.js`) | `334,33 kB` (`85,02 kB` gz) | Kode aplikasi utama |
| Chunk React (`react-vendor-*.js`) | `424,90 kB` (`129,00 kB` gz) | `react` & `react-dom` terpisah |
| Chunk Three.js (`three-addons-*.js`) | `600,06 kB` (`146,76 kB` gz) | Bundler menggabungkan `three-core` ke `three-addons` |
| **Total JS** | **`1.359,29 kB`** (`360,78 kB` gz) | Seluruh modul aplikasi, VFX, edukasi, dan audio |

> **Target frame rate**: pengujian ≥ 60 FPS pada GPU terintegrasi dengan preset `Medium` (tanpa *bloom*) direkomendasikan diukur langsung melalui DevTools *Performance* pada perangkat keras target pengguna.
