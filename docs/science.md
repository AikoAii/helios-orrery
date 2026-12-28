# Model Ilmiah & Sumber Data

Dokumen ini menjelaskan model matematika orbit, definisi pita Zona Layak Huni (**Kopparapu et al., 2013/2014**), katalog sumber resmi di `src/data/systems/references.ts`, serta asumsi dan catatan pembaruan referensi.

---

## Model Matematika (`src/simulation/orbitalMath.ts`)

1. **Persamaan Kepler (Newton-Raphson)**
   $$M = E - e \sin E$$
   Diselesaikan dengan fungsi `solveKepler(meanAnomalyRad, eccentricity)` pada rentang $e \in [0, 0{,}98)$, ambang konvergensi `1e-9`, dan maksimum 16 iterasi.
2. **Kecepatan Orbit (*vis-viva*)**
   $$v = v_{\oplus} \sqrt{M_{\star} \left(\frac{2}{r} - \frac{1}{a}\right)}$$
   Dinyatakan dalam `km/s` menggunakan kecepatan orbit rata-rata Bumi `29,7846918 km/s` serta jarak $r$ dan sumbu semi-mayor $a$ dalam **AU**.
3. **Geometri Transit & Okultasi Analitik**
   Menghitung parameter tumbukan ($b$), jarak sudut simpul (*ascending* / *descending node*), serta status kesejajaran terhadap garis pandang ekliptika pengamat (+Z) secara analitik tanpa *shadow map*.
4. **Lompat Peristiwa *Perihelion* / *Aphelion***
   Dihitung secara analitik menuju anomali rata-rata $M = 0$ (*perihelion*) atau $M = \pi$ (*aphelion*) terdekat di masa depan, dengan penanganan aman untuk orbit hampir lingkaran ($e \approx 0$).
5. **Rotasi Aksial Deterministik**
   Dihitung murni dari `epochDays` dan `rotationPeriodHours` lewat `computeDeterministicAxialAngleRad` (`src/three/qualityPresets.ts`), sehingga orientasi rotasi tetap konsisten saat jeda, putar balik, maupun lompat tanggal. Arah negatif dipertahankan untuk rotasi *retrograde* (misalnya **Venus** dan **Uranus**).
6. **Linimasa Misi & Pemisahan Periode Bulan**
   `src/simulation/missionTimeline.ts` memetakan fase 19 misi luar angkasa unik (`pre-launch`, `launch`, `cruise`, `flyby`, `orbit`, `extended`, `completed`), sementara data bulan memisahkan `orbitalPeriodDays` (fisika) dari `visualOrbitPeriodDays` (laju animasi 3D).

---

## Zona Layak Huni — Kopparapu et al. (2013/2014)

Batas fluks efektif ($S_{\text{eff}}$) dihitung relatif terhadap suhu referensi Matahari $T_{\odot} = 5.780\text{ K}$ ($T_{\star} = T_{\text{eff}} - 5.780$) dengan polinomial derajat 4:

$$S_{\text{eff}} = S_{\text{eff},\odot} + a T_{\star} + b T_{\star}^2 + c T_{\star}^3 + d T_{\star}^4, \qquad d = \sqrt{\frac{L / L_{\odot}}{S_{\text{eff}}}}$$

- **Domain valid suhu**: `2.600 K ≤ T_eff ≤ 7.200 K` (bintang di luar rentang di-*clamp* dengan penanda `wasClamped: true`).
- **Mode bawaan**: **`conservative`** (*Runaway Greenhouse* – *Maximum Greenhouse*).
- **Mode alternatif**: **`optimistic`** (*Recent Venus* – *Early Mars*), dapat diaktifkan melalui menu **`Edukasi`** atau parameter URL `?hz=optimistic`.

### Koefisien Polinomial

| Batas | $S_{\text{eff},\odot}$ | $a$ | $b$ | $c$ | $d$ |
| --- | ---: | ---: | ---: | ---: | ---: |
| `recentVenus` (Optimistis dalam) | `1.7763` | `1.4336e-4` | `3.3954e-8` | `-7.6364e-12` | `-1.1950e-15` |
| `runawayGreenhouse` (Konservatif dalam) | `1.1072` | `1.3322e-4` | `1.5800e-8` | `-8.3080e-12` | `-1.9313e-15` |
| `maximumGreenhouse` (Konservatif luar) | `0.3507` | `5.9578e-5` | `1.6707e-9` | `-3.0058e-12` | `-5.1925e-16` |
| `earlyMars` (Optimistis luar) | `0.3207` | `5.5479e-5` | `1.5258e-9` | `-2.8740e-12` | `-5.0116e-16` |

### Ringkasan 6 Sistem Bintang

| Sistem | Kelas | $T_{\text{eff}}$ | $L / L_{\odot}$ | $M / M_{\odot}$ | Planet | HZ Konservatif (AU) | HZ Optimistis (AU) | *Clamped*? |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **Sun** (`solar-system`) | `G2V` | `5.778 K` | `1` | `1` | `8` | `0,9505 – 1,6889` | `0,7504 – 1,7661` | Tidak |
| **TRAPPIST-1** (`trappist-1`) | `M8V` | `2.566 K` | `0,000553` | `0,0898` | `7` | `0,0246 – 0,0499` | `0,0176 – 0,0525` | **Ya (`2.600 K`)** |
| **Kepler-186** (`kepler-186`) | `M1V` | `3.755 K` | `0,055` | `0,544` | `5` | `0,2421 – 0,4661` | `0,1816 – 0,4890` | Tidak |
| **Proxima Centauri** (`proxima-centauri`) | `M5.5Ve` | `3.042 K` | `0,00155` | `0,1221` | `3` | `0,0410 – 0,0816` | `0,0300 – 0,0857` | Tidak |
| **LHS 1140** (`lhs-1140`) | `M4.5V` | `3.096 K` | `0,0038` | `0,184` | `3` | `0,0641 – 0,1274` | `0,0470 – 0,1338` | Tidak |
| **HD 110067** (`hd-110067`) | `K0V` | `5.266 K` | `0,43` | `0,8` | `6` | `0,6418 – 1,1576` | `0,5011 – 1,2116` | Tidak |

