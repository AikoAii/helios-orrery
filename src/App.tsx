import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Volume2, VolumeX, X } from 'lucide-react';
import { AudioEngine } from './audio/AudioEngine';
import {
  AUDIO_PREFS_STORAGE_KEY,
  parseAudioPreferences,
  serializeAudioPreferences,
  type AudioPreferences,
} from './audio/audioConfig';
import { CommandPalette } from './components/CommandPalette';
import { ControlDock } from './components/ControlDock';
import { DiagnosticsOverlay } from './components/DiagnosticsOverlay';
import { EpochReadout } from './components/EpochReadout';
import { LabelOverlay } from './components/LabelOverlay';
import { SettingsPopover } from './components/SettingsPopover';
import { ShareMenu } from './components/ShareMenu';
import { TelemetryCard } from './components/TelemetryCard';
import { LearnMenu } from './components/edu/LearnMenu';
import { CHALLENGES, type ChallengeId } from './data/challenges';
import { getStarSystemById, STAR_SYSTEMS } from './data/starSystems';
import type { TourStep } from './data/tours';
import { useEduOverlays } from './hooks/useEduOverlays';
import { useOrreryShortcuts } from './hooks/useOrreryShortcuts';
import { useUrlStateSync } from './hooks/useUrlStateSync';
import { useI18n } from './i18n';
import {
  computeLiveEpochDays,
  computeNextApsideEpochDays,
  computeNextEquinoxSolsticeEpochDays,
  computeVisVivaSpeedKmS,
  formatEpochDate,
  J2000_EPOCH_DAYS,
  type EquinoxSolsticeEvent,
} from './simulation/orbitalMath';
import { telemetryStore } from './state/telemetryStore';
import { OrreryEngine, type LabelDescriptor } from './three/OrreryEngine';
import type { QualityPreference, QualityTier } from './three/qualityPresets';
import type { CameraPreset, DistanceScaleMode, HabitableZoneMode } from './types/orrery';
import {
  buildEphemerisSnapshot,
  serializeEphemerisCsv,
  serializeEphemerisJson,
  triggerTextDownload,
} from './utils/ephemerisExport';
import type { Rect } from './utils/labelLayout';
import type { SearchCatalogItem } from './utils/searchCatalog';
import { parseUrlState } from './utils/urlState';

const CompareModal = lazy(() =>
  import('./components/edu/CompareModal').then((m) => ({ default: m.CompareModal })),
);
const TrueScaleOverlay = lazy(() =>
  import('./components/edu/TrueScaleOverlay').then((m) => ({ default: m.TrueScaleOverlay })),
);
const GuidedTour = lazy(() =>
  import('./components/edu/GuidedTour').then((m) => ({ default: m.GuidedTour })),
);
const MiniChallenge = lazy(() =>
  import('./components/edu/MiniChallenge').then((m) => ({ default: m.MiniChallenge })),
);

const INITIAL_URL_STATE =
  typeof window !== 'undefined'
    ? parseUrlState(window.location.search, STAR_SYSTEMS)
    : parseUrlState('', STAR_SYSTEMS);
const INITIAL_SYSTEM = getStarSystemById(INITIAL_URL_STATE.systemId);
const REDUCE_MOTION_KEY = 'helios-orrery:reduce-motion';
const HINT_DISMISSED_KEY = 'helios-orrery:hint-dismissed';
const CHALLENGES_KEY = 'helios-orrery:challenges-v1';
const QUALITY_PREF_KEY = 'helios-orrery:quality-v1';
const PLANET_IDS = new Set(STAR_SYSTEMS.flatMap((s) => s.planets.map((p) => p.id)));
const MEAN_SPEED_BY_BODY_ID = new Map<string, number>(
  STAR_SYSTEMS.flatMap((s) =>
    s.planets.map((p) => [
      p.id,
      computeVisVivaSpeedKmS(p.orbit.semiMajorAxisAU, p.orbit.semiMajorAxisAU, s.star.massSolar),
    ]),
  ),
);

function readInitialAudioPreferences(): AudioPreferences {
  try {
    return parseAudioPreferences(window.localStorage.getItem(AUDIO_PREFS_STORAGE_KEY));
  } catch {
    return parseAudioPreferences(null);
  }
}

