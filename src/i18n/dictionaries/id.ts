import type { TranslationDictionary } from '../types';

export const id: TranslationDictionary = {
  meta: {
    title: 'Helios Orrery — Atlas Tata Surya & Eksoplanet 3D',
    description:
      'Orrery orbit Tata Surya dan eksoplanet 3D interaktif dengan kontrol skala waktu, transisi kamera fokus planet yang mulus, dan kartu telemetri Keplerian langsung.',
  },
  language: {
    switchLabel: 'Bahasa',
    switchToId: 'Ganti bahasa ke Indonesia',
    switchToEn: 'Ganti bahasa ke Inggris',
  },
  header: {
    overviewHint: 'Seret untuk mengorbit · Gulir untuk zoom · Klik dunia mana pun untuk telemetri',
    epochLabel: 'Tanggal epoch simulasi',
  },
  contextLost: {
    title: 'Konteks grafis dijeda',
    message:
      'Perender 3D kehilangan konteks WebGL untuk sementara. Muat ulang halaman untuk memulihkan orrery interaktif.',
  },
  dock: {
    showControls: 'Tampilkan kontrol',
    hideControls: 'Sembunyikan kontrol',
    showControlsAria: 'Tampilkan kontrol orrery',
    hideControlsAria: 'Sembunyikan kontrol orrery',
    starSystemsAria: 'Sistem bintang',
    focusBodyAria: 'Fokus ke benda langit',
    orbits: 'Orbit',
    orbitsAria: 'Tampilkan atau sembunyikan jalur orbit',
    labels: 'Label',
    labelsAria: 'Tampilkan atau sembunyikan label benda langit',
    habitableZone: 'Zona Layak Huni',
    habitableZoneShort: 'HZ',
    habitableZoneAria: 'Tampilkan atau sembunyikan pita Zona Layak Huni',
    overview: 'Ikhtisar',
    play: 'Putar',
    pause: 'Jeda',
    playAria: 'Putar simulasi',
    pauseAria: 'Jeda simulasi',
    reverseAriaForward: 'Kembalikan ke arah waktu maju',
    reverseAriaReverse: 'Balik arah waktu orbit',
    reverseTitle: 'Balik arah waktu',
    resetEpochAria: 'Atur ulang epoch ke 2026-12-20',
    resetEpochTitle: 'Reset epoch',
    timeScale: 'Skala waktu',
    timeScaleAria: 'Slider skala waktu simulasi',
    speedPresetAria: (mult: string) => `Atur pengali kecepatan simulasi ke ${mult}×`,
  },
  telemetry: {
    cardAria: 'Kartu telemetri orbit',
    planetCardAria: (name: string) => `Telemetri orbit untuk ${name}`,
    prevBodyAria: 'Fokus ke benda langit sebelumnya',
    nextBodyAria: 'Fokus ke benda langit berikutnya',
    closeAria: 'Tutup kartu telemetri',
    overviewAria: 'Kembali ke ikhtisar sistem',
    hostStar: 'Bintang induk',
    stellarMass: 'Massa bintang',
    radius: 'Radius',
    luminosity: 'Luminositas',
    effectiveTemp: 'Suhu efektif',
    hzInnerEdge: 'Batas dalam HZ',
    hzOuterEdge: 'Batas luar HZ',
    constellation: 'Rasi bintang',
    modeledPlanets: 'planet dimodelkan',
    radialDistance: 'Jarak radial',
    orbitalSpeed: 'Kecepatan orbit',
    orbitalPhase: 'Fase orbit dari periapsis',
    semiMajorAxis: 'Sumbu Semi-Mayor',
    eccentricity: 'Eksentrisitas Orbit',
    orbitalPeriod: 'Periode orbit',
    inclination: 'Inklinasi',
    radiusMass: 'Radius / massa',
    equilibriumTemp: 'Suhu kesetimbangan',
    tiltLabel: 'kemiringan',
    modeledMoons: 'Bulan dimodelkan',
    units: {
      au: 'SA',
      kmS: 'km/d',
      yr: 'thn',
      days: 'hari',
      lightSec: 'det-c',
      lightMin: 'mnt-c',
      kelvin: 'K',
      celsius: '°C',
      solarMass: 'M☉',
      solarRadius: 'R☉',
      solarLuminosity: 'L☉',
      earthRadius: 'R⊕',
      earthMass: 'M⊕',
      deg: '°',
    },
    habitability: {
      habitable: 'Zona Layak Huni',
      'inner-edge': 'Tepi dalam Zona Layak Huni',
      'outer-edge': 'Tepi luar Zona Layak Huni',
      'too-hot': 'Lebih dekat dari HZ',
      'too-cold': 'Lebih jauh dari HZ',
    },
  },
  timeScale: {
    paused: 'Dijeda',
    secPerSec: 'd/d',
    hrPerSec: 'jam/d',
    dayPerSec: 'hari/d',
    yrPerSec: 'thn/d',
  },
  catalog: {
    systems: {
      'solar-system': {
        name: 'Tata Surya',
        shortName: 'Sol',
        constellation: 'Sistem Asal',
        distanceLabel: '0 tc',
        description:
          'Bintang deret utama tipe G yang menaungi empat planet kebumian dalam, sabuk asteroid utama, dua raksasa gas, dan dua raksasa es luar.',
      },
      'trappist-1': {
        name: 'Sistem TRAPPIST-1',
        shortName: 'TRAPPIST-1',
        constellation: 'Aquarius',
        distanceLabel: '40,66 tc',
        description:
          'Katai merah ultra-dingin dengan tujuh planet kebumian seukuran Bumi dalam resonansi orbit Laplace — tiga di antaranya berada di Zona Layak Huni.',
      },
      'kepler-186': {
        name: 'Sistem Kepler-186',
        shortName: 'Kepler-186',
        constellation: 'Cygnus',
        distanceLabel: '582 tc',
        description:
          'Sistem katai merah M1V yang terkenal karena Kepler-186f — planet seukuran Bumi pertama yang tervalidasi di Zona Layak Huni bintang lain.',
      },
      'proxima-centauri': {
        name: 'Proxima Centauri',
        shortName: 'Proxima',
        constellation: 'Centaurus',
        distanceLabel: '4,25 tc',
        description:
          'Bintang terdekat dari Tata Surya kita, menaungi planet sub-Bumi di orbit dalam, dunia berbatu beriklim sedang Proxima b, dan kandidat raksasa luar Proxima c.',
      },
    },
    stars: {
      sol: {
        name: 'Matahari',
        summary:
          'Bintang katai kuning yang menyumbang 99,86% massa Tata Surya, memancarkan energi melalui fusi hidrogen proton-proton di intinya.',
      },
      'trappist-1-star': {
        name: 'TRAPPIST-1',
        summary:
          'Katai merah ultra-dingin M8V yang hanya sedikit lebih besar dari Jupiter, memancarkan cahaya merah tua–inframerah selama triliun tahun.',
      },
      'kepler-186-star': {
        name: 'Kepler-186',
        summary:
          'Katai merah-jingga sejuk dengan massa dan ukuran sekitar setengah Matahari, memancarkan cahaya kuning tua yang lebih hangat dibanding katai ultra-dingin.',
      },
      'proxima-star': {
        name: 'Proxima Centauri',
        summary:
          'Katai merah aktif suar berjarak 4,25 tahun cahaya yang terikat secara gravitasi dengan pasangan bintang ganda Alpha Centauri A dan B.',
      },
    },
    planets: {
      mercury: {
        name: 'Merkurius',
        shortName: 'Merkurius',
        classification: 'Planet Kebumian',
        summary:
          'Planet terkecil dan terdalam dengan orbit utama paling lonjong di Tata Surya serta perbedaan suhu siang–malam yang ekstrem.',
        discovery: 'Dikenal sejak zaman kuno',
        notable: 'Resonansi rotasi-orbit 3:2 dan inti besi mencapai ~85% radiusnya',
      },
      venus: {
        name: 'Venus',
        shortName: 'Venus',
        classification: 'Planet Kebumian',
        summary:
          'Diselimuti awan asam sulfat dengan atmosfer CO₂ tebal yang memicu efek rumah kaca tak terkendali, membuatnya lebih panas daripada Merkurius.',
        discovery: 'Dikenal sejak zaman kuno',
        notable: 'Rotasi mundur (retrograde) yang lebih lambat dari satu tahun orbitnya',
      },
      earth: {
        name: 'Bumi',
        shortName: 'Bumi',
        classification: 'Dunia Samudra Kebumian',
        summary:
          'Dunia acuan di dalam Zona Layak Huni konservatif dengan samudra air cair yang stabil dan lempeng tektonik yang aktif.',
        discovery: 'Planet acuan',
        notable: 'Medan magnet global dan satelit alami besar yang menstabilkan sumbu rotasi',
      },
      mars: {
        name: 'Mars',
        shortName: 'Mars',
        classification: 'Planet Kebumian',
        summary:
          'Planet gurun dingin yang memiliki Olympus Mons, Valles Marineris, tudung es CO₂ musiman, dan jejak delta sungai purba.',
        discovery: 'Dikenal sejak zaman kuno',
        notable: 'Memiliki gunung berapi tertinggi dan ngarai terdalam di Tata Surya',
      },
      jupiter: {
        name: 'Jupiter',
        shortName: 'Jupiter',
        classification: 'Raksasa Gas',
        summary:
          'Planet terbesar di Tata Surya dengan pita awan amonia, badai antisiklon, dan bagian dalam hidrogen metalik cair yang sangat luas.',
        discovery: 'Dikenal sejak zaman kuno',
        notable: 'Bintik Merah Besar lebih lebar dari Bumi; 95 bulan terkonfirmasi',
      },
      saturn: {
        name: 'Saturnus',
        shortName: 'Saturnus',
        classification: 'Raksasa Gas Bercincin',
        summary:
          'Raksasa gas yang dilingkari sistem cincin es air berkilau sangat luas dan terbelah oleh Celah Cassini.',
        discovery: 'Dikenal sejak zaman kuno',
        notable: 'Massa jenis rata-rata lebih rendah dari air cair (0,687 g/cm³)',
      },
      uranus: {
        name: 'Uranus',
        shortName: 'Uranus',
        classification: 'Raksasa Es',
        summary:
          'Raksasa es biru kehijauan kaya metana yang berotasi hampir rebah, memicu musim panas dan musim dingin kutub sepanjang 42 tahun.',
        discovery: '1781 · William Herschel',
        notable: 'Kemiringan sumbu ekstrem 97,8° dan busur cincin tipis berwarna gelap',
      },
      neptune: {
        name: 'Neptunus',
        shortName: 'Neptunus',
        classification: 'Raksasa Es',
        summary:
          'Planet utama terluar yang disapu angin supersonik lebih dari 2.100 km/jam di atas lapisan awan metana biru pekat.',
        discovery: '1846 · Le Verrier / Galle',
        notable: 'Planet pertama yang ditemukan lewat prediksi matematika',
      },
      'trappist-1b': {
        name: 'TRAPPIST-1b',
        shortName: '1b',
        classification: 'Eksoplanet Berbatu',
        summary:
          'Dunia terdalam yang terkunci pasang surut di bawah radiasi bintang tinggi; pengamatan inframerah JWST mengindikasikan batuan basalt gelap terbuka.',
        discovery: '2016 · Gillon dkk.',
        notable: 'Satu tahun penuh selesai hanya dalam 36,3 jam Bumi',
      },
      'trappist-1c': {
        name: 'TRAPPIST-1c',
        shortName: '1c',
        classification: 'Eksoplanet Berbatu',
        summary:
          'Eksoplanet kebumian tanpa atmosfer atau beratmosfer sangat tipis yang menerima sedikit lebih banyak energi daripada Venus.',
        discovery: '2016 · Gillon dkk.',
        notable: 'Mendekati resonansi orbit 8:5 dengan TRAPPIST-1b',
      },
      'trappist-1d': {
        name: 'TRAPPIST-1d',
        shortName: '1d',
        classification: 'Sub-Bumi Beriklim Sedang',
        summary:
          'Planet sub-Bumi ringan di tepi dalam Zona Layak Huni yang hangat, dengan potensi samudra di zona senja (terminator).',
        discovery: '2016 · Gillon dkk.',
        notable: 'Planet bermassa paling kecil dari tujuh dunia TRAPPIST-1',
      },
      'trappist-1e': {
        name: 'TRAPPIST-1e',
        shortName: '1e',
        classification: 'Kebumian Layak Huni',
        summary:
          'Kandidat utama Zona Layak Huni dengan kepadatan kaya besi hampir identik dengan Bumi dan fluks bintang yang mendukung air cair di permukaan.',
        discovery: '2017 · Gillon dkk.',
        notable: 'Kepadatan interior paling mirip Bumi di dalam sistemnya',
      },
      'trappist-1f': {
        name: 'TRAPPIST-1f',
        shortName: '1f',
        classification: 'Dunia Samudra / Es',
        summary:
          'Eksoplanet kaya air di bagian sejuk Zona Layak Huni; efek rumah kaca tipis dapat menjaga lautan di sisi menghadap bintang tetap cair.',
        discovery: '2017 · Gillon dkk.',
        notable: 'Perkiraan fraksi volatil/air mencapai ~5% dari massa planet',
      },
      'trappist-1g': {
        name: 'TRAPPIST-1g',
        shortName: '1g',
        classification: 'Super-Bumi Dingin',
        summary:
          'Planet terbesar di keluarga TRAPPIST-1, beredar di perbatasan luar Zona Layak Huni dengan lapisan es global yang tebal.',
        discovery: '2017 · Gillon dkk.',
        notable: 'Massanya 32% lebih besar dari Bumi dalam orbit 12,35 hari',
      },
      'trappist-1h': {
        name: 'TRAPPIST-1h',
        shortName: '1h',
        classification: 'Kebumian Beku',
        summary:
          'Dunia bola salju di orbit terluar yang menerima intensitas cahaya kira-kira setara dengan Ceres di Tata Surya kita.',
        discovery: '2017 · Gillon dkk.',
        notable: 'Menutup rantai resonansi orbit eksoplanet terpanjang yang diketahui',
      },
      'kepler-186b': {
        name: 'Kepler-186b',
        shortName: '186b',
        classification: 'Kebumian Panas',
        summary:
          'Dunia berbatu dalam yang membara, mengorbit lebih dekat ke Kepler-186 dibanding jarak Merkurius ke Matahari.',
        discovery: '2014 · Quintana dkk.',
        notable: 'Planet pertama dari empat dunia dalam yang tersusun rapat',
      },
      'kepler-186c': {
        name: 'Kepler-186c',
        shortName: '186c',
        classification: 'Super-Bumi Panas',
        summary:
          'Super-Bumi berbatu padat di bawah radiasi bintang kuat dengan periode orbit 7,3 hari.',
        discovery: '2014 · Quintana dkk.',
        notable: '25% lebih lebar dari Bumi dengan massa sekitar ~2× Bumi',
      },
      'kepler-186d': {
        name: 'Kepler-186d',
        shortName: '186d',
        classification: 'Super-Bumi Hangat',
        summary:
          'Anggota terbesar di sistem ini, kemungkinan diselimuti atmosfer rumah kaca tebal yang kaya uap air.',
        discovery: '2014 · Quintana dkk.',
        notable: 'Berada tepat di dekat batas transisi planet berbatu ke kaya volatil',
      },
      'kepler-186e': {
        name: 'Kepler-186e',
        shortName: '186e',
        classification: 'Kebumian Hangat',
        summary:
          'Planet terluar dari kuartet dalam yang rapat sebelum celah orbit lebar menuju Kepler-186f.',
        discovery: '2014 · Quintana dkk.',
        notable: 'Celah lebar di luar 186e mengisyaratkan kemungkinan planet tersembunyi',
      },
      'kepler-186f': {
        name: 'Kepler-186f',
        shortName: '186f',
        classification: 'Kebumian Layak Huni',
        summary:
          'Eksoplanet bersejarah seukuran Bumi di bagian luar Zona Layak Huni; flora fotosintesis di sana mungkin berwarna merah-jingga gelap di bawah cahaya katai merah.',
        discovery: '2014 · Quintana dkk.',
        notable: 'Planet seukuran Bumi pertama yang tervalidasi di Zona Layak Huni bintang lain',
      },
      'proxima-d': {
        name: 'Proxima d',
        shortName: 'd',
        classification: 'Kandidat Sub-Bumi',
        summary:
          'Salah satu eksoplanet paling ringan yang pernah terdeteksi lewat metode kecepatan radial, mengorbit dekat ambang hangat dalam Proxima.',
        discovery: '2022 · Faria dkk. (VLT)',
        notable: 'Massanya sekitar seperempat massa Bumi',
      },
      'proxima-b': {
        name: 'Proxima b',
        shortName: 'b',
        classification: 'Kebumian Layak Huni',
        summary:
          'Eksoplanet terdekat dari Bumi, menerima 65% iradiasi surya Bumi meski mengorbit 20× lebih dekat ke bintang katai merahnya.',
        discovery: '2016 · Anglada-Escudé dkk.',
        notable: 'Sering terpapar suar bintang raksasa (superflare) dari Proxima Centauri',
      },
      'proxima-c': {
        name: 'Proxima c',
        shortName: 'c',
        classification: 'Super-Bumi Dingin (Kandidat)',
        summary:
          'Kandidat super-Bumi / mini-Neptunus dingin dengan periode orbit 5,3 tahun di luar garis salju Proxima.',
        discovery: '2020 · Damasso dkk.',
        notable: 'Pencitraan langsung mengisyaratkan kemungkinan sistem cincin yang luas',
      },
    },
    moons: {
      moon: { name: 'Bulan' },
      phobos: { name: 'Phobos' },
      io: { name: 'Io' },
      europa: { name: 'Europa' },
      ganymede: { name: 'Ganymede' },
      callisto: { name: 'Callisto' },
      titan: { name: 'Titan' },
      triton: { name: 'Triton' },
    },
  },
};