Total katalog: **6 sistem bintang**, **32 planet** (30 terkonfirmasi, 2 kandidat diperdebatkan), **8 bulan termodelkan**, dan **19 misi unik**.

---

## Sumber Referensi Resmi (`verifiedDate: 2026-12-20`)

Seluruh 17 referensi berikut tercatat langsung pada objek sumber di `src/data/systems/references.ts`:

| # | Sumber | Tahun | URL / DOI Kanonik |
| --- | --- | :---: | --- |
| 1 | NASA NSSDCA Planetary Fact Sheet | 2026 | <https://nssdc.gsfc.nasa.gov/planetary/factsheet/> |
| 2 | NASA JPL Solar System Dynamics | 2026 | <https://ssd.jpl.nasa.gov/> |
| 3 | NASA Exoplanet Archive | 2026 | <https://exoplanetarchive.ipac.caltech.edu/> |
| 4 | SIMBAD Astronomical Database (CDS) | 2026 | <https://simbad.cds.unistra.fr/> |
| 5 | Agol et al. (2021), *PSJ* | 2021 | <https://doi.org/10.3847/PSJ/abd022> |
| 6 | Greene et al. (2023), *Nature* (JWST) | 2023 | <https://doi.org/10.1038/s41586-023-05951-7> |
| 7 | Zieba et al. (2023), *Nature* (JWST) | 2023 | <https://doi.org/10.1038/s41586-023-06232-z> |
| 8 | Quintana et al. (2014), *Science* | 2014 | <https://doi.org/10.1126/science.1249403> |
| 9 | Anglada-Escudé et al. (2016), *Nature* | 2016 | <https://doi.org/10.1038/nature19106> |
| 10 | Damasso et al. (2020), *Science Advances* | 2020 | <https://doi.org/10.1126/sciadv.aax7467> |
| 11 | Faria et al. (2022), *A&A* (VLT/ESPRESSO) | 2022 | <https://doi.org/10.1051/0004-6361/202142337> |
| 12 | Dittmann et al. (2017), *Nature* | 2017 | <https://doi.org/10.1038/nature22055> |
| 13 | Ment et al. (2019), *AJ* | 2019 | <https://doi.org/10.3847/1538-3881/aaf1b1> |
| 14 | Lillo-Box et al. (2020), *A&A* | 2020 | <https://doi.org/10.1051/0004-6361/202038922> |
| 15 | Cadieux et al. (2024), *ApJL* (Mass/Radius) | 2024 | <https://doi.org/10.3847/2041-8213/ad1691> |
| 16 | Cadieux et al. (2024), *ApJL* (JWST) | 2024 | <https://doi.org/10.3847/2041-8213/ad5204> |
| 17 | Luque et al. (2023), *Nature* | 2023 | <https://doi.org/10.1038/s41586-023-06692-3> |

---

## Keterbatasan & Pembaruan Referensi

- **Model Keplerian ideal**: posisi orbit dihitung dari model dua benda tanpa perturbasi N-benda, presesi, maupun nutasi, sehingga berbeda dari efemeris waktu nyata seperti JPL Horizons.
- **Skala visual non-linear**: radius bintang/planet dan jarak orbit dipetakan lewat fungsi *piecewise* atau mode `Log-AU` agar dapat dilihat bersamaan di satu layar. Gunakan *True Scale Overlay* dan *Compare Mode* untuk perbandingan proporsi sejati.
- **Kecepatan wahana pembanding**: `VOYAGER_1_SPEED_KMS = 17,0 km/s` menyatakan kecepatan jelajah (*cruise*), sedangkan `PARKER_PEAK_SPEED_KMS = 192,0 km/s` adalah **kecepatan puncak saat perihelion dekat Matahari**.
- **Status kandidat & batas atas massa**:
  - **`Proxima c`** dan **`LHS 1140 d`** ditandai eksplisit sebagai `candidate` (*disputed / unconfirmed*); radius `LHS 1140 d` bersifat ilustratif karena tidak transit.
  - **`HD 110067 c`, `e`, dan `g`** ditandai `massStatus: 'estimated'` karena nilai massanya merepresentasikan batas atas 3σ terpublikasi (Luque et al., 2023).
- **Aproksimasi *Equinox / Solstice***: tombol preset musim merupakan aproksimasi terhadap model Keplerian.
- **Catatan pemeliharaan katalog**:
  - Konsistensi keempat koefisien Kopparapu terhadap satu tabel referensi tunggal (erratum 2013 vs revisi 2014) ditinjau saat memperbarui parameter bintang.
  - Angka jumlah satelit alami Jupiter dan Saturnus disinkronkan secara berkala mengikuti tabel resmi NASA JPL SSD.
  - `BASE_EPOCH_MS` (`2026-12-20T00:00:00Z`) dan rentang tanggal URL (`1900-01-01` s.d. `2200-01-01` UTC) dapat diperbarui saat beralih ke epoch standar baru.
