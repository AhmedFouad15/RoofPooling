import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type maplibregl from 'maplibre-gl';
import {
  ArrowLeft,
  ArrowLeftRight,
  Box,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Link2,
  Link2Off,
  RotateCcw,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import { SpatialMap3D, type BasemapMode, type MapColorMode } from './SpatialMap3D';
import { InfoTooltip } from './InfoTooltip';
import type { GlossaryKey } from '../data/glossary';
import type {
  BuildingFeature,
  OptimizationStrategyKey,
  Role2AnalyticsPayload,
  ScenarioData,
} from '../types/geospatial';
import { resolveScenarioStrategy, STRATEGY_META } from '../utils/optimizationEngine';

interface SplitCompareViewProps {
  scenarios: ScenarioData[];
  allowedKeys: Set<string>;
  initialScaleKey: string;
  analyticsData?: Role2AnalyticsPayload | null;
  basemapMode: BasemapMode;
  onChangeBasemapMode: (mode: BasemapMode) => void;
  is3DView: boolean;
  onToggle3DView: () => void;
  showArcs: boolean;
  onToggleArcs: () => void;
  maxBounds?: [[number, number], [number, number]] | null;
  onReturnToMap: () => void;
}

const COLOR_MODES: { key: MapColorMode; label: string }[] = [
  { key: 'network', label: 'Network' },
  { key: 'solar', label: 'Solar' },
  { key: 'shading', label: 'Shading' },
];

// Ordered along the natural trade-off spectrum: Cost -> Balanced -> Output
const DISPLAY_STRATEGY_ORDER: OptimizationStrategyKey[] = [
  'min_cost',
  'balanced_pareto',
  'max_energy',
];

interface DeltaCell {
  text: string;
  context: string;
  tone: 'favorable' | 'tradeoff' | 'neutral';
}

function buildNumericDelta(
  leftVal: number,
  rightVal: number,
  opts: {
    unit?: string;
    decimals?: number;
    higherIsBetter: boolean;
    favorableLabel: string;
    tradeoffLabel: string;
    formatAbs?: (n: number) => string;
  }
): DeltaCell {
  const diff = rightVal - leftVal;
  const eps = opts.decimals === 2 ? 0.005 : 0.05;
  if (Math.abs(diff) < eps) {
    return { text: '0', context: 'Equal', tone: 'neutral' };
  }
  const sign = diff > 0 ? '+' : '-';
  const abs = Math.abs(diff);
  const formatted = opts.formatAbs
    ? opts.formatAbs(abs)
    : abs.toFixed(opts.decimals ?? 1);
  const unitSuffix = opts.unit ? ` ${opts.unit}` : '';
  const isFavorable = opts.higherIsBetter ? diff > 0 : diff < 0;
  return {
    text: `${sign}${formatted}${unitSuffix}`,
    context: isFavorable ? opts.favorableLabel : opts.tradeoffLabel,
    tone: isFavorable ? 'favorable' : 'tradeoff',
  };
}

function getDeltaToneClass(tone: DeltaCell['tone']): string {
  if (tone === 'favorable') return 'text-[#14532D] dark:text-[#4ADE80]';
  if (tone === 'tradeoff') return 'text-[#B91C1C] dark:text-[#F87171]';
  return 'text-[#52645D] dark:text-[#9EB3A9]';
}

export const SplitCompareView: React.FC<SplitCompareViewProps> = ({
  scenarios,
  allowedKeys,
  initialScaleKey,
  analyticsData,
  basemapMode,
  onChangeBasemapMode,
  is3DView,
  onToggle3DView,
  showArcs,
  onToggleArcs,
  maxBounds = null,
  onReturnToMap,
}) => {
  const availableScenarios = useMemo(
    () => scenarios.filter((s) => allowedKeys.has(s.key)),
    [scenarios, allowedKeys]
  );

  const defaultScale = useMemo(() => {
    if (availableScenarios.some((s) => s.key === 'al_dyar_compound')) return 'al_dyar_compound';
    if (availableScenarios.some((s) => s.key === initialScaleKey)) return initialScaleKey;
    return availableScenarios[0]?.key ?? scenarios[0]?.key ?? 'al_dyar_compound';
  }, [availableScenarios, initialScaleKey, scenarios]);

  // Default high-signal pairing: Same site Lowest Cost (A) vs Balanced (B)
  const [leftScaleKey, setLeftScaleKey] = useState<string>(defaultScale);
  const [rightScaleKey, setRightScaleKey] = useState<string>(defaultScale);
  const [leftStrategy, setLeftStrategy] = useState<OptimizationStrategyKey>('min_cost');
  const [rightStrategy, setRightStrategy] = useState<OptimizationStrategyKey>('balanced_pareto');

  // Shared color layer controlled cleanly from the Display menu
  const [colorMode, setColorMode] = useState<MapColorMode>('network');
  const [leftPinned, setLeftPinned] = useState<BuildingFeature | null>(null);
  const [rightPinned, setRightPinned] = useState<BuildingFeature | null>(null);

  // Clean Display Options popover
  const [displayMenuOpen, setDisplayMenuOpen] = useState<boolean>(false);
  const displayMenuRef = useRef<HTMLDivElement | null>(null);

  // Draggable vertical divider state (50% default, clamped 20%–80%)
  const [splitPct, setSplitPct] = useState<number>(50);
  const [isDraggingDivider, setIsDraggingDivider] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Full 12-metric matrix drawer defaults collapsed so dual 3D maps own the viewport
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  // Relative delta camera synchronization state & refs
  const [syncEnabled, setSyncEnabled] = useState<boolean>(true);
  const [resetTick, setResetTick] = useState<number>(0);
  const [leftResetTick, setLeftResetTick] = useState<number>(0);
  const [rightResetTick, setRightResetTick] = useState<number>(0);

  const leftMapRef = useRef<maplibregl.Map | null>(null);
  const rightMapRef = useRef<maplibregl.Map | null>(null);
  const syncEnabledRef = useRef<boolean>(syncEnabled);
  syncEnabledRef.current = syncEnabled;

  // Relative offset = rightCamera - leftCamera
  const syncOffsetRef = useRef<{ dLon: number; dLat: number; dZoom: number }>({
    dLon: 0,
    dLat: 0,
    dZoom: 0,
  });
  const isSyncingRef = useRef<boolean>(false);
  const activeDriverRef = useRef<'left' | 'right' | null>(null);

  // Close Display popover on outside click or Escape
  useEffect(() => {
    if (!displayMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (displayMenuRef.current && !displayMenuRef.current.contains(e.target as Node)) {
        setDisplayMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDisplayMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [displayMenuOpen]);

  const baseLeftScenario =
    availableScenarios.find((s) => s.key === leftScaleKey) ??
    availableScenarios[0] ??
    scenarios[0];
  const baseRightScenario =
    availableScenarios.find((s) => s.key === rightScaleKey) ??
    availableScenarios[0] ??
    scenarios[0];

  const leftScenario = useMemo(
    () =>
      baseLeftScenario
        ? resolveScenarioStrategy(baseLeftScenario, leftStrategy, analyticsData)
        : null,
    [baseLeftScenario, leftStrategy, analyticsData]
  );

  const rightScenario = useMemo(
    () =>
      baseRightScenario
        ? resolveScenarioStrategy(baseRightScenario, rightStrategy, analyticsData)
        : null,
    [baseRightScenario, rightStrategy, analyticsData]
  );

  const anchorOffsetFromMaps = useCallback(() => {
    const lMap = leftMapRef.current;
    const rMap = rightMapRef.current;
    if (lMap && rMap) {
      const lc = lMap.getCenter();
      const rc = rMap.getCenter();
      syncOffsetRef.current = {
        dLon: rc.lng - lc.lng,
        dLat: rc.lat - lc.lat,
        dZoom: rMap.getZoom() - lMap.getZoom(),
      };
    } else if (baseLeftScenario && baseRightScenario) {
      syncOffsetRef.current = {
        dLon: baseRightScenario.camera.lon - baseLeftScenario.camera.lon,
        dLat: baseRightScenario.camera.lat - baseLeftScenario.camera.lat,
        dZoom: baseRightScenario.camera.zoom - baseLeftScenario.camera.zoom,
      };
    }
  }, [baseLeftScenario, baseRightScenario]);

  useEffect(() => {
    if (!baseLeftScenario || !baseRightScenario) return;
    syncOffsetRef.current = {
      dLon: baseRightScenario.camera.lon - baseLeftScenario.camera.lon,
      dLat: baseRightScenario.camera.lat - baseLeftScenario.camera.lat,
      dZoom: baseRightScenario.camera.zoom - baseLeftScenario.camera.zoom,
    };
  }, [baseLeftScenario, baseRightScenario, resetTick]);

  const [mapsReadyRev, setMapsReadyRev] = useState<number>(0);

  const handleLeftMapReady = useCallback((map: maplibregl.Map | null) => {
    leftMapRef.current = map;
    setMapsReadyRev((v) => v + 1);
  }, []);

  const handleRightMapReady = useCallback((map: maplibregl.Map | null) => {
    rightMapRef.current = map;
    setMapsReadyRev((v) => v + 1);
  }, []);

  useEffect(() => {
    const lMap = leftMapRef.current;
    const rMap = rightMapRef.current;
    if (!lMap || !rMap) return;

    const onLeftMoveStart = (e: { originalEvent?: unknown }) => {
      if (isSyncingRef.current || !e.originalEvent) return;
      activeDriverRef.current = 'left';
    };
    const onRightMoveStart = (e: { originalEvent?: unknown }) => {
      if (isSyncingRef.current || !e.originalEvent) return;
      activeDriverRef.current = 'right';
    };

    const onLeftMove = () => {
      if (!syncEnabledRef.current || isSyncingRef.current || activeDriverRef.current !== 'left') {
        return;
      }
      isSyncingRef.current = true;
      try {
        const lc = lMap.getCenter();
        const { dLon, dLat, dZoom } = syncOffsetRef.current;
        rMap.jumpTo({
          center: [lc.lng + dLon, lc.lat + dLat],
          zoom: lMap.getZoom() + dZoom,
          pitch: lMap.getPitch(),
          bearing: lMap.getBearing(),
        });
      } finally {
        isSyncingRef.current = false;
      }
    };

    const onRightMove = () => {
      if (!syncEnabledRef.current || isSyncingRef.current || activeDriverRef.current !== 'right') {
        return;
      }
      isSyncingRef.current = true;
      try {
        const rc = rMap.getCenter();
        const { dLon, dLat, dZoom } = syncOffsetRef.current;
        lMap.jumpTo({
          center: [rc.lng - dLon, rc.lat - dLat],
          zoom: rMap.getZoom() - dZoom,
          pitch: rMap.getPitch(),
          bearing: rMap.getBearing(),
        });
      } finally {
        isSyncingRef.current = false;
      }
    };

    const onMoveEnd = () => {
      if (!isSyncingRef.current) {
        activeDriverRef.current = null;
      }
    };

    const onLeftContainerPointerDown = (ev: PointerEvent) => {
      const el = ev.target as HTMLElement | null;
      if (el?.closest('.maplibregl-ctrl-group')) {
        activeDriverRef.current = 'left';
      }
    };

    const lContainer = lMap.getContainer();
    lContainer.addEventListener('pointerdown', onLeftContainerPointerDown, true);

    lMap.on('movestart', onLeftMoveStart);
    rMap.on('movestart', onRightMoveStart);
    lMap.on('move', onLeftMove);
    rMap.on('move', onRightMove);
    lMap.on('moveend', onMoveEnd);
    rMap.on('moveend', onMoveEnd);

    return () => {
      lContainer.removeEventListener('pointerdown', onLeftContainerPointerDown, true);
      lMap.off('movestart', onLeftMoveStart);
      rMap.off('movestart', onRightMoveStart);
      lMap.off('move', onLeftMove);
      rMap.off('move', onRightMove);
      lMap.off('moveend', onMoveEnd);
      rMap.off('moveend', onMoveEnd);
    };
  }, [mapsReadyRev]);

  const handleToggleSync = () => {
    setSyncEnabled((prev) => {
      const next = !prev;
      if (next) {
        anchorOffsetFromMaps();
      }
      return next;
    });
  };

  const handleSwapPanes = () => {
    const prevLeftScale = leftScaleKey;
    const prevRightScale = rightScaleKey;
    setLeftScaleKey(prevRightScale);
    setRightScaleKey(prevLeftScale);
    setLeftStrategy(rightStrategy);
    setRightStrategy(leftStrategy);
    setLeftPinned(rightPinned);
    setRightPinned(leftPinned);
    if (prevLeftScale !== prevRightScale) {
      setLeftResetTick((t) => t + 1);
      setRightResetTick((t) => t + 1);
    }
    setDisplayMenuOpen(false);
  };

  const handleResetViews = () => {
    setSplitPct(50);
    setResetTick((t) => t + 1);
    setLeftResetTick((t) => t + 1);
    setRightResetTick((t) => t + 1);
    window.requestAnimationFrame(() => {
      leftMapRef.current?.resize();
      rightMapRef.current?.resize();
    });
    setDisplayMenuOpen(false);
  };

  // Pointer-captured vertical split divider drag (20%–80%) with rAF map resize
  const handleDividerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    setIsDraggingDivider(true);

    let rafId: number | null = null;

    const onPointerMove = (ev: PointerEvent) => {
      const rect = splitContainerRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(20, Math.min(80, pct));
      setSplitPct(clamped);
      if (rafId == null) {
        rafId = window.requestAnimationFrame(() => {
          leftMapRef.current?.resize();
          rightMapRef.current?.resize();
          rafId = null;
        });
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (target.hasPointerCapture(ev.pointerId)) {
        target.releasePointerCapture(ev.pointerId);
      }
      setIsDraggingDivider(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.requestAnimationFrame(() => {
        leftMapRef.current?.resize();
        rightMapRef.current?.resize();
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // Trigger map resize cleanly after bottom matrix expands/collapses
  useEffect(() => {
    const t = window.setTimeout(() => {
      leftMapRef.current?.resize();
      rightMapRef.current?.resize();
    }, 180);
    return () => window.clearTimeout(t);
  }, [drawerOpen]);

  if (!leftScenario || !rightScenario || !leftScenario.numericMetrics || !rightScenario.numericMetrics) {
    return null;
  }

  const lm = leftScenario.numericMetrics;
  const rm = rightScenario.numericMetrics;

  const lcoeDelta = buildNumericDelta(lm.lcoeEgpKwh, rm.lcoeEgpKwh, {
    unit: 'EGP/kWh',
    decimals: 2,
    higherIsBetter: false,
    favorableLabel: 'Lower LCOE',
    tradeoffLabel: 'Higher LCOE',
  });

  const capexDelta = buildNumericDelta(lm.capexEgp, rm.capexEgp, {
    decimals: 2,
    higherIsBetter: false,
    favorableLabel: 'Lower CAPEX',
    tradeoffLabel: 'Higher CAPEX',
    formatAbs: (n) =>
      n >= 1e6 ? `${(n / 1e6).toFixed(2)}M EGP` : `${Math.round(n).toLocaleString('en-US')} EGP`,
  });

  const bessDelta = buildNumericDelta(lm.bessKwh, rm.bessKwh, {
    unit: 'kWh',
    decimals: 0,
    higherIsBetter: true,
    favorableLabel: 'More Backup',
    tradeoffLabel: 'Smaller Battery',
  });

  const peakDelta = buildNumericDelta(lm.peakShavePct, rm.peakShavePct, {
    unit: 'pp',
    decimals: 1,
    higherIsBetter: true,
    favorableLabel: 'More Peak Relief',
    tradeoffLabel: 'Less Peak Relief',
  });

  const summaryHighlights: Array<{
    label: string;
    term?: GlossaryKey;
    leftVal: string;
    rightVal: string;
    delta: DeltaCell;
  }> = [
    {
      label: 'Energy Price (LCOE)',
      term: 'lcoe',
      leftVal: `${lm.lcoeEgpKwh.toFixed(2)}`,
      rightVal: `${rm.lcoeEgpKwh.toFixed(2)} EGP/kWh`,
      delta: lcoeDelta,
    },
    {
      label: 'Upfront Cost (CAPEX)',
      term: 'capex',
      leftVal: `${(lm.capexEgp / 1e6).toFixed(2)}M`,
      rightVal: `${(rm.capexEgp / 1e6).toFixed(2)}M EGP`,
      delta: capexDelta,
    },
    {
      label: 'Shared Battery',
      term: 'bess',
      leftVal: `${lm.bessKwh.toLocaleString('en-US')}`,
      rightVal: `${rm.bessKwh.toLocaleString('en-US')} kWh`,
      delta: bessDelta,
    },
    {
      label: 'Evening Peak Shave',
      term: 'peakShave',
      leftVal: `-${lm.peakShavePct.toFixed(1)}%`,
      rightVal: `-${rm.peakShavePct.toFixed(1)}%`,
      delta: peakDelta,
    },
  ];

  const comparisonRows: Array<{
    metric: string;
    term?: GlossaryKey;
    left: string;
    right: string;
    delta: DeltaCell;
  }> = [
    {
      metric: 'Optimization Plan',
      term: 'optimizationStrategy',
      left: leftScenario.activeStrategy?.methodBadge ?? 'Balanced',
      right: rightScenario.activeStrategy?.methodBadge ?? 'Balanced',
      delta: {
        text: leftStrategy === rightStrategy ? 'Same Plan' : 'Plan Changed',
        context: leftScaleKey === rightScaleKey ? 'Same Site' : 'Different Sites',
        tone: 'neutral',
      },
    },
    {
      metric: 'Solar Roofs Used',
      term: 'solarHost',
      left: `${lm.pooledHosts} / ${lm.buildingsTotal}`,
      right: `${rm.pooledHosts} / ${rm.buildingsTotal}`,
      delta: buildNumericDelta(lm.pooledHosts, rm.pooledHosts, {
        unit: 'roofs',
        decimals: 0,
        higherIsBetter: true,
        favorableLabel: 'More Roofs',
        tradeoffLabel: 'Fewer Roofs',
      }),
    },
    {
      metric: 'Solar Size (kWp)',
      term: 'kwp',
      left: `${lm.solarKwp.toLocaleString('en-US')} kWp`,
      right: `${rm.solarKwp.toLocaleString('en-US')} kWp`,
      delta: buildNumericDelta(lm.solarKwp, rm.solarKwp, {
        unit: 'kWp',
        decimals: 1,
        higherIsBetter: true,
        favorableLabel: 'More Solar',
        tradeoffLabel: 'Less Solar',
      }),
    },
    {
      metric: 'Shared Battery (BESS)',
      term: 'bess',
      left: `${lm.bessKwh.toLocaleString('en-US')} kWh`,
      right: `${rm.bessKwh.toLocaleString('en-US')} kWh`,
      delta: bessDelta,
    },
    {
      metric: 'Upfront Cost (CAPEX)',
      term: 'capex',
      left: `${(lm.capexEgp / 1e6).toFixed(2)}M EGP`,
      right: `${(rm.capexEgp / 1e6).toFixed(2)}M EGP`,
      delta: capexDelta,
    },
    {
      metric: 'Energy Price (LCOE)',
      term: 'lcoe',
      left: `${lm.lcoeEgpKwh.toFixed(2)} EGP/kWh`,
      right: `${rm.lcoeEgpKwh.toFixed(2)} EGP/kWh`,
      delta: lcoeDelta,
    },
    {
      metric: 'Payback Period',
      term: 'payback',
      left: `${lm.paybackYrs.toFixed(2)} yrs`,
      right: `${rm.paybackYrs.toFixed(2)} yrs`,
      delta: buildNumericDelta(lm.paybackYrs, rm.paybackYrs, {
        unit: 'yrs',
        decimals: 2,
        higherIsBetter: false,
        favorableLabel: 'Faster Payback',
        tradeoffLabel: 'Longer Payback',
      }),
    },
    {
      metric: 'Annual Return (IRR)',
      term: 'irr',
      left: `${lm.irrPct.toFixed(2)}%`,
      right: `${rm.irrPct.toFixed(2)}%`,
      delta: buildNumericDelta(lm.irrPct, rm.irrPct, {
        unit: 'pp',
        decimals: 2,
        higherIsBetter: true,
        favorableLabel: 'Higher Return',
        tradeoffLabel: 'Lower Return',
      }),
    },
    {
      metric: 'Used Locally (SCR)',
      term: 'scr',
      left: `${lm.scrPct.toFixed(1)}%`,
      right: `${rm.scrPct.toFixed(1)}%`,
      delta: buildNumericDelta(lm.scrPct, rm.scrPct, {
        unit: 'pp',
        decimals: 1,
        higherIsBetter: true,
        favorableLabel: 'More Local Use',
        tradeoffLabel: 'Less Local Use',
      }),
    },
    {
      metric: 'Evening Peak Shave',
      term: 'peakShave',
      left: `-${lm.peakShavePct.toFixed(1)}%`,
      right: `-${rm.peakShavePct.toFixed(1)}%`,
      delta: peakDelta,
    },
    {
      metric: 'Cable Voltage Drop (ΔV)',
      term: 'voltageDrop',
      left: `${lm.maxVdropPct.toFixed(2)}% ${lm.maxVdropPct <= 3 ? 'PASS' : 'FAIL'}`,
      right: `${rm.maxVdropPct.toFixed(2)}% ${rm.maxVdropPct <= 3 ? 'PASS' : 'FAIL'}`,
      delta: buildNumericDelta(lm.maxVdropPct, rm.maxVdropPct, {
        unit: 'pp',
        decimals: 2,
        higherIsBetter: false,
        favorableLabel: 'Lower Drop',
        tradeoffLabel: 'Higher Drop',
      }),
    },
    {
      metric: 'CO2 Cut per Year',
      left: `${lm.co2TonsYr.toLocaleString('en-US')} t/yr`,
      right: `${rm.co2TonsYr.toLocaleString('en-US')} t/yr`,
      delta: buildNumericDelta(lm.co2TonsYr, rm.co2TonsYr, {
        unit: 't/yr',
        decimals: 1,
        higherIsBetter: true,
        favorableLabel: 'More CO2 Cut',
        tradeoffLabel: 'Less CO2 Cut',
      }),
    },
  ];

  const renderPane = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const scenario = isLeft ? leftScenario : rightScenario;
    const scaleKey = isLeft ? leftScaleKey : rightScaleKey;
    const strategy = isLeft ? leftStrategy : rightStrategy;
    const pinned = isLeft ? leftPinned : rightPinned;

    return (
      <section className="flex min-h-[360px] flex-1 flex-col overflow-hidden bg-white lg:min-h-0 dark:bg-[#0D1612]">
        {/* Single Minimal Pane Strip: Site Selector + 1-Click Plan Switcher */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCE3DF] bg-[#FAFBFB] px-3.5 py-2 dark:border-[#1F3029] dark:bg-[#0E1814]">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={`font-mono text-[11px] font-bold uppercase tracking-[0.06em] shrink-0 ${
                isLeft
                  ? 'text-[#52645D] dark:text-[#9EB3A9]'
                  : 'text-[#14532D] dark:text-[#4ADE80]'
              }`}
            >
              {isLeft ? 'A' : 'B'}
            </span>
            <select
              aria-label={`${isLeft ? 'Plan A (Left)' : 'Plan B (Right)'} site scale`}
              value={scaleKey}
              onChange={(e) => {
                const nextKey = e.target.value;
                if (isLeft) {
                  setLeftScaleKey(nextKey);
                  setLeftPinned(null);
                  setLeftResetTick((t) => t + 1);
                } else {
                  setRightScaleKey(nextKey);
                  setRightPinned(null);
                  setRightResetTick((t) => t + 1);
                }
              }}
              className="min-w-0 flex-1 max-w-[260px] truncate rounded-md border border-transparent bg-transparent py-0.5 pr-1 text-xs font-semibold text-[#111C18] outline-none hover:border-[#D8E2DC] hover:bg-white focus:border-[#14532D] focus:bg-white cursor-pointer dark:text-[#EDF3F0] dark:hover:border-[#293E35] dark:hover:bg-[#15221C] dark:focus:border-[#4ADE80] dark:focus:bg-[#15221C]"
            >
              {availableScenarios.map((s) => (
                <option
                  key={s.key}
                  value={s.key}
                  className="bg-white text-[#111C18] dark:bg-[#101A16] dark:text-[#EDF3F0]"
                >
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label={`${isLeft ? 'Plan A' : 'Plan B'} optimization strategy`}
            className="inline-flex shrink-0 items-center rounded-md border border-[#DCE3DF] bg-white p-0.5 dark:border-[#24372F] dark:bg-[#14211C]"
          >
            {DISPLAY_STRATEGY_ORDER.map((k) => {
              const active = strategy === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (isLeft) {
                      setLeftStrategy(k);
                      setLeftPinned(null);
                    } else {
                      setRightStrategy(k);
                      setRightPinned(null);
                    }
                  }}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#14532D] text-white font-semibold dark:bg-[#22C55E] dark:text-[#04140A]'
                      : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                  }`}
                >
                  {STRATEGY_META[k].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Synchronized 3D Map Viewport */}
        <div className="relative flex-1 min-h-[260px]">
          <SpatialMap3D
            scenarioKey={scenario.key}
            geojson={scenario.geojson}
            roads={scenario.roads}
            arcs={scenario.arcs}
            bess={scenario.bess}
            camera={scenario.camera}
            cameraTrigger={`${side}-${scenario.key}-${isLeft ? leftResetTick : rightResetTick}`}
            basemapMode={basemapMode}
            is3DView={is3DView}
            colorMode={colorMode}
            showArcs={showArcs}
            maxBounds={maxBounds}
            pinnedBuilding={pinned}
            onPinBuilding={isLeft ? setLeftPinned : setRightPinned}
            showToolbar={false}
            showLegend={false}
            showNavControl={isLeft}
            compact={true}
            onMapReady={isLeft ? handleLeftMapReady : handleRightMapReady}
          />

          {/* Compact Dismissible Building Inspector Micro-Card (only shown when a building is clicked) */}
          {pinned && (
            <div className="absolute top-2.5 left-2.5 z-10 w-[224px] rounded-lg border border-[#CFE0D5] bg-white/95 px-3 py-2 shadow-lg backdrop-blur-sm dark:border-[#244234] dark:bg-[#101A16]/95">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#14532D] dark:text-[#4ADE80]">
                    Plan {isLeft ? 'A' : 'B'} · Building #{pinned.properties.id}
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-[#111C18] dark:text-[#EDF3F0]">
                    {pinned.properties.kwp_potential} kWp · Score {pinned.properties.solar_score}/100
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => (isLeft ? setLeftPinned(null) : setRightPinned(null))}
                  aria-label="Dismiss building selection"
                  className="rounded p-0.5 text-[#64746E] hover:bg-[#F1F5F3] hover:text-[#111C18] cursor-pointer dark:text-[#8DA398] dark:hover:bg-[#1B2D25] dark:hover:text-[#EDF3F0]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between border-t border-[#E6ECE9] pt-1.5 font-mono tabular-nums text-[10.5px] text-[#52645D] dark:border-[#1F3029] dark:text-[#9EB3A9]">
                <span>{pinned.properties.usable_m2} m² usable</span>
                <span>{pinned.properties.shading_loss_pct}% shade</span>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  };

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden bg-[#F7F9F8] dark:bg-[#0A110E] ${
        isDraggingDivider ? 'select-none cursor-col-resize' : ''
      }`}
    >
      {/* Minimal Top Bar: Back + Title on Left, Sync + Display Menu on Right */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCE3DF] bg-white px-3.5 py-2 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onReturnToMap}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D8E2DC] bg-[#F7F9F8] px-2.5 py-1 text-xs font-medium text-[#1E2925] hover:border-[#14532D]/40 hover:bg-[#ECF3EE] hover:text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer transition-colors dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#163324] dark:hover:text-[#4ADE80]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Single Map</span>
          </button>

          <h1 className="font-display text-sm font-bold text-[#111C18] whitespace-nowrap dark:text-[#EDF3F0]">
            Compare Plans
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Camera Sync Lock */}
          <button
            type="button"
            onClick={handleToggleSync}
            title="Keep both 3D maps moving together as you pan and zoom"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              syncEnabled
                ? 'border-[#14532D] bg-[#ECF3EE] text-[#14532D] dark:border-[#22C55E]/50 dark:bg-[#132A1E] dark:text-[#4ADE80]'
                : 'border-[#D8E2DC] bg-white text-[#52645D] hover:bg-[#F7F9F8] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9] dark:hover:bg-[#1B2D25]'
            }`}
          >
            {syncEnabled ? <Link2 className="h-3.5 w-3.5" /> : <Link2Off className="h-3.5 w-3.5" />}
            <span>{syncEnabled ? 'Synced' : 'Unlocked'}</span>
          </button>

          {/* Consolidated Map Display & Actions Popover */}
          <div ref={displayMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setDisplayMenuOpen((o) => !o)}
              aria-expanded={displayMenuOpen}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                displayMenuOpen
                  ? 'border-[#14532D] bg-[#ECF3EE] text-[#14532D] dark:border-[#4ADE80]/50 dark:bg-[#132A1E] dark:text-[#4ADE80]'
                  : 'border-[#D8E2DC] bg-white text-[#1E2925] hover:bg-[#F7F9F8] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:bg-[#1B2D25]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Display</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${displayMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {displayMenuOpen && (
              <div className="absolute right-0 top-full z-40 mt-1.5 w-64 rounded-xl border border-[#D8E2DC] bg-white p-3 shadow-xl dark:border-[#24372F] dark:bg-[#101A16]">
                {/* Basemap Style */}
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#64746E] dark:text-[#8DA398]">
                    Map Style
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-[#E2E8E5] bg-[#F7F9F8] p-0.5 dark:border-[#24372F] dark:bg-[#14211C]">
                    {(['light', 'satellite', 'dark'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeBasemapMode(m)}
                        className={`rounded-md py-1 text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                          basemapMode === m
                            ? 'bg-[#14532D] text-white font-semibold dark:bg-[#22C55E] dark:text-[#04140A]'
                            : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                        }`}
                      >
                        {m === 'light' ? 'Map' : m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Layer */}
                <div className="mt-3">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#64746E] dark:text-[#8DA398]">
                    Building Layer
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-[#E2E8E5] bg-[#F7F9F8] p-0.5 dark:border-[#24372F] dark:bg-[#14211C]">
                    {COLOR_MODES.map((cm) => (
                      <button
                        key={cm.key}
                        type="button"
                        onClick={() => setColorMode(cm.key)}
                        className={`rounded-md py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                          colorMode === cm.key
                            ? 'bg-white text-[#14532D] font-semibold shadow-2xs dark:bg-[#101A16] dark:text-[#4ADE80]'
                            : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                        }`}
                      >
                        {cm.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3D & Flow Toggles */}
                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onToggle3DView}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      is3DView
                        ? 'border-[#14532D] bg-[#ECF3EE] text-[#14532D] dark:border-[#22C55E]/50 dark:bg-[#132A1E] dark:text-[#4ADE80]'
                        : 'border-[#D8E2DC] bg-white text-[#52645D] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9]'
                    }`}
                  >
                    <Box className="h-3.5 w-3.5" />
                    <span>3D View</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleArcs}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      showArcs
                        ? 'border-[#D97706]/50 bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#2F2411] dark:text-[#FBBF24]'
                        : 'border-[#D8E2DC] bg-white text-[#52645D] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9]'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Energy Flow</span>
                  </button>
                </div>

                {/* Quick Actions */}
                <div className="mt-3 flex items-center gap-1.5 border-t border-[#E6ECE9] pt-2.5 dark:border-[#1F3029]">
                  <button
                    type="button"
                    onClick={handleSwapPanes}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-[#F7F9F8] py-1.5 text-[11.5px] font-medium text-[#1E2925] hover:bg-[#ECF3EE] hover:text-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:bg-[#1B2D25]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Swap A / B</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetViews}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-[#F7F9F8] py-1.5 text-[11.5px] font-medium text-[#1E2925] hover:bg-[#ECF3EE] hover:text-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:bg-[#1B2D25]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset View</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Full-Bleed Architectural Split Viewport */}
      <div
        ref={splitContainerRef}
        className="relative flex flex-1 min-h-0 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden"
      >
        {/* Left Pane (Plan A) */}
        <div
          className="flex min-h-[360px] flex-col border-b border-[#DCE3DF] lg:min-h-0 lg:shrink-0 lg:border-b-0 dark:border-[#1F3029]"
          style={{ flexBasis: `${splitPct}%` }}
        >
          {renderPane('left')}
        </div>

        {/* Full-Height Precision Hairline Divider with Tactile Grip Handle (Desktop) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Plan A and Plan B viewports"
          aria-valuenow={Math.round(splitPct)}
          aria-valuemin={20}
          aria-valuemax={80}
          tabIndex={0}
          onPointerDown={handleDividerPointerDown}
          onDoubleClick={() => {
            setSplitPct(50);
            window.requestAnimationFrame(() => {
              leftMapRef.current?.resize();
              rightMapRef.current?.resize();
            });
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(20, p - 5));
            if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(80, p + 5));
          }}
          title="Drag to resize split (double-click to reset 50/50)"
          className="group relative z-20 hidden w-0 shrink-0 cursor-col-resize items-center justify-center outline-none lg:flex"
        >
          <div className="absolute inset-y-0 -left-2 -right-2" />
          <div
            className={`pointer-events-none h-full w-px transition-colors ${
              isDraggingDivider
                ? 'bg-[#14532D] dark:bg-[#22C55E]'
                : 'bg-[#CFD8D3] group-hover:bg-[#14532D] dark:bg-[#24372F] dark:group-hover:bg-[#4ADE80]'
            }`}
          />
          <div
            className={`pointer-events-none absolute flex h-11 w-4 items-center justify-center rounded-md border shadow-sm transition-colors ${
              isDraggingDivider
                ? 'border-[#14532D] bg-[#14532D] text-white dark:border-[#22C55E] dark:bg-[#22C55E] dark:text-[#04140A]'
                : 'border-[#CFD8D3] bg-white text-[#64746E] group-hover:border-[#14532D] group-hover:text-[#14532D] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#8DA398] dark:group-hover:border-[#4ADE80] dark:group-hover:text-[#4ADE80]'
            }`}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </div>
          {isDraggingDivider && (
            <div className="pointer-events-none absolute top-1/2 mt-8 whitespace-nowrap rounded-md border border-[#14532D]/30 bg-[#101A16]/95 px-2 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-[#EDF3F0] shadow-md dark:border-[#22C55E]/40">
              {Math.round(splitPct)}% / {Math.round(100 - splitPct)}%
            </div>
          )}
        </div>

        {/* Right Pane (Plan B) */}
        <div className="flex min-h-[360px] flex-1 flex-col lg:min-h-0">
          {renderPane('right')}
        </div>

        {/* Single Shared Map Legend (Centered once across both split maps) */}
        <div className="no-print pointer-events-none hidden lg:block absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-lg border border-[#D8E2DC] bg-white/95 px-3.5 py-1.5 shadow-md backdrop-blur-sm dark:border-[#293E35] dark:bg-[#101A16]/95">
          {colorMode === 'network' && (
            <div className="flex items-center gap-x-3.5 whitespace-nowrap text-[11px] text-[#33413B] dark:text-[#C5D6CE]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#15803D]" />
                Solar Roof
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#608ABD]" />
                Shared Member
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                Shared Battery
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-[#D97706]" />
                Power Flow
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D94848]" />
                Shaded
              </span>
            </div>
          )}

          {colorMode === 'solar' && (
            <div className="flex items-center gap-x-3 whitespace-nowrap text-[11px] text-[#33413B] dark:text-[#C5D6CE]">
              <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">Solar Score:</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#14532D]" />
                Best (82+)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#16A34A]" />
                Good (72–81)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D97706]" />
                Fair
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#B4BCB8]" />
                Low
              </span>
            </div>
          )}

          {colorMode === 'shading' && (
            <div className="flex items-center gap-x-3 whitespace-nowrap text-[11px] text-[#33413B] dark:text-[#C5D6CE]">
              <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">Yearly Shade:</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#15803D]" />
                &lt;= 4%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#84B362]" />
                5–10%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D97706]" />
                11–20%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D94848]" />
                &gt; 20%
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Compact Bottom Trade-Off Summary Dock + Expandable Full 12-Metric Matrix */}
      <section
        aria-label="Plan A versus Plan B trade-off comparison"
        className="shrink-0 border-t border-[#DCE3DF] bg-white dark:border-[#1F3029] dark:bg-[#101A16]"
      >
        <div className="flex flex-col lg:flex-row lg:items-stretch">
          <div className="grid flex-1 grid-cols-2 divide-y divide-[#E6ECE9] sm:grid-cols-4 sm:divide-y-0 sm:divide-x dark:divide-[#1F3029]">
            {summaryHighlights.map((item) => (
              <div
                key={item.label}
                className="flex flex-col justify-center px-3.5 py-2 lg:px-4"
              >
                <div className="flex items-center text-[10.5px] font-medium text-[#64746E] dark:text-[#8DA398]">
                  <span className="truncate">{item.label}</span>
                  {item.term && <InfoTooltip term={item.term} size={11} />}
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <div className="font-mono tabular-nums text-xs text-[#52645D] dark:text-[#9EB3A9]">
                    <span>{item.leftVal}</span>
                    <span className="mx-1 text-[#9AA8A1] dark:text-[#4E665B]">→</span>
                    <strong className="font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                      {item.rightVal}
                    </strong>
                  </div>
                  <div
                    className={`font-mono tabular-nums text-[11px] font-semibold whitespace-nowrap ${getDeltaToneClass(
                      item.delta.tone
                    )}`}
                  >
                    {item.delta.text}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="flex items-center justify-center gap-1.5 border-t border-[#E6ECE9] bg-[#FAFBFB] px-4 py-2 text-xs font-semibold text-[#14532D] hover:bg-[#ECF3EE] whitespace-nowrap shrink-0 cursor-pointer transition-colors lg:border-t-0 lg:border-l dark:border-[#1F3029] dark:bg-[#0D1612] dark:text-[#4ADE80] dark:hover:bg-[#132A1E]"
          >
            <span>{drawerOpen ? 'Hide Table' : 'All 12 Metrics'}</span>
            {drawerOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Expandable High-Density 12-Metric Comparison Matrix */}
        {drawerOpen && (
          <div className="max-h-[260px] overflow-auto border-t border-[#DCE3DF] px-4 pb-3 lg:px-5 dark:border-[#1F3029]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-white dark:bg-[#101A16]">
                <tr className="border-b border-[#DCE3DF] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64746E] dark:border-[#1F3029] dark:text-[#8DA398]">
                  <th className="py-2.5 pr-4">Metric</th>
                  <th className="py-2.5 pr-4 text-right">
                    Plan A · {leftScenario.title} ({STRATEGY_META[leftStrategy].shortLabel})
                  </th>
                  <th className="py-2.5 pr-4 text-right text-[#14532D] dark:text-[#4ADE80]">
                    Plan B · {rightScenario.title} ({STRATEGY_META[rightStrategy].shortLabel})
                  </th>
                  <th className="py-2.5 text-right">Difference (B vs A)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] dark:divide-[#182620]">
                {comparisonRows.map((row) => (
                  <tr
                    key={row.metric}
                    className="h-9 hover:bg-[#FAFBFB] dark:hover:bg-[#14211C]"
                  >
                    <td className="py-1.5 pr-4 font-medium text-[#33413B] dark:text-[#C5D5CD]">
                      <span className="inline-flex items-center">
                        <span>{row.metric}</span>
                        {row.term && <InfoTooltip term={row.term} size={12} />}
                      </span>
                    </td>
                    <td className="py-1.5 pr-4 text-right font-mono tabular-nums text-[#33413B] dark:text-[#B8C9C0]">
                      {row.left}
                    </td>
                    <td className="py-1.5 pr-4 text-right font-mono tabular-nums font-semibold text-[#111C18] dark:text-[#EDF3F0]">
                      {row.right}
                    </td>
                    <td
                      className={`py-1.5 text-right font-mono tabular-nums font-semibold ${getDeltaToneClass(
                        row.delta.tone
                      )}`}
                    >
                      <span>{row.delta.text}</span>
                      <span className="ml-2 font-sans text-[10.5px] font-normal text-[#64746E] dark:text-[#8DA398]">
                        ({row.delta.context})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
