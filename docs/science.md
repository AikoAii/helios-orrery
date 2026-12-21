# Model Ilmiah & Sumber Data

Dokumen ini menjelaskan model matematika orbit, definisi pita Zona Layak Huni (**Kopparapu et al., 2013/2014**), katalog sumber resmi yang tercatat di `src/data/starSystems.ts`, serta keterbatasan visual dan daftar verifikasi manual.

---

## Model Matematika (`src/simulation/orbitalMath.ts`)

1. **Persamaan Kepler (Newton-Raphson)**
   $$M = E - e \sin E$$
   Diselesaikan dengan fungsi `solveKepler(meanAnomalyRad, eccentricity)` dengan batas $e \in [0, 0{,}98)$, ambang konvergensi `1e-9`, dan maksimum 16 iterasi.
2. **Kecepatan Orbit (*vis-viva*)**
   $$v = v_{\oplus} \sqrt{M_{\star} \left(\frac{2}{r} - \frac{1}{a}\right)}$$
   Dinyatakan dalam `km/s` menggunakan kecepatan orbit rata-rata Bumi `29,7846918 km/s` serta jarak $r$ dan sumbu semi-mayor $a$ dalam **AU**.
3. **Lompat Peristiwa *Perihelion* / *Aphelion***
   Dihitung secara analitik menuju anomali rata-rata $M = 0$ (*perihelion*) atau $M = \pi$ (*aphelion*) terdekat di masa depan, termasuk penanganan aman untuk orbit hampir lingkaran ($e \approx 0$).
4. **Rotasi Aksial Deterministik**
   Dihitung murni dari `epochDays` dan `rotationPeriodHours` lewat `computeDeterministicAxialAngleRad` (`src/three/qualityPresets.ts`), sehingga posisi rotasi konsisten saat jeda, putar balik, maupun lompat tanggal. Tanda negatif dipertahankan untuk rotasi *retrograde* (misalnya **Venus** dan **Uranus**), dengan kompresi periode sangat lambat (batas atas 14 hari visual) agar gerak tetap terbaca.
5. **Pemisahan Periode Bulan Fisika vs Visual**
   Data bulan di `src/data/starSystems.ts` memisahkan `orbitalPeriodDays` (nilai fisika untuk telemetri) dari `visualOrbitPeriodDays` (laju animasi 3D agar tidak berkedip pada skala waktu tinggi).

---

## Zona Layak Huni — Kopparapu et al. (2013/2014)

Batas fluks efektif ($S_{\text{eff}}$) dihitung relatif terhadap suhu referensi Matahari $T_{\odot} = 5.780\text{ K}$ ($T_{\star} = T_{\text{eff}} - 5.780$) dengan polinomial derajat 4:

$$S_{\text{eff}} = S_{\text{eff},\odot} + a T_{\star} + b T_{\star}^2 + c T_{\star}^3 + d T_{\star}^4, \qquad d = \sqrt{\frac{L / L_{\odot}}{S_{\text{eff}}}}$$

- **Domain valid suhu**: `2.600 K ≤ T_eff ≤ 7.200 K` (bintang di luar rentang di-*clamp* dengan penanda `wasClamped: true`).
- **Mode bawaan**: **`conservative`** (*Runaway Greenhouse* – *Maximum Greenhouse*).
- **Mode alternatif**: **`optimistic`** (*Recent Venus* – *Early Mars*), dapat diaktifkan lewat menu **`Edukasi`** atau parameter URL `?hz=optimistic`.

### Koefisien Polinomial di Kode

