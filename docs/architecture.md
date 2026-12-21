# Arsitektur & Performa

Dokumen ini merangkum prinsip desain, aliran data, modul inti, dan perbandingan metrik build serta *draw call* Helios Orrery.

---

## Prinsip Desain

- **Client-side only & zero external media**: seluruh geometri, tekstur (planet, lampu kota sisi malam Bumi, Bima Sakti, korona), shader, dan suara disintesis di browser tanpa aset gambar/audio eksternal maupun backend.
- **Isolasi render ketat**: telemetri real-time (~130 ms) dikelola di luar state `App` induk sehingga komponen berat (`ControlDock` ber-`React.memo`, ≤ 4 baris) tidak ikut re-render setiap tick.
- **Bebas efek UI berat**: tidak menggunakan `backdrop-filter`, `backdrop-blur`, maupun `animate-pulse` agar beban kompositor tetap ringan di GPU terintegrasi dan perangkat mobile.
- **Degradasi aman**: fallback no-op saat `AudioContext` tidak tersedia, deteksi renderer perangkat lunak (`SwiftShader`/`llvmpipe`) otomatis ke preset `Low`, dan sanitasi ketat terhadap *URL query params* maupun `localStorage`.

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
| **`OrreryEngine`** | `src/three/OrreryEngine.ts` | Loop `requestAnimationFrame`, pacing software WebGL, `visible = false` pada `selectionRing` dan orbit bulan tak aktif, transisi warp (menghormati `reduceMotion`), serta `captureFrame()` yang menyalin `renderActivePath()` secara sinkron ke `<canvas>` 2D sementara sebelum watermark dan `toBlob('image/png')`. |
| **`qualityPresets`** | `src/three/qualityPresets.ts` | Resolusi tier `'auto' \| 'low' \| 'medium' \| 'high'`. Software GL → `low` (`256 px`, `900` bintang, `0` debu); GPU terintegrasi/mobile/tak dikenal → `medium` (`512 px`, `2.000` bintang, `280` debu, tanpa bloom); GPU diskrit desktop → `high` (`1.024 px`, `3.200` bintang, `520` debu, *selective bloom*). Juga memuat `computeOrbitalWakeFade` dan `computeDeterministicAxialAngleRad`. |
| **`textures`** | `src/three/textures.ts` | Cache tekstur prosedural berbasis kunci `${bodyId}:${resolution}:${variant}`. Tekstur `:global:` dipertahankan lintas perubahan preset resolusi, sementara entri lama dibersihkan via `disposeTexturesNotMatchingResolution` / `disposeAllCachedTextures`. |
| **`shaders`** | `src/three/shaders.ts` | Shader GLSL kustom untuk korona bintang, atmosfer Fresnel, pita Bima Sakti, dan debu ekliptika (`fog: false` untuk mencegah error `uniforms.fogColor is undefined` saat *scene fog* tidak aktif). |
| **`labelLayout`** | `src/utils/labelLayout.ts` | Tata letak label anti-tabrakan dengan peredaman *anti-jitter*, pengurutan agar *leader lines* tidak bersilangan, serta penyembunyian label bulan pada tampilan *Overview*. |
| **`urlState`** | `src/utils/urlState.ts` | Serialisasi dan sanitasi parameter URL `?sys=&body=&lang=&epoch=&hz=&orbits=&labels=` dengan batas tanggal `[1900-01-01, 2200-01-01]` UTC dan *fallback* aman untuk nilai tak valid. |
| **`AudioEngine`** | `src/audio/AudioEngine.ts` | `AudioContext` *lazy* (hanya dibuat saat interaksi unmute pertama), selalu `muted: true` saat sesi dimuat, `DynamicsCompressorNode` (`threshold -12 dB`, `knee 18`, `ratio 8`), *ramping* `setTargetAtTime` / `linearRampToValueAtTime`, `visibilitychange` auto-suspend, dan *cooldown* peristiwa *apside*. |
| **`i18n`** | `src/i18n/` | Provider & kamus dwibahasa `id` / `en` bertipe aman tanpa library pihak ketiga, sinkronisasi otomatis ke `<html lang>`, `<title>`, dan `<meta name="description">`, serta pemformat angka/tanggal berbasis `Intl` (`id-ID` / `en-US`). |

---

## Metrik Build & Performa

Pengukuran build dilakukan langsung via `npm run build` (`vite v8.4.4` / bundle Rolldown, `1.709` modul, waktu build `751 ms`).

| Metrik | Baseline Phase 0 | Final v2.0.0 | Catatan |
| --- | ---: | ---: | --- |
| Unit test lulus | `9 / 9` | **`50 / 50`** | 8 file test (`npm test`) |
| *Draw calls* (*Sol Overview*) | `64` | **`~51`** (`Medium`/`High`), **`~50`** (`Low`) | `-8` ring tak aktif, `-8` orbit bulan tersembunyi, `+1` Bima Sakti, `+1` lampu kota Bumi, `+1` debu (`0` di `Low`) |
| `dist/index.html` | `1,42 kB` (`0,59 kB` gz) | `1,58 kB` (`0,64 kB` gz) | + meta & konfigurasi font |
| CSS (`dist/assets/*.css`) | `24,93 kB` (`5,65 kB` gz) | `43,31 kB` (`8,05 kB` gz) | + UI edukasi, telemetri, audio, responsif |
| Chunk aplikasi (`index-*.js`) | — | `334,33 kB` (`85,02 kB` gz) | Kode aplikasi utama |
| Chunk React (`react-vendor-*.js`) | — | `424,90 kB` (`129,00 kB` gz) | `react` & `react-dom` terpisah |
| Chunk Three.js (`three-addons-*.js`) | — | `600,06 kB` (`146,76 kB` gz) | Rolldown menggabungkan `three-core` ke `three-addons` |
| **Total JS** | `1.096,48 kB` (`296,60 kB` gz) | **`1.359,29 kB`** (`360,78 kB` gz) | Mencakup seluruh fitur Phase 1–6 |

> **Catatan target FPS**: target **≥ 60 FPS** pada GPU terintegrasi dengan preset `Medium` (tanpa *bloom*) harus diverifikasi langsung pada perangkat keras pengguna masing-masing melalui DevTools *Performance*, karena lingkungan build otomatis menggunakan renderer perangkat lunak.
