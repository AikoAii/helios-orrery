import type { TranslationDictionary } from '../types';

export const en: TranslationDictionary = {
  meta: {
    title: 'Helios Orrery — 3D Solar System & Exoplanet Atlas',
    description:
      'Interactive 3D solar system and exoplanet orbital orrery with adjustable time-scale playback, damped planet focus camera transitions, and live Keplerian telemetry cards.',
  },
  language: {
    switchLabel: 'Language',
    switchToId: 'Switch language to Indonesian',
    switchToEn: 'Switch language to English',
  },
  header: {
    overviewHint: 'Drag to orbit · Scroll to zoom · Click any world for telemetry',
    epochLabel: 'Simulation epoch date',
  },
  contextLost: {
    title: 'Graphics context paused',
    message:
      'The 3D renderer temporarily lost its WebGL context. Reload the page to restore the interactive orrery.',
  },
  dock: {
    showControls: 'Show controls',
    hideControls: 'Hide controls',
    showControlsAria: 'Show orrery controls',
    hideControlsAria: 'Hide orrery controls',
    starSystemsAria: 'Star systems',
    focusBodyAria: 'Focus celestial body',
    orbits: 'Orbits',
    orbitsAria: 'Toggle orbital paths',
    labels: 'Labels',
    labelsAria: 'Toggle body labels',
    habitableZone: 'Habitable zone',
    habitableZoneShort: 'HZ',
    habitableZoneAria: 'Toggle habitable zone band',
    overview: 'Overview',
    play: 'Play',
    pause: 'Pause',
    playAria: 'Play simulation',
    pauseAria: 'Pause simulation',
    reverseAriaForward: 'Switch to forward time',
    reverseAriaReverse: 'Reverse orbital time',
    reverseTitle: 'Reverse time direction',
    resetEpochAria: 'Reset epoch to 2026-12-20',
    resetEpochTitle: 'Reset epoch',
    timeScale: 'Time scale',
    timeScaleAria: 'Simulation time scale',
    speedPresetAria: (mult: string) => `Set simulation speed multiplier to ${mult}×`,
  },
  telemetry: {
    cardAria: 'Orbital telemetry card',
    planetCardAria: (name: string) => `Orbital telemetry for ${name}`,
    prevBodyAria: 'Focus previous body',
    nextBodyAria: 'Focus next body',
    closeAria: 'Close telemetry card',
    overviewAria: 'Return to system overview',
    hostStar: 'Host star',
    stellarMass: 'Stellar mass',
    radius: 'Radius',
    luminosity: 'Luminosity',
    effectiveTemp: 'Effective temp',
    hzInnerEdge: 'HZ inner edge',
    hzOuterEdge: 'HZ outer edge',
    constellation: 'Constellation',
    modeledPlanets: 'modeled planets',
    radialDistance: 'Radial distance',
    orbitalSpeed: 'Orbital speed',
    orbitalPhase: 'Orbital phase from periapsis',
    semiMajorAxis: 'Semi-major axis',
    eccentricity: 'Eccentricity',
    orbitalPeriod: 'Orbital period',
    inclination: 'Inclination',
    radiusMass: 'Radius / mass',
    equilibriumTemp: 'Equilibrium temp',
    tiltLabel: 'tilt',
    modeledMoons: 'Modeled moons',
    units: {
      au: 'AU',
      kmS: 'km/s',
      yr: 'yr',
      days: 'days',
      lightSec: 'lt-s',
      lightMin: 'lt-min',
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
      habitable: 'Habitable zone',
      'inner-edge': 'Inner HZ boundary',
      'outer-edge': 'Outer HZ boundary',
      'too-hot': 'Interior to HZ',
      'too-cold': 'Exterior to HZ',
    },
  },
  timeScale: {
    paused: 'Paused',
    secPerSec: 's/s',
    hrPerSec: 'hr/s',
    dayPerSec: 'd/s',
    yrPerSec: 'yr/s',
  },
  catalog: {
    systems: {
      'solar-system': {
        name: 'Solar System',
        shortName: 'Sol',
        constellation: 'Home System',
        distanceLabel: '0 ly',
        description:
          'G-type main-sequence star hosting four inner terrestrial planets, the main asteroid belt, two gas giants, and two outer ice giants.',
      },
      'trappist-1': {
        name: 'TRAPPIST-1 System',
        shortName: 'TRAPPIST-1',
        constellation: 'Aquarius',
        distanceLabel: '40.66 ly',
        description:
          'Ultra-cool red dwarf hosting seven tightly packed, Earth-sized terrestrial planets in Laplace orbital resonance — three inside the habitable zone.',
      },
      'kepler-186': {
        name: 'Kepler-186 System',
        shortName: 'Kepler-186',
        constellation: 'Cygnus',
        distanceLabel: '582 ly',
        description:
          'M1V red dwarf system famous for hosting Kepler-186f — the first validated Earth-sized planet discovered inside another star’s habitable zone.',
      },
      'proxima-centauri': {
        name: 'Proxima Centauri',
        shortName: 'Proxima',
        constellation: 'Centaurus',
        distanceLabel: '4.25 ly',
        description:
          'The closest known star to our Solar System, hosting a sub-Earth inner planet, the temperate rocky world Proxima b, and candidate outer giant Proxima c.',
      },
    },
    stars: {
      sol: {
        name: 'Sun',
        summary:
          'A yellow dwarf star containing 99.86% of the Solar System mass, radiating energy via core proton-proton hydrogen fusion.',
      },
      'trappist-1-star': {
        name: 'TRAPPIST-1',
        summary:
          'An ultra-cool M8V dwarf only slightly larger than Jupiter, radiating deep crimson-infrared light over a trillion-year lifespan.',
      },
      'kepler-186-star': {
        name: 'Kepler-186',
        summary:
          'A cool orange-red dwarf roughly half the mass and size of the Sun, emitting a warmer amber glow than ultra-cool dwarfs.',
      },
      'proxima-star': {
        name: 'Proxima Centauri',
        summary:
          'A flare-active red dwarf 4.25 light-years away, gravitationally bound to the binary pair Alpha Centauri A and B.',
      },
    },
    planets: {
      mercury: {
        name: 'Mercury',
        shortName: 'Mercury',
        classification: 'Terrestrial Planet',
        summary:
          'Smallest and innermost planet with the most eccentric major orbit in the Solar System and extreme day-night thermal swings.',
        discovery: 'Known since antiquity',
        notable: '3:2 spin-orbit resonance and iron core spanning ~85% of radius',
      },
      venus: {
        name: 'Venus',
        shortName: 'Venus',
        classification: 'Terrestrial Planet',
        summary:
          'Shrouded in sulfuric acid clouds with a dense CO2 atmosphere driving a runaway greenhouse effect hotter than Mercury.',
        discovery: 'Known since antiquity',
        notable: 'Retrograde rotation slower than its own orbital year',
      },
      earth: {
        name: 'Earth',
        shortName: 'Earth',
        classification: 'Terrestrial Ocean World',
        summary:
          'Reference terrestrial world orbiting inside the conservative habitable zone with persistent liquid water oceans and active plate tectonics.',
        discovery: 'Reference world',
        notable: 'Global magnetic field and stabilizing large natural satellite',
      },
      mars: {
        name: 'Mars',
        shortName: 'Mars',
        classification: 'Terrestrial Planet',
        summary:
          'Cold desert planet featuring Olympus Mons, Valles Marineris, seasonal CO2 polar caps, and ancient dried river deltas.',
        discovery: 'Known since antiquity',
        notable: 'Hosts the tallest volcano and deepest canyon in the Solar System',
      },
      jupiter: {
        name: 'Jupiter',
        shortName: 'Jupiter',
        classification: 'Gas Giant',
        summary:
          'Largest planet in the Solar System with banded ammonia clouds, anticyclonic storms, and a vast liquid metallic hydrogen interior.',
        discovery: 'Known since antiquity',
        notable: 'Great Red Spot storm larger than Earth; 95 confirmed moons',
      },
      saturn: {
        name: 'Saturn',
        shortName: 'Saturn',
        classification: 'Ringed Gas Giant',
        summary:
          'Gas giant encircled by an expansive system of crystalline water-ice rings separated by the Cassini Division.',
        discovery: 'Known since antiquity',
        notable: 'Mean density lower than liquid water (0.687 g/cm³)',
      },
      uranus: {
        name: 'Uranus',
        shortName: 'Uranus',
        classification: 'Ice Giant',
        summary:
          'Cyan methane-tinted ice giant rotating almost completely on its side, producing 42-year polar summers and winters.',
        discovery: '1781 · William Herschel',
        notable: 'Extreme 97.8° axial obliquity and faint dark ring arcs',
      },
      neptune: {
        name: 'Neptune',
        shortName: 'Neptune',
        classification: 'Ice Giant',
        summary:
          'Outermost major planet swept by supersonic winds exceeding 2,100 km/h across deep azure methane cloud decks.',
        discovery: '1846 · Le Verrier / Galle',
        notable: 'First planet discovered through mathematical prediction',
      },
      'trappist-1b': {
        name: 'TRAPPIST-1b',
        shortName: '1b',
        classification: 'Rocky Exoplanet',
        summary:
          'Innermost tidally locked world baked by intense stellar irradiance; JWST infrared photometry indicates bare dark basaltic rock.',
        discovery: '2016 · Gillon et al.',
        notable: 'Completes a full year in just 36.3 Earth hours',
      },
      'trappist-1c': {
        name: 'TRAPPIST-1c',
        shortName: '1c',
        classification: 'Rocky Exoplanet',
        summary:
          'Airless or ultra-thin-atmosphere terrestrial exoplanet receiving slightly more energy than Venus.',
        discovery: '2016 · Gillon et al.',
        notable: 'Near 8:5 orbital resonance with TRAPPIST-1b',
      },
      'trappist-1d': {
        name: 'TRAPPIST-1d',
        shortName: '1d',
        classification: 'Temperate Sub-Earth',
        summary:
          'Lightweight sub-Earth perched along the warm inner boundary of the habitable zone, potentially hosting terminator oceans.',
        discovery: '2016 · Gillon et al.',
        notable: 'Lowest mass planet among the seven TRAPPIST-1 worlds',
      },
      'trappist-1e': {
        name: 'TRAPPIST-1e',
        shortName: '1e',
        classification: 'Habitable Terrestrial',
        summary:
          'Prime habitable-zone candidate with an iron-rich density nearly identical to Earth and stellar flux supporting surface liquid water.',
        discovery: '2017 · Gillon et al.',
        notable: 'Highest Earth-similarity interior density in the system',
      },
      'trappist-1f': {
        name: 'TRAPPIST-1f',
        shortName: '1f',
        classification: 'Ocean / Ice World',
        summary:
          'Water-rich exoplanet inside the cooler habitable zone; a modest greenhouse atmosphere could keep substellar seas thawed.',
        discovery: '2017 · Gillon et al.',
        notable: 'Estimated volatile/water fraction up to ~5% of planetary mass',
      },
      'trappist-1g': {
        name: 'TRAPPIST-1g',
        shortName: '1g',
        classification: 'Cold Super-Earth',
        summary:
          'Largest planet in the TRAPPIST-1 family, cruising along the outer habitable frontier with thick global ice sheets.',
        discovery: '2017 · Gillon et al.',
        notable: 'Mass 32% greater than Earth in a 12.35-day orbit',
      },
      'trappist-1h': {
        name: 'TRAPPIST-1h',
        shortName: '1h',
        classification: 'Frozen Terrestrial',
        summary:
          'Distant snowball world receiving roughly the same sunlight intensity as Ceres in our own Solar System.',
        discovery: '2017 · Gillon et al.',
        notable: 'Completes the longest known chain of resonant exoplanets',
      },
      'kepler-186b': {
        name: 'Kepler-186b',
        shortName: '186b',
        classification: 'Hot Terrestrial',
        summary:
          'Scorching inner rocky world orbiting closer to Kepler-186 than Mercury orbits the Sun.',
        discovery: '2014 · Quintana et al.',
        notable: 'First of four tightly clustered inner planets',
      },
      'kepler-186c': {
        name: 'Kepler-186c',
        shortName: '186c',
        classification: 'Hot Super-Earth',
        summary:
          'Dense rocky super-Earth bathed in intense stellar radiation with a 7.3-day orbital period.',
        discovery: '2014 · Quintana et al.',
        notable: '25% wider than Earth with ~2× Earth mass',
      },
      'kepler-186d': {
        name: 'Kepler-186d',
        shortName: '186d',
        classification: 'Warm Super-Earth',
        summary:
          'Largest member of the system, possibly shrouded in a thick steam-heavy greenhouse envelope.',
        discovery: '2014 · Quintana et al.',
        notable: 'Lies right near the rocky-to-volatile radius transition',
      },
      'kepler-186e': {
        name: 'Kepler-186e',
        shortName: '186e',
        classification: 'Warm Terrestrial',
        summary:
          'Outermost planet of the compact inner quartet before a wide orbital gap out to Kepler-186f.',
        discovery: '2014 · Quintana et al.',
        notable: 'Wide gap beyond 186e hints at a possible unseen world',
      },
      'kepler-186f': {
        name: 'Kepler-186f',
        shortName: '186f',
        classification: 'Habitable Terrestrial',
        summary:
          'Landmark Earth-sized exoplanet in the outer habitable zone; photosynthesizing flora here could appear darker crimson-orange under red-dwarf light.',
        discovery: '2014 · Quintana et al.',
        notable: 'First validated Earth-sized planet in another star’s habitable zone',
      },
      'proxima-d': {
        name: 'Proxima d',
        shortName: 'd',
        classification: 'Sub-Earth Candidate',
        summary:
          'One of the lightest exoplanets ever detected via radial velocity, orbiting close to Proxima’s warm inner threshold.',
        discovery: '2022 · Faria et al. (VLT)',
        notable: 'Roughly one quarter the mass of Earth',
      },
      'proxima-b': {
        name: 'Proxima b',
        shortName: 'b',
        classification: 'Habitable Terrestrial',
        summary:
          'Nearest known exoplanet to Earth, receiving 65% of Earth’s solar irradiance despite orbiting 20× closer to its red dwarf host.',
        discovery: '2016 · Anglada-Escudé et al.',
        notable: 'Subject to intense stellar superflares from Proxima Centauri',
      },
      'proxima-c': {
        name: 'Proxima c',
        shortName: 'c',
        classification: 'Cold Super-Earth (Candidate)',
        summary:
          'Candidate distant cold super-Earth / mini-Neptune with a 5.3-year orbit beyond Proxima’s snow line.',
        discovery: '2020 · Damasso et al.',
        notable: 'Direct imaging hints at a possible extensive ring system',
      },
    },
    moons: {
      moon: { name: 'Moon' },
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