| Batas | $S_{\text{eff},\odot}$ | $a$ | $b$ | $c$ | $d$ |
| --- | ---: | ---: | ---: | ---: | ---: |
| `recentVenus` (Optimistis dalam) | `1.7763` | `1.4336e-4` | `3.3954e-8` | `-7.6364e-12` | `-1.1950e-15` |
| `runawayGreenhouse` (Konservatif dalam) | `1.1072` | `1.3322e-4` | `1.5800e-8` | `-8.3080e-12` | `-1.9313e-15` |
| `maximumGreenhouse` (Konservatif luar) | `0.3507` | `5.9578e-5` | `1.6707e-9` | `-3.0058e-12` | `-5.1925e-16` |
| `earlyMars` (Optimistis luar) | `0.3207` | `5.5479e-5` | `1.5258e-9` | `-2.8740e-12` | `-5.0116e-16` |

### Hasil Terverifikasi untuk 4 Sistem Bintang

| Sistem | Kelas | $T_{\text{eff}}$ | $L / L_{\odot}$ | $M / M_{\odot}$ | Planet | HZ Konservatif (AU) | HZ Optimistis (AU) | *Clamped*? |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **Sun** (`solar-system`) | `G2V` | `5.778 K` | `1` | `1` | `8` | `0,9505 – 1,6889` | `0,7504 – 1,7661` | Tidak |
| **TRAPPIST-1** (`trappist-1`) | `M8V` | `2.566 K` | `0,000553` | `0,0898` | `7` | `0,0246 – 0,0499` | `0,0176 – 0,0525` | **Ya (`2.600 K`)** |
| **Kepler-186** (`kepler-186`) | `M1V` | `3.755 K` | `0,055` | `0,544` | `5` | `0,2421 – 0,4661` | `0,1816 – 0,4890` | Tidak |
| **Proxima Centauri** (`proxima-centauri`) | `M5.5Ve` | `3.042 K` | `0,00155` | `0,1221` | `3` | `0,0410 – 0,0816` | `0,0300 – 0,0857` | Tidak |

Total katalog: **4 sistem bintang**, **23 planet**, **8 bulan termodelkan**, dan **17 misi unik**.

---

## Sumber Referensi Resmi (`verifiedDate: 2026-12-20`)

Seluruh referensi berikut dikutip langsung dari objek sumber di `src/data/starSystems.ts`:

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

---

## Keterbatasan & Daftar Cek Manual

- **Skala visual non-linear**: radius bintang/planet dan jarak orbit dipetakan lewat fungsi *piecewise* agar dapat dilihat bersamaan di satu layar. Gunakan *True Scale Overlay* untuk perbandingan proporsi sejati.
- **Kecepatan wahana pembanding**: `VOYAGER_1_SPEED_KMS = 17,0 km/s` merupakan kecepatan jelajah (*cruise*), sedangkan `PARKER_PEAK_SPEED_KMS = 192,0 km/s` adalah **kecepatan puncak saat perihelion dekat Matahari** — bukan kecepatan jelajah konstan antarbintang.
- **Status kandidat `Proxima c`**: ditandai sebagai `candidate` (*disputed / unconfirmed*); studi lanjutan masih memperdebatkan apakah sinyalnya berasal dari planet atau aktivitas bintang.
- **Aproksimasi *Equinox / Solstice***: tombol preset musim dihitung sebagai aproksimasi terhadap model orbit Keplerian tanpa koreksi presesi/nutasi maupun perturbasi benda banyak.
- **Daftar cek manual yang perlu diaudit berkala**:
  1. Memastikan keempat himpunan koefisien Kopparapu (`recentVenus`, `runawayGreenhouse`, `maximumGreenhouse`, `earlyMars`) berasal dari satu tabel konsisten (erratum 2013 vs revisi 2014).
  2. Memverifikasi ulang jumlah satelit terbaru Jupiter & Saturnus langsung pada halaman tabel satelit resmi NASA JPL SSD saat katalog diperbarui.
  3. Memastikan `BASE_EPOCH_MS` (`2026-12-20T00:00:00Z`) dan rentang sanitasi URL (`1900-01-01` s.d. `2200-01-01` UTC) selaras bila katalog beralih ke epoch standar baru.