function readInitialQualityPreference(): QualityPreference {
  try {
    const stored = window.localStorage.getItem(QUALITY_PREF_KEY);
    if (stored === 'low' || stored === 'medium' || stored === 'high' || stored === 'auto') {
      return stored;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

function readInitialCompletedChallenges(): ChallengeId[] {
  try {
    const raw = window.localStorage.getItem(CHALLENGES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const allowed = new Set<string>(CHALLENGES.map((c) => c.id));
    return parsed.filter((id): id is ChallengeId => typeof id === 'string' && allowed.has(id));
  } catch {
    return [];
  }
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function readInitialReduceMotion(): boolean {
  try {
    const stored = window.localStorage.getItem(REDUCE_MOTION_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

function readInitialHintDismissed(): boolean {
  try {
    return window.localStorage.getItem(HINT_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function toRect(el: HTMLElement | null): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

export default function App() {
  const { locale, t, formatEpochDate: formatLocaleDate } = useI18n();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OrreryEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const topRightRef = useRef<HTMLDivElement | null>(null);
  const telemetryRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const [systemId, setSystemId] = useState(INITIAL_SYSTEM.id);
  const [selectedBodyId, setSelectedBodyId] = useState<string | null>(INITIAL_URL_STATE.bodyId);
  const [labels, setLabels] = useState<LabelDescriptor[]>([]);
  const [isPlaying, setIsPlaying] = useState(true);
  const [timeScale, setTimeScale] = useState(INITIAL_SYSTEM.defaultTimeScale);
  const [isReversed, setIsReversed] = useState(false);
  const [showOrbits, setShowOrbits] = useState(INITIAL_URL_STATE.showOrbits);
  const [showLabels, setShowLabels] = useState(INITIAL_URL_STATE.showLabels);
  const [showHabitableZone, setShowHabitableZone] = useState(true);
  const [showMissions, setShowMissions] = useState(true);
  const [highlightedMissionId, setHighlightedMissionId] = useState<string | null>(null);
  const [hzMode, setHzMode] = useState<HabitableZoneMode>(INITIAL_URL_STATE.hzMode);
  const [scaleMode, setScaleMode] = useState<DistanceScaleMode>(INITIAL_URL_STATE.scaleMode);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(INITIAL_URL_STATE.cameraPreset);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [completedChallenges, setCompletedChallenges] = useState<ChallengeId[]>(
    readInitialCompletedChallenges,
  );
  const [openedTrueScale, setOpenedTrueScale] = useState(false);
  const [openedCompareCrossSystem, setOpenedCompareCrossSystem] = useState(false);
  const [reduceMotion, setReduceMotion] = useState<boolean>(readInitialReduceMotion);
  const [qualityPreference, setQualityPreference] = useState<QualityPreference>(
    readInitialQualityPreference,
  );
  const [resolvedQualityTier, setResolvedQualityTier] = useState<QualityTier>('medium');
  const [audioMuted, setAudioMuted] = useState(true);
  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(readInitialAudioPreferences);
  const [hintDismissed, setHintDismissed] = useState<boolean>(readInitialHintDismissed);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const activeSystem = getStarSystemById(systemId);

  const dismissHint = useCallback(() => {
    setHintDismissed((prev) => {
      if (prev) return prev;
      try {
        window.localStorage.setItem(HINT_DISMISSED_KEY, 'true');
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return true;
    });
  }, []);

  const overlays = useEduOverlays(dismissHint);
  const {
    paletteOpen,
    setPaletteOpen,
    compareOpen,
    setCompareOpen,
    scaleOpen,
    setScaleOpen,
    tourOpen,
    setTourOpen,
    activeTourId,
    tourStepIndex,
    challengesOpen,
    setChallengesOpen,
    openCompare,
    openTrueScale,
    openTour,
    openChallenges,
    selectTour,
    changeTourStep,
  } = overlays;

  // Store refs for keyboard shortcuts and share serialization so listeners stay stable
  const stateRef = useRef({
    activeSystem,
    systemId: activeSystem.id,
    selectedBodyId,
    isPlaying,
    paletteOpen,
    compareOpen,
    scaleOpen,
    tourOpen,
    challengesOpen,
    locale,
    hzMode,
    scaleMode,
    cameraPreset,
    showOrbits,
    showLabels,
    reduceMotion,
  });
  stateRef.current = {
    activeSystem,
    systemId: activeSystem.id,
    selectedBodyId,
    isPlaying,
    paletteOpen,
    compareOpen,
    scaleOpen,
    tourOpen,
    challengesOpen,
    locale,
    hzMode,
    scaleMode,
    cameraPreset,
    showOrbits,
    showLabels,
    reduceMotion,
  };

  const { replaceUrlDiscrete, buildShareUrl } = useUrlStateSync(stateRef, engineRef);

  // Measure UI chrome rects once per layout change (never per animation frame)
  const syncSafeObstacles = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const obstacles: Rect[] = [];
    for (const el of [
      headerRef.current,
      topRightRef.current,
      telemetryRef.current,
      dockRef.current,
    ]) {
      const rect = toRect(el);
      if (rect) obstacles.push(rect);
    }
    engine.setSafeObstacles(obstacles);
  }, []);

  // Mount Three.js engine once; telemetry ticks write to external store (zero App/ControlDock re-renders)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new OrreryEngine(
      container,
      INITIAL_SYSTEM,
      {
        onSelectBody: (bodyId) => {
          setSelectedBodyId(bodyId);
          if (bodyId) dismissHint();
        },
        onSelectMission: (_planetId, missionId) => {
          setHighlightedMissionId(missionId);
        },
        onTelemetryUpdate: (snapshot) => {
          telemetryStore.setSnapshot(snapshot);
        },
        onContextLost: (lost) => setContextLost(lost),
        onLabelsReady: (nextLabels) => setLabels(nextLabels),
        onQualityTierChange: (tier) => setResolvedQualityTier(tier),
      },
      readInitialQualityPreference(),
    );

    engine.setReduceMotion(readInitialReduceMotion());
    engine.setHabitableZoneMode(INITIAL_URL_STATE.hzMode);
    engine.setScaleMode(INITIAL_URL_STATE.scaleMode);
    engine.setCameraPreset(INITIAL_URL_STATE.cameraPreset);
    engine.setShowOrbits(INITIAL_URL_STATE.showOrbits);
    engine.setShowLabels(INITIAL_URL_STATE.showLabels);
    if (INITIAL_URL_STATE.epochDays !== undefined) {
      engine.setEpochDays(INITIAL_URL_STATE.epochDays);
    }
    if (INITIAL_URL_STATE.bodyId) {
      engine.focusBody(INITIAL_URL_STATE.bodyId);
    }
    engineRef.current = engine;
    syncSafeObstacles();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [dismissHint, syncSafeObstacles]);

  // Mount lazy AudioEngine once (stays strictly muted until user clicks unmute)
  useEffect(() => {
    const audio = new AudioEngine(readInitialAudioPreferences(), INITIAL_SYSTEM.star.spectralClass);
    audio.setTimeScale(INITIAL_SYSTEM.defaultTimeScale);
    audio.connectTelemetryStore(
      telemetryStore,
      (bodyId) => PLANET_IDS.has(bodyId),
      (bodyId) => MEAN_SPEED_BY_BODY_ID.get(bodyId) ?? 0,
    );
    audioRef.current = audio;
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Sync reduceMotion preference to engine & localStorage
  useEffect(() => {
    engineRef.current?.setReduceMotion(reduceMotion);
    try {
      window.localStorage.setItem(REDUCE_MOTION_KEY, String(reduceMotion));
    } catch {
      // Ignore storage errors
    }
  }, [reduceMotion]);

  // Keep label safe-area obstacles synced on resize and chrome changes
  useEffect(() => {
    const raf = requestAnimationFrame(syncSafeObstacles);
    const onResize = () => {
      syncSafeObstacles();
      engineRef.current?.refreshLabelSizes();
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [selectedBodyId, dockCollapsed, systemId, hintDismissed, syncSafeObstacles]);

  // Dismiss first-time onboarding hint after first pointer interaction on the scene
  useEffect(() => {
    if (hintDismissed) return;
    const onFirstInteract = () => dismissHint();
    const mount = mountRef.current;
    mount?.addEventListener('pointerdown', onFirstInteract, { once: true });
    return () => mount?.removeEventListener('pointerdown', onFirstInteract);
  }, [hintDismissed, dismissHint]);

  const handleSelectSystem = useCallback(
    (nextId: string) => {
      dismissHint();
      const nextSystem = getStarSystemById(nextId);
      setSystemId(nextSystem.id);
      setSelectedBodyId(null);
      setHighlightedMissionId(null);
      setIsReversed(false);
      setTimeScale(nextSystem.defaultTimeScale);
      setIsPlaying(true);
      setCameraPreset('ecliptic');
      engineRef.current?.setPlaying(true);
      engineRef.current?.loadSystem(nextSystem, true);
      audioRef.current?.setSpectralClass(nextSystem.star.spectralClass);
      audioRef.current?.setTimeScale(nextSystem.defaultTimeScale);
      audioRef.current?.playSystemChime();
      replaceUrlDiscrete({ systemId: nextSystem.id, bodyId: null, cameraPreset: 'ecliptic' });
    },
    [dismissHint, replaceUrlDiscrete],
  );

  const handleFocusBody = useCallback(
    (bodyId: string | null) => {
      if (bodyId) dismissHint();
      if (bodyId !== stateRef.current.selectedBodyId) {
        audioRef.current?.playFocusWhoosh(stateRef.current.reduceMotion);
      }
      engineRef.current?.focusBody(bodyId);
      replaceUrlDiscrete({ bodyId });
    },
    [dismissHint, replaceUrlDiscrete],
  );

  const handleCloseTelemetry = useCallback(() => {
    audioRef.current?.playBrassClick();
    engineRef.current?.focusBody(null);
    replaceUrlDiscrete({ bodyId: null });
  }, [replaceUrlDiscrete]);

  const handleSelectSearchResult = useCallback(
    (item: SearchCatalogItem) => {
      dismissHint();
      const engine = engineRef.current;
      if (!engine) return;
      if (item.systemId !== stateRef.current.activeSystem.id) {
        const nextSystem = getStarSystemById(item.systemId);
        setSystemId(nextSystem.id);
        setIsReversed(false);
        setTimeScale(nextSystem.defaultTimeScale);
        setIsPlaying(true);
        engine.setPlaying(true);
        engine.loadSystem(nextSystem, true);
        audioRef.current?.setSpectralClass(nextSystem.star.spectralClass);
        audioRef.current?.setTimeScale(nextSystem.defaultTimeScale);
        audioRef.current?.playSystemChime();
      } else {
        audioRef.current?.playFocusWhoosh(stateRef.current.reduceMotion);
      }
      engine.focusBody(item.targetBodyId);
    },
    [dismissHint],
  );

  const handleToggleCollapse = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  const handleTogglePlay = useCallback(() => {
    audioRef.current?.playBrassClick();
    setIsPlaying((prev) => {
      const next = !prev;
      engineRef.current?.setPlaying(next);
      return next;
    });
  }, []);

  const handleToggleReverse = useCallback(() => {
    audioRef.current?.playBrassClick();
    setIsReversed((prev) => {
      const next = !prev;
      setTimeScale((curr) => {
        const updated = Math.abs(curr) * (next ? -1 : 1);
        engineRef.current?.setTimeScale(updated);
        audioRef.current?.setTimeScale(updated);
        return updated;
      });
      return next;
    });
  }, []);

  const handleChangeTimeScale = useCallback((nextRate: number) => {
    setTimeScale(nextRate);
    setIsReversed(nextRate < 0);
    engineRef.current?.setTimeScale(nextRate);
    audioRef.current?.setTimeScale(nextRate);
    audioRef.current?.playTimeScaleTick(nextRate);
  }, []);

  const handleResetEpoch = useCallback(() => {
    audioRef.current?.playBrassClick();
    engineRef.current?.resetEpoch();
  }, []);

  const handleJumpJ2000 = useCallback(() => {
    audioRef.current?.playBrassClick();
    engineRef.current?.setEpochDays(J2000_EPOCH_DAYS);
  }, []);

  const handleJumpLive = useCallback(() => {
    audioRef.current?.playBrassClick();
    engineRef.current?.setEpochDays(computeLiveEpochDays());
  }, []);

  const handleJumpApside = useCallback((target: 'perihelion' | 'aphelion') => {
    const engine = engineRef.current;
    if (!engine) return;
    const { activeSystem: sys, selectedBodyId: currentId } = stateRef.current;
    const planet = sys.planets.find((p) => p.id === currentId);
    if (!planet) return;
    audioRef.current?.playBrassClick();
    const result = computeNextApsideEpochDays(planet.orbit, engine.getEpochDays(), target);
    engine.setEpochDays(result.epochDays);
  }, []);

  const handleJumpEquinoxSolstice = useCallback((event: EquinoxSolsticeEvent) => {
    const engine = engineRef.current;
    if (!engine) return;
    audioRef.current?.playBrassClick();
    const nextDays = computeNextEquinoxSolsticeEpochDays(engine.getEpochDays(), event);
    engine.setEpochDays(nextDays);
  }, []);

  const handleCopyShareLink = useCallback(async (): Promise<boolean> => {
    return copyTextWithFallback(buildShareUrl());
  }, [buildShareUrl]);

  const handleCapturePng = useCallback(
    async (includeWatermark: boolean): Promise<boolean> => {
      const engine = engineRef.current;
      if (!engine) return false;
      const s = stateRef.current;
      const epochDays = engine.getEpochDays();
      const bodyObj = s.selectedBodyId
        ? s.activeSystem.planets.find((p) => p.id === s.selectedBodyId)
        : undefined;
      const sysLabel = t.catalog.systems[s.activeSystem.id]?.shortName ?? s.activeSystem.shortName;
      const bodyLabel = bodyObj
        ? (t.catalog.planets[bodyObj.id]?.name ?? bodyObj.name)
        : s.selectedBodyId === s.activeSystem.star.id
          ? (t.catalog.stars[s.activeSystem.star.id]?.name ?? s.activeSystem.star.name)
          : null;

      const blob = await engine.captureFrame(
        includeWatermark
          ? {
              title: 'Helios Orrery',
              subtitle: bodyLabel ? `${sysLabel} · ${bodyLabel}` : sysLabel,
              dateLabel: formatLocaleDate(epochDays),
            }
          : undefined,
      );
      if (!blob) return false;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = (bodyObj?.id ?? s.activeSystem.id).toLowerCase();
      a.href = url;
      a.download = `helios-orrery-${slug}-${formatEpochDate(epochDays)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    },
    [formatLocaleDate, t.catalog.planets, t.catalog.stars, t.catalog.systems],
  );

  const handleExportJson = useCallback((): boolean => {
    const engine = engineRef.current;
    if (!engine) return false;
    const s = stateRef.current;
    const epochDays = engine.getEpochDays();
    const snapshot = buildEphemerisSnapshot(s.activeSystem, epochDays, s.scaleMode, s.hzMode);
    const filename = `helios-orrery-${s.activeSystem.id}-${formatEpochDate(epochDays)}.json`;
    return triggerTextDownload(
      serializeEphemerisJson(snapshot),
      'application/json;charset=utf-8',
      filename,
    );
  }, []);

  const handleExportCsv = useCallback((): boolean => {
    const engine = engineRef.current;
    if (!engine) return false;
    const s = stateRef.current;
    const epochDays = engine.getEpochDays();
    const snapshot = buildEphemerisSnapshot(s.activeSystem, epochDays, s.scaleMode, s.hzMode);
    const filename = `helios-orrery-${s.activeSystem.id}-${formatEpochDate(epochDays)}.csv`;
    return triggerTextDownload(
      serializeEphemerisCsv(snapshot),
      'text/csv;charset=utf-8',
      filename,
    );
  }, []);

  const handleToggleOrbits = useCallback(() => {
    audioRef.current?.playBrassClick();
    setShowOrbits((prev) => {
      const next = !prev;
      engineRef.current?.setShowOrbits(next);
      return next;
    });
  }, []);

  const handleToggleLabels = useCallback(() => {
    audioRef.current?.playBrassClick();
    setShowLabels((prev) => {
      const next = !prev;
      engineRef.current?.setShowLabels(next);
      return next;
    });
  }, []);

  const handleToggleHabitableZone = useCallback(() => {
    audioRef.current?.playBrassClick();
    setShowHabitableZone((prev) => {
      const next = !prev;
      engineRef.current?.setShowHabitableZone(next);
      return next;
    });
  }, []);

  const handleToggleMissions = useCallback(() => {
    audioRef.current?.playBrassClick();
    setShowMissions((prev) => {
      const next = !prev;
      engineRef.current?.setShowMissions(next);
      if (!next) setHighlightedMissionId(null);
      return next;
    });
  }, []);

  const handleToggleReduceMotion = useCallback(() => {
    audioRef.current?.playBrassClick();
    setReduceMotion((prev) => !prev);
  }, []);

  const handleChangeQualityPreference = useCallback((pref: QualityPreference) => {
    audioRef.current?.playBrassClick();
    setQualityPreference(pref);
    engineRef.current?.setQualityPreference(pref);
    try {
      window.localStorage.setItem(QUALITY_PREF_KEY, pref);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleChangeAudioPrefs = useCallback((next: AudioPreferences) => {
    setAudioPrefs(next);
    audioRef.current?.setPreferences(next);
    try {
      window.localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, serializeAudioPreferences(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleChangeHzMode = useCallback(
    (nextMode: HabitableZoneMode) => {
      audioRef.current?.playBrassClick();
      setHzMode(nextMode);
      engineRef.current?.setHabitableZoneMode(nextMode);
      replaceUrlDiscrete({ hzMode: nextMode });
    },
    [replaceUrlDiscrete],
  );

  const handleChangeScaleMode = useCallback(
    (nextMode: DistanceScaleMode) => {
      audioRef.current?.playBrassClick();
      setScaleMode(nextMode);
      engineRef.current?.setScaleMode(nextMode);
      replaceUrlDiscrete({ scaleMode: nextMode });
    },
    [replaceUrlDiscrete],
  );

  const handleSelectCameraPreset = useCallback(
    (nextPreset: CameraPreset) => {
      audioRef.current?.playFocusWhoosh(stateRef.current.reduceMotion);
      setCameraPreset(nextPreset);
      engineRef.current?.setCameraPreset(nextPreset);
      replaceUrlDiscrete({ cameraPreset: nextPreset });
    },
    [replaceUrlDiscrete],
  );

  const handleNavigateTourStep = useCallback(
    (step: TourStep) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (step.hzMode && step.hzMode !== stateRef.current.hzMode) {
        setHzMode(step.hzMode);
        engine.setHabitableZoneMode(step.hzMode);
      }
      if (step.scaleMode && step.scaleMode !== stateRef.current.scaleMode) {
        setScaleMode(step.scaleMode);
        engine.setScaleMode(step.scaleMode);
      }
      if (step.systemId !== stateRef.current.activeSystem.id) {
        const nextSystem = getStarSystemById(step.systemId);
        setSystemId(nextSystem.id);
        setIsReversed(false);
        setTimeScale(nextSystem.defaultTimeScale);
        setIsPlaying(true);
        engine.setPlaying(true);
        engine.loadSystem(nextSystem, true);
        audioRef.current?.setSpectralClass(nextSystem.star.spectralClass);
        audioRef.current?.setTimeScale(nextSystem.defaultTimeScale);
      }
      engine.focusBody(step.bodyId);
      if (step.cameraPreset) {
        setCameraPreset(step.cameraPreset);
        engine.setCameraPreset(step.cameraPreset);
      }
      replaceUrlDiscrete({
        systemId: step.systemId,
        bodyId: step.bodyId,
        ...(step.hzMode ? { hzMode: step.hzMode } : {}),
        ...(step.scaleMode ? { scaleMode: step.scaleMode } : {}),
        ...(step.cameraPreset ? { cameraPreset: step.cameraPreset } : {}),
      });
    },
    [replaceUrlDiscrete],
  );

  const handleCompleteChallenges = useCallback((ids: ChallengeId[]) => {
    setCompletedChallenges((prev) => {
      const prevSet = new Set(prev);
      const hasNew = ids.some((id) => !prevSet.has(id));
      if (!hasNew) return prev;
      audioRef.current?.playResolutionChord();
      const merged = Array.from(new Set([...prev, ...ids]));
      try {
        window.localStorage.setItem(CHALLENGES_KEY, JSON.stringify(merged));
      } catch {
        // Ignore storage restrictions
      }
      return merged;
    });
  }, []);

  const handleFinishTour = useCallback(() => {
    audioRef.current?.playResolutionChord();
  }, []);

  const handleResetChallenges = useCallback(() => {
    setCompletedChallenges([]);
    setOpenedTrueScale(false);
    setOpenedCompareCrossSystem(false);
    try {
      window.localStorage.removeItem(CHALLENGES_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const handleMarkTrueScale = useCallback(() => setOpenedTrueScale(true), []);
  const handleMarkCrossCompare = useCallback(() => setOpenedCompareCrossSystem(true), []);

  const handleToggleDiagnostics = useCallback(() => {
    setShowDiagnostics((prev) => {
      const next = !prev;
      engineRef.current?.setDiagnosticsEnabled(next);
      return next;
    });
  }, []);

  const getDiagnostics = useCallback(() => engineRef.current?.getDiagnostics() ?? null, []);

  const handleCycleBody = useCallback((dir: -1 | 1) => {
    const { activeSystem: sys, selectedBodyId: currentId } = stateRef.current;
    const order = [sys.star.id, ...sys.planets.map((p) => p.id)];
    const idx = currentId ? order.indexOf(currentId) : 0;
    const nextIdx = (idx + dir + order.length) % order.length;
    engineRef.current?.focusBody(order[nextIdx]);
  }, []);

  const handleRegisterLabel = useCallback((id: string, el: HTMLButtonElement | null) => {
    engineRef.current?.registerLabelElement(id, el);
  }, []);

  const handleRegisterLeader = useCallback((id: string, el: SVGLineElement | null) => {
    engineRef.current?.registerLeaderLineElement(id, el);
  }, []);

  const handleLabelsLayoutChange = useCallback(() => {
    engineRef.current?.refreshLabelSizes();
  }, []);

  const shortcutHandlers = useMemo(
    () => ({
      dismissHint,
      togglePalette: () => setPaletteOpen((prev) => !prev),
      openPalette: () => setPaletteOpen(true),
      togglePlay: handleTogglePlay,
      toggleDock: handleToggleCollapse,
      closeTour: () => setTourOpen(false),
      closeChallenges: () => setChallengesOpen(false),
      focusOverview: () => handleFocusBody(null),
      cycleBody: handleCycleBody,
    }),
    [
      dismissHint,
      handleCycleBody,
      handleFocusBody,
      handleToggleCollapse,
      handleTogglePlay,
      setChallengesOpen,
      setPaletteOpen,
      setTourOpen,
    ],
  );
  useOrreryShortcuts(stateRef, shortcutHandlers);

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#05070c] select-none"
      data-system={systemId}
      data-focused={selectedBodyId ?? 'overview'}
      data-playing={isPlaying ? 'true' : 'false'}
      data-reduce-motion={reduceMotion ? 'true' : 'false'}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0" />

      {/* 3D-projected anti-collision labels + SVG leader lines */}
      <LabelOverlay
        labels={labels}
        selectedBodyId={selectedBodyId}
        showLabels={showLabels}
        onFocusBody={handleFocusBody}
        onRegisterLabel={handleRegisterLabel}
        onRegisterLeader={handleRegisterLeader}
        onLabelsLayoutChange={handleLabelsLayoutChange}
      />

      {/* Minimal Top-Left Header: Wordmark + Active System + Isolated Epoch Readout */}
      <header
        ref={headerRef}
        className="pointer-events-none fixed top-4 left-4 md:left-6 z-20 flex flex-col gap-0.5 max-w-[230px] sm:max-w-[360px]"
      >
        <h1 className="font-display text-lg md:text-xl font-semibold tracking-tight text-slate-50 leading-none">
          Helios Orrery
        </h1>
        <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap leading-snug">
          <span className="text-slate-300">
            {t.catalog.systems[activeSystem.id]?.name ?? activeSystem.name}
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeSystem.star.spectralClass}</span>
          <span aria-hidden="true">·</span>
          <EpochReadout />
        </p>
      </header>

      {/* Top-Right Compact Action Cluster */}
      <div
        ref={topRightRef}
        className="pointer-events-none fixed top-4 right-3 sm:right-4 md:right-6 z-30 flex flex-col items-end gap-1.5"
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              dismissHint();
              setPaletteOpen(true);
            }}
            aria-label={t.search.dialogAria}
            title={`${t.search.buttonLabel} (/ · Ctrl+K)`}
            className="pointer-events-auto inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 rounded border border-slate-700/80 orrery-panel px-2.5 py-1 text-xs text-slate-300 hover:text-slate-100 hover:border-slate-500 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.search.buttonLabel}</span>
            <kbd className="hidden md:inline rounded border border-slate-700/90 bg-[#05070c] px-1 text-[10px] font-mono text-slate-400">
              /
            </kbd>
          </button>

          <LearnMenu
            hzMode={hzMode}
            onChangeHzMode={handleChangeHzMode}
            completedChallenges={completedChallenges.length}
            totalChallenges={CHALLENGES.length}
            onOpenCompare={openCompare}
            onOpenTrueScale={openTrueScale}
            onOpenTour={openTour}
            onOpenChallenges={openChallenges}
          />

          <ShareMenu
            onCopyLink={handleCopyShareLink}
            onCapturePng={handleCapturePng}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
          />

          <button
            type="button"
            onClick={handleToggleMute}
            aria-pressed={!audioMuted}
            aria-label={audioMuted ? t.settings.audio.unmuteAria : t.settings.audio.muteAria}
            title={audioMuted ? t.settings.audio.unmuteTitle : t.settings.audio.muteTitle}
            data-testid="audio-mute-btn"
            className={`pointer-events-auto inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 rounded border px-2 py-1 text-xs transition-colors cursor-pointer orrery-panel ${
              !audioMuted
                ? 'border-[#e2b866]/70 text-[#f3cf80]'
                : 'border-slate-700/80 text-slate-400 hover:text-slate-100 hover:border-slate-500'
            }`}
          >
            {audioMuted ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>

          <SettingsPopover
            reduceMotion={reduceMotion}
            onToggleReduceMotion={handleToggleReduceMotion}
            qualityPreference={qualityPreference}
            resolvedQualityTier={resolvedQualityTier}
            onChangeQualityPreference={handleChangeQualityPreference}
            audioPrefs={audioPrefs}
            onChangeAudioPrefs={handleChangeAudioPrefs}
            showDiagnostics={showDiagnostics}
            onToggleDiagnostics={handleToggleDiagnostics}
          />
        </div>

        {/* Dismissible first-time onboarding hint (persisted in localStorage) */}
        {!hintDismissed && !selectedBodyId && (
          <div
            role="status"
            data-testid="first-time-hint"
            className="pointer-events-auto hidden sm:inline-flex items-center gap-2 rounded border border-[#e2b866]/40 orrery-panel px-2.5 py-1 text-[11px] text-slate-200"
          >
            <span>{t.onboarding.firstHint}</span>
            <button
              type="button"
              onClick={dismissHint}
              aria-label={t.onboarding.dismissAria}
              className="text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Responsive Orbital Telemetry Card: Desktop right card / Mobile bottom-sheet drawer */}
      {selectedBodyId && (
        <div
          ref={telemetryRef}
          className="pointer-events-none fixed inset-x-0 bottom-0 md:inset-x-auto md:bottom-auto md:top-16 md:right-4 lg:right-6 z-30 md:z-20 flex justify-center md:justify-end"
        >
          <TelemetryCard
            system={activeSystem}
            selectedBodyId={selectedBodyId}
            highlightedMissionId={highlightedMissionId}
            onClose={handleCloseTelemetry}
            onCycleBody={handleCycleBody}
          />
        </div>
      )}

      {/* Optional isolated GPU diagnostics overlay (default off) */}
      <DiagnosticsOverlay enabled={showDiagnostics} getDiagnostics={getDiagnostics} />

      {/* Collapsible Bottom Control Dock (memoized & isolated from telemetryStore ticks) */}
      <ControlDock
        dockContainerRef={dockRef}
        systems={STAR_SYSTEMS}
        activeSystem={activeSystem}
        selectedBodyId={selectedBodyId}
        isPlaying={isPlaying}
        timeScale={timeScale}
        isReversed={isReversed}
        showOrbits={showOrbits}
        showLabels={showLabels}
        showHabitableZone={showHabitableZone}
        showMissions={showMissions}
        collapsed={dockCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onSelectSystem={handleSelectSystem}
        onFocusBody={handleFocusBody}
        onTogglePlay={handleTogglePlay}
        onToggleReverse={handleToggleReverse}
        onChangeTimeScale={handleChangeTimeScale}
        onResetEpoch={handleResetEpoch}
        onToggleOrbits={handleToggleOrbits}
        onToggleLabels={handleToggleLabels}
        onToggleHabitableZone={handleToggleHabitableZone}
        onToggleMissions={handleToggleMissions}
        onJumpJ2000={handleJumpJ2000}
        onJumpLive={handleJumpLive}
        onJumpApside={handleJumpApside}
        onJumpEquinoxSolstice={handleJumpEquinoxSolstice}
        scaleMode={scaleMode}
        cameraPreset={cameraPreset}
        onChangeScaleMode={handleChangeScaleMode}
        onSelectCameraPreset={handleSelectCameraPreset}
      />

      {/* Quick-jump Search Command Palette */}
      <CommandPalette
        open={paletteOpen}
        systems={STAR_SYSTEMS}
        onClose={() => setPaletteOpen(false)}
        onSelectResult={handleSelectSearchResult}
      />

      {/* Lazy-loaded educational overlays & modals */}
      {compareOpen && (
        <Suspense fallback={null}>
          <CompareModal
            open={compareOpen}
            systems={STAR_SYSTEMS}
            onClose={() => setCompareOpen(false)}
            onCrossSystemCompare={handleMarkCrossCompare}
          />
        </Suspense>
      )}

      {scaleOpen && (
        <Suspense fallback={null}>
          <TrueScaleOverlay
            open={scaleOpen}
            systems={STAR_SYSTEMS}
            onClose={() => setScaleOpen(false)}
            onInspectTrappistComparison={handleMarkTrueScale}
          />
        </Suspense>
      )}

      {tourOpen && (
        <Suspense fallback={null}>
          <GuidedTour
            open={tourOpen}
            activeTourId={activeTourId}
            stepIndex={tourStepIndex}
            onSelectTour={selectTour}
            onStepChange={changeTourStep}
            onNavigateStep={handleNavigateTourStep}
            onFinish={handleFinishTour}
            onClose={() => setTourOpen(false)}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <MiniChallenge
          open={challengesOpen}
          systems={STAR_SYSTEMS}
          systemId={systemId}
          selectedBodyId={selectedBodyId}
          openedTrueScale={openedTrueScale}
          openedCompareCrossSystem={openedCompareCrossSystem}
          scaleMode={scaleMode}
          cameraPreset={cameraPreset}
          completedIds={completedChallenges}
          onComplete={handleCompleteChallenges}
          onReset={handleResetChallenges}
          onClose={() => setChallengesOpen(false)}
          onJumpSystem={handleSelectSystem}
        />
      </Suspense>

      {/* WebGL context-loss fallback */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070c]/95 p-6 text-center"
        >
          <div className="max-w-sm rounded-lg border border-slate-700 bg-[#0b101b] p-6">
            <h2 className="font-display text-lg font-semibold text-slate-100">
              {t.contextLost.title}
            </h2>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              {t.contextLost.message}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
