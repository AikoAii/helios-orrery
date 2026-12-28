import type {
  DetectionMethod,
  HabitabilityStatus,
  HabitableZoneMode,
  InteriorLayerId,
  MissionPhase,
  TransitEventKind,
  VerificationStatus,
} from '../types/orrery';

export type Locale = 'id' | 'en';

export interface LocalizedSystemEntry {
  name: string;
  shortName: string;
  constellation: string;
  distanceLabel: string;
  description: string;
}

export interface LocalizedStarEntry {
  name: string;
  summary: string;
}

export interface LocalizedPlanetEntry {
  name: string;
  shortName: string;
  classification: string;
  summary: string;
  discovery: string;
  notable: string;
  sizeAnalogy: string;
  funFact: string;
  ringComposition?: string;
  uncertaintyNote?: string;
}

export interface LocalizedMoonEntry {
  name: string;
}

export interface TranslationDictionary {
  meta: {
    title: string;
    description: string;
  };
  language: {
    switchLabel: string;
    switchToId: string;
    switchToEn: string;
  };
  header: {
    overviewHint: string;
    epochLabel: string;
  };
  onboarding: {
    firstHint: string;
    dismissAria: string;
  };
  settings: {
    buttonLabel: string;
    title: string;
    qualityLabel: string;
    qualityNote: string;
    qualityOptions: {
      auto: string;
      low: string;
      medium: string;
      high: string;
    };
    reduceMotion: string;
    reduceMotionDesc: string;
    audio: {
      sectionTitle: string;
      muteAria: string;
      unmuteAria: string;
      muteTitle: string;
      unmuteTitle: string;
      volumeLabel: string;
      volumeAria: string;
      ambientLabel: string;
      sfxLabel: string;
      sonificationLabel: string;
      sonificationHint: string;
      autoplayNote: string;
    };
    diagnostics: {
      title: string;
      toggleLabel: string;
      toggleDesc: string;
      fps: string;
      drawCalls: string;
      gpuTier: string;
      textureCache: string;
    };
    closeAria: string;
  };
  search: {
    buttonLabel: string;
    dialogAria: string;
    placeholder: string;
    noResults: string;
    footerHint: string;
    kindLabels: {
      system: string;
      star: string;
      planet: string;
      moon: string;
      mission: string;
    };
    filters: {
      ariaLabel: string;
      all: string;
      rocky: string;
      giant: string;
      hz: string;
      candidate: string;
      mission: string;
    };
  };
  share: {
    buttonLabel: string;
    title: string;
    closeAria: string;
    copyLink: string;
    linkCopied: string;
    linkError: string;
    includeWatermark: string;
    capturePng: string;
    captureSuccess: string;
    captureError: string;
    exportTitle: string;
    exportJson: string;
    exportCsv: string;
    exportJsonSuccess: string;
    exportCsvSuccess: string;
    exportError: string;
  };
  edu: {
    menuButton: string;
    menuTitle: string;
    closeAria: string;
    hzToggleLabel: string;
    compare: {
      navTitle: string;
      navDesc: string;
      title: string;
      subtitle: string;
      worldA: string;
      worldB: string;
      weightInputLabel: string;
      visualScaleTitle: string;
      modes: {
        auto: string;
        relative: string;
        split: string;
      };
      extremeWarningSplit: (ratio: string) => string;
      extremeWarningRelative: (ratio: string) => string;
      metricHeader: string;
      metricDiameter: string;
      metricGravity: string;
      metricWeight: (kg: string) => string;
      metricTemp: string;
      metricPressure: string;
      metricAtmo: string;
      metricOrbitPeriod: string;
      metricRotation: string;
      metricDistance: string;
      metricHz: string;
      atmoNone: string;
      hzConservative: string;
      hzOptimisticOnly: string;
      hzOutside: string;
    };
    scale: {
      navTitle: string;
      navDesc: string;
      title: string;
      subtitle: string;
      presets: {
        'trappist-vs-mercury': string;
        'solar-inner': string;
        'solar-full': string;
      };
      modes: {
        linear: string;
        log: string;
      };
      axisLabel: string;
      statSunAuTitle: string;
      statSunAuDesc: string;
      statTrappistTitle: string;
      statTrappistDesc: string;
      statLightTitle: string;
      statLightDesc: (mercuryMin: string) => string;
      whyCompressed: string;
    };
    tour: {
      navTitle: string;
      navDesc: string;
      title: string;
      pickPrompt: string;
      allTours: string;
      stepsUnit: string;
      prev: string;
      next: string;
      finish: string;
      tours: Record<
        'grand-tour' | 'habitable-hunt' | 'trappist-compact' | 'resonant-missions',
        { title: string; desc: string }
      >;
      steps: Record<string, { title: string; body: string }>;
    };
    challenges: {
      navTitle: string;
      navDesc: string;
      title: string;
      resetAria: string;
      allDone: string;
      showHint: string;
      hideHint: string;
      goToSystem: string;
      items: Record<string, { title: string; prompt: string; hint: string }>;
    };
  };
  contextLost: {
    title: string;
    message: string;
  };
  dock: {
    showControls: string;
    hideControls: string;
    showControlsAria: string;
    hideControlsAria: string;
    starSystemsAria: string;
    focusBodyAria: string;
    orbits: string;
    orbitsAria: string;
    labels: string;
    labelsAria: string;
    habitableZone: string;
    habitableZoneShort: string;
    habitableZoneAria: string;
    missions: string;
    missionsAria: string;
    overview: string;
    play: string;
    pause: string;
    playAria: string;
    pauseAria: string;
    reverseAriaForward: string;
    reverseAriaReverse: string;
    reverseTitle: string;
    resetEpochAria: string;
    resetEpochTitle: string;
    timeScale: string;
    timeScaleAria: string;
    speedPresetAria: (mult: string) => string;
    presets: {
      label: string;
      j2000: string;
      j2000Title: string;
      liveSync: string;
      liveSyncTitle: string;
      perihelion: string;
      aphelion: string;
      nearCircularNote: string;
      equinoxSolsticeTitle: string;
      vernal: string;
      summer: string;
      autumn: string;
      winter: string;
    };
    scale: {
      label: string;
      compressed: string;
      logAu: string;
      compressedTitle: string;
      logAuTitle: string;
    };
    camera: {
      label: string;
      ecliptic: string;
      polar: string;
      side: string;
      eclipticAria: string;
      polarAria: string;
      sideAria: string;
    };
  };
  telemetry: {
    cardAria: string;
    planetCardAria: (name: string) => string;
    prevBodyAria: string;
    nextBodyAria: string;
    closeAria: string;
    overviewAria: string;
    expandDrawer: string;
    collapseDrawer: string;
    tabs: {
      explore: string;
      science: string;
    };
    hostStar: string;
    stellarMass: string;
    radius: string;
    luminosity: string;
    effectiveTemp: string;
    hzInnerEdge: string;
    hzOuterEdge: string;
    hzModelLabel: string;
    hzMode: Record<HabitableZoneMode, string>;
    hzClampedNote: string;
    hzComparisonTitle: string;
    constellation: string;
    modeledPlanets: string;
    radialDistance: string;
    orbitalSpeed: string;
    orbitalPhase: string;
    semiMajorAxis: string;
    eccentricity: string;
    orbitalPeriod: string;
    inclination: string;
    radiusMass: string;
    massEstimated: string;
    equilibriumTemp: string;
    tiltLabel: string;
    modeledMoons: string;
    earthComparison: string;
    surfaceGravity: string;
    relativeToEarth: string;
    weightCalculator: string;
    yourEarthWeight: string;
    weightOnWorld: string;
    travelTime: string;
    lightTravel: string;
    voyagerTime: string;
    parkerTime: string;
    parkerDisclaimer: string;
    fromHostStar: string;
    fromEarth: string;
    interiorTitle: string;
    atmosphereTitle: string;
    atmosphereUnknown: string;
    atmosphereTrace: string;
    ringTitle: string;
    ringHypotheticalBadge: string;
    sizeAnalogyTitle: string;
    funFactTitle: string;
    missionsTitle: string;
    uncertaintyTitle: string;
    detectionLabel: string;
    discoveryLabel: string;
    rotationTitle: string;
    siderealRotation: string;
    solarDay: string;
    tidallyLocked: string;
    surfaceTempRange: string;
    surfacePressure: string;
    noSolidSurface: string;
    keplerTitle: string;
    auFullName: string;
    trueAnomaly: string;
    periapsis: string;
    apoapsis: string;
    visVivaFormulaTitle: string;
    sourcesTitle: string;
    verifiedLabel: string;
    modelDisclaimerTitle: string;
    modelDisclaimerBody: string;
    scaleCompressionNote: string;
    units: {
      au: string;
      kmS: string;
      yr: string;
      days: string;
      lightSec: string;
      lightMin: string;
      kelvin: string;
      celsius: string;
      solarMass: string;
      solarRadius: string;
      solarLuminosity: string;
      earthRadius: string;
      earthMass: string;
      deg: string;
    };
    habitability: Record<HabitabilityStatus, string>;
    status: Record<VerificationStatus, string>;
    detectionMethods: Record<DetectionMethod, string>;
    interiorLayers: Record<InteriorLayerId, string>;
    missionStatus: {
      activeBadge: string;
      historicalBadge: string;
      upcomingBadge: string;
      phases: Record<MissionPhase, string>;
    };
    transit: {
      title: string;
      statusLabel: string;
      impactParam: string;
      nodeOffset: string;
      observerNote: string;
      frontSide: string;
      backSide: string;
      nodeNone: string;
      nodeAscending: string;
      nodeDescending: string;
      lightCurveTitle: string;
      depthLabel: string;
      fluxLabel: string;
      noDipNote: string;
      kinds: Record<TransitEventKind, string>;
    };
  };
  timeScale: {
    paused: string;
    secPerSec: string;
    hrPerSec: string;
    dayPerSec: string;
    yrPerSec: string;
  };
  catalog: {
    systems: Record<string, LocalizedSystemEntry>;
    stars: Record<string, LocalizedStarEntry>;
    planets: Record<string, LocalizedPlanetEntry>;
    moons: Record<string, LocalizedMoonEntry>;
    missions: Record<string, string>;
  };
}
