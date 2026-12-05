import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type maplibregl from 'maplibre-gl';
import {
  ArrowLeft,
  Box,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Link2,
  Link2Off,
  RotateCcw,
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
import {
  resolveScenarioStrategy,
  STRATEGY_META,
  STRATEGY_ORDER,
} from '../utils/optimizationEngine';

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

  // Default high-signal pairing: Same site Minimize Cost (Left) vs Best-Case Balanced (Right)
  const [leftScaleKey, setLeftScaleKey] = useState<string>(defaultScale);
  const [rightScaleKey, setRightScaleKey] = useState<string>(defaultScale);
  const [leftStrategy, setLeftStrategy] = useState<OptimizationStrategyKey>('min_cost');
  const [rightStrategy, setRightStrategy] = useState<OptimizationStrategyKey>('balanced_pareto');

  const [leftColorMode, setLeftColorMode] = useState<MapColorMode>('network');
  const [rightColorMode, setRightColorMode] = useState<MapColorMode>('network');
  const [leftPinned, setLeftPinned] = useState<BuildingFeature | null>(null);
  const [rightPinned, setRightPinned] = useState<BuildingFeature | null>(null);

  // Draggable vertical divider state (50% default, clamped 20%–80%)
  const [splitPct, setSplitPct] = useState<number>(50);
  const [isDraggingDivider, setIsDraggingDivider] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  // Collapsible bottom dual-column KPI & LCOE delta drawer
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);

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

  // Anchor relative delta offset from current live maps or scenario defaults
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

  // Re-anchor offset whenever either pane changes scale (same site automatically yields 0,0,0)
  useEffect(() => {
    if (!baseLeftScenario || !baseRightScenario) return;
    syncOffsetRef.current = {
      dLon: baseRightScenario.camera.lon - baseLeftScenario.camera.lon,
      dLat: baseRightScenario.camera.lat - baseLeftScenario.camera.lat,
      dZoom: baseRightScenario.camera.zoom - baseLeftScenario.camera.zoom,
    };
  }, [baseLeftScenario, baseRightScenario, resetTick]);

  // Attach synchronized movestart / move / moveend pipeline to both MapLibre instances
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

    lMap.on('movestart', onLeftMoveStart);
    rMap.on('movestart', onRightMoveStart);
    lMap.on('move', onLeftMove);
    rMap.on('move', onRightMove);
    lMap.on('moveend', onMoveEnd);
    rMap.on('moveend', onMoveEnd);

    return () => {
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

  const handleResetViews = () => {
    setResetTick((t) => t + 1);
    setLeftResetTick((t) => t + 1);
    setRightResetTick((t) => t + 1);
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

  // Trigger map resize cleanly after bottom drawer collapses/expands
  useEffect(() => {
    const t = window.setTimeout(() => {
      leftMapRef.current?.resize();
      rightMapRef.current?.resize();
    }, 210);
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

  const peakDelta = buildNumericDelta(lm.peakShavePct, rm.peakShavePct, {
    unit: 'pp',
    decimals: 1,
    higherIsBetter: true,
    favorableLabel: 'More Peak Relief',
    tradeoffLabel: 'Less Peak Relief',
  });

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
      delta: buildNumericDelta(lm.bessKwh, rm.bessKwh, {
        unit: 'kWh',
        decimals: 0,
        higherIsBetter: true,
        favorableLabel: 'More Backup',
        tradeoffLabel: 'Smaller Battery',
      }),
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
    const colorMode = isLeft ? leftColorMode : rightColorMode;
    const pinned = isLeft ? leftPinned : rightPinned;
    const m = scenario.numericMetrics!;

    return (
      <section className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-xl border border-[#DCE3DF] bg-white lg:min-h-0 dark:border-[#1F3029] dark:bg-[#101A16]">
        {/* Compact Per-Pane Header: Scale × Strategy + Inline Tabular Readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6ECE9] px-3 py-2 dark:border-[#1F3029]">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#14532D] shrink-0 dark:text-[#4ADE80]">
              {isLeft ? 'Left' : 'Right'}
            </span>

            <select
              aria-label={`${isLeft ? 'Left' : 'Right'} viewport scale`}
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
              className="max-w-[168px] truncate rounded-md border border-[#D8E2DC] bg-[#F7F9F8] px-2 py-1 text-[11.5px] font-semibold text-[#111C18] outline-none focus:border-[#14532D] cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#EDF3F0] dark:focus:border-[#4ADE80]"
            >
              {availableScenarios.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.title}
                </option>
              ))}
            </select>

            <select
              aria-label={`${isLeft ? 'Left' : 'Right'} optimization strategy`}
              value={strategy}
              onChange={(e) => {
                const nextStrat = e.target.value as OptimizationStrategyKey;
                if (isLeft) {
                  setLeftStrategy(nextStrat);
                  setLeftPinned(null);
                } else {
                  setRightStrategy(nextStrat);
                  setRightPinned(null);
                }
              }}
              className="max-w-[162px] truncate rounded-md border border-[#14532D]/35 bg-[#F3F8F5] px-2 py-1 text-[11.5px] font-semibold text-[#14532D] outline-none focus:border-[#14532D] cursor-pointer dark:border-[#22C55E]/35 dark:bg-[#132A1E] dark:text-[#4ADE80] dark:focus:border-[#4ADE80]"
            >
              {STRATEGY_ORDER.map((k) => (
                <option key={k} value={k}>
                  {STRATEGY_META[k].label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden xl:inline font-mono tabular-nums text-[10.5px] text-[#4A5D55] whitespace-nowrap dark:text-[#9EB3A9]">
              {m.solarKwp} kWp · {m.bessKwh} kWh ·{' '}
              <strong className="text-[#14532D] dark:text-[#4ADE80]">
                {m.lcoeEgpKwh.toFixed(2)} EGP/kWh
              </strong>
            </span>

            <div className="flex items-center rounded-md border border-[#E2E8E5] bg-[#F7F9F8] p-0.5 dark:border-[#24372F] dark:bg-[#15221C]">
              {COLOR_MODES.map((cm) => (
                <button
                  key={cm.key}
                  type="button"
                  onClick={() => (isLeft ? setLeftColorMode(cm.key) : setRightColorMode(cm.key))}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                    colorMode === cm.key
                      ? 'bg-white text-[#14532D] font-semibold shadow-xs dark:bg-[#101A16] dark:text-[#4ADE80]'
                      : 'text-[#52645D] hover:text-[#111C18] dark:text-[#8DA398] dark:hover:text-[#EDF3F0]'
                  }`}
                >
                  {cm.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Synchronized 3D Map Viewport */}
        <div className="relative flex-1 min-h-[250px]">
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
            showLegend={true}
            compact={true}
            onMapReady={isLeft ? handleLeftMapReady : handleRightMapReady}
          />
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
      {/* Top Split Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8E5] bg-white px-4 py-2.5 lg:px-6 dark:border-[#1F3029] dark:bg-[#101A16]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onReturnToMap}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E2DC] bg-[#F7F9F8] px-3 py-1.5 text-xs font-medium text-[#1E2925] hover:border-[#14532D]/40 hover:bg-[#ECF3EE] hover:text-[#14532D] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:border-[#4ADE80]/40 dark:hover:bg-[#163324] dark:hover:text-[#4ADE80]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Single Map</span>
          </button>
          <div>
            <h1 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
              Compare Plans Side by Side
            </h1>
            <p className="hidden text-[11px] text-[#64746E] sm:block dark:text-[#8DA398]">
              Compare Lowest Cost, Balanced, and Max Energy side by side with synced 3D maps.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Relative Delta Camera Sync Lock */}
          <div className="inline-flex items-center">
            <button
              type="button"
              onClick={handleToggleSync}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                syncEnabled
                  ? 'border-[#14532D] bg-[#ECF3EE] text-[#14532D] dark:border-[#22C55E]/50 dark:bg-[#132A1E] dark:text-[#4ADE80]'
                  : 'border-[#D8E2DC] bg-white text-[#52645D] hover:bg-[#F7F9F8] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9] dark:hover:bg-[#1B2D25]'
              }`}
            >
              {syncEnabled ? <Link2 className="h-3.5 w-3.5" /> : <Link2Off className="h-3.5 w-3.5" />}
              <span>{syncEnabled ? 'Sync Lock On' : 'Sync Lock Off'}</span>
            </button>
            <InfoTooltip term="syncLock" />
          </div>

          {/* Reset Both Cameras */}
          <button
            type="button"
            onClick={handleResetViews}
            title="Reset both 3D viewports to default scenario cameras"
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8E2DC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#52645D] hover:bg-[#F7F9F8] hover:text-[#111C18] whitespace-nowrap shrink-0 cursor-pointer dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9] dark:hover:bg-[#1B2D25] dark:hover:text-[#EDF3F0]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Reset Views</span>
          </button>

          {/* Basemap Switcher */}
          <div className="flex items-center rounded-lg border border-[#D8E2DC] bg-[#F7F9F8] p-0.5 dark:border-[#293E35] dark:bg-[#15221C]">
            {(['light', 'satellite', 'dark'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeBasemapMode(m)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize whitespace-nowrap cursor-pointer ${
                  basemapMode === m
                    ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                    : 'text-[#52645D] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:text-[#EDF3F0]'
                }`}
              >
                {m === 'light' ? 'Map' : m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggle3DView}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              is3DView
                ? 'border-[#14532D] bg-[#ECF3EE] text-[#14532D] dark:border-[#22C55E]/50 dark:bg-[#132A1E] dark:text-[#4ADE80]'
                : 'border-[#D8E2DC] bg-white text-[#52645D] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9]'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span>3D</span>
          </button>

          <button
            type="button"
            onClick={onToggleArcs}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
              showArcs
                ? 'border-[#D97706]/50 bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B]/40 dark:bg-[#2F2411] dark:text-[#FBBF24]'
                : 'border-[#D8E2DC] bg-white text-[#52645D] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#9EB3A9]'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Flow</span>
          </button>
        </div>
      </div>

      {/* Main Draggable 50/50 Split Map Area */}
      <div
        ref={splitContainerRef}
        className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3 lg:flex-row lg:gap-0 lg:overflow-hidden"
      >
        {/* Left Pane */}
        <div
          className="flex min-h-[340px] flex-col lg:min-h-0 lg:shrink-0"
          style={{ flexBasis: `${splitPct}%` }}
        >
          {renderPane('left')}
        </div>

        {/* Draggable Vertical Split Handle (Desktop) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize left and right comparison viewports"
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
          className="hidden lg:flex w-3 shrink-0 cursor-col-resize items-center justify-center group"
        >
          <div
            className={`flex h-12 w-2.5 items-center justify-center rounded-full border ${
              isDraggingDivider
                ? 'border-[#14532D] bg-[#14532D] text-white dark:border-[#22C55E] dark:bg-[#22C55E] dark:text-[#04140A]'
                : 'border-[#CFD8D3] bg-white text-[#64746E] group-hover:border-[#14532D] group-hover:text-[#14532D] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#8DA398] dark:group-hover:border-[#4ADE80] dark:group-hover:text-[#4ADE80]'
            }`}
          >
            <GripVertical className="h-3 w-3" />
          </div>
        </div>

        {/* Right Pane */}
        <div className="flex min-h-[340px] flex-1 flex-col lg:min-h-0">
          {renderPane('right')}
        </div>
      </div>

      {/* Collapsible Bottom Dual-Column KPI & LCOE Delta Drawer */}
      <section
        aria-label="Dual-column KPI and LCOE comparison drawer"
        className="shrink-0 border-t border-[#DCE3DF] bg-white transition-[max-height] duration-200 ease-out dark:border-[#1F3029] dark:bg-[#101A16]"
      >
        {/* Drawer Header Bar */}
        <button
          type="button"
          onClick={() => setDrawerOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-[#F7F9F8] lg:px-6 cursor-pointer dark:hover:bg-[#15221C]"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="font-display font-bold text-[#111C18] dark:text-[#EDF3F0]">
              Side-by-Side Metric Comparison
            </span>
            <span className="text-[#52645D] dark:text-[#9EB3A9]">
              Left:{' '}
              <strong className="text-[#111C18] dark:text-[#EDF3F0]">
                {STRATEGY_META[leftStrategy].shortLabel}
              </strong>
              {' vs '}
              Right:{' '}
              <strong className="text-[#14532D] dark:text-[#4ADE80]">
                {STRATEGY_META[rightStrategy].shortLabel}
              </strong>
            </span>
            <span className="hidden md:inline font-mono tabular-nums text-[11px] text-[#5B6E66] dark:text-[#8DA398]">
              · Price diff:{' '}
              <span
                className={
                  lcoeDelta.tone === 'favorable'
                    ? 'font-semibold text-[#14532D] dark:text-[#4ADE80]'
                    : lcoeDelta.tone === 'tradeoff'
                    ? 'font-semibold text-[#B91C1C] dark:text-[#F87171]'
                    : 'text-[#52645D] dark:text-[#9EB3A9]'
                }
              >
                {lcoeDelta.text}
              </span>
              {' · '}Cost diff:{' '}
              <span
                className={
                  capexDelta.tone === 'favorable'
                    ? 'font-semibold text-[#14532D] dark:text-[#4ADE80]'
                    : capexDelta.tone === 'tradeoff'
                    ? 'font-semibold text-[#B91C1C] dark:text-[#F87171]'
                    : 'text-[#52645D] dark:text-[#9EB3A9]'
                }
              >
                {capexDelta.text}
              </span>
              {' · '}Peak shave:{' '}
              <span
                className={
                  peakDelta.tone === 'favorable'
                    ? 'font-semibold text-[#14532D] dark:text-[#4ADE80]'
                    : peakDelta.tone === 'tradeoff'
                    ? 'font-semibold text-[#B91C1C] dark:text-[#F87171]'
                    : 'text-[#52645D] dark:text-[#9EB3A9]'
                }
              >
                {peakDelta.text}
              </span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52645D] whitespace-nowrap shrink-0 dark:text-[#9EB3A9]">
            <span>{drawerOpen ? 'Hide Table' : 'Show Table'}</span>
            {drawerOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </span>
        </button>

        {/* High-Density Tabular Comparison Matrix */}
        {drawerOpen && (
          <div className="max-h-[228px] overflow-auto border-t border-[#E6ECE9] px-4 pb-3 lg:px-6 dark:border-[#1F3029]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-white dark:bg-[#101A16]">
                <tr className="border-b border-[#DCE3DF] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64746E] dark:border-[#1F3029] dark:text-[#8DA398]">
                  <th className="py-2 pr-4">Metric</th>
                  <th className="py-2 pr-4">
                    Left · {leftScenario.title} ({STRATEGY_META[leftStrategy].shortLabel})
                  </th>
                  <th className="py-2 pr-4">
                    Right · {rightScenario.title} ({STRATEGY_META[rightStrategy].shortLabel})
                  </th>
                  <th className="py-2 text-right">Difference (Right vs Left)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] dark:divide-[#192822]">
                {comparisonRows.map((row) => {
                  const deltaClass =
                    row.delta.tone === 'favorable'
                      ? 'text-[#14532D] dark:text-[#4ADE80]'
                      : row.delta.tone === 'tradeoff'
                      ? 'text-[#B91C1C] dark:text-[#F87171]'
                      : 'text-[#52645D] dark:text-[#9EB3A9]';
                  return (
                    <tr key={row.metric} className="hover:bg-[#FAFBFB] dark:hover:bg-[#14211C]">
                      <td className="py-1.5 pr-4 font-medium text-[#33413B] dark:text-[#B8C9C0]">
                        <span className="inline-flex items-center">
                          <span>{row.metric}</span>
                          {row.term && <InfoTooltip term={row.term} size={12} />}
                        </span>
                      </td>
                      <td className="py-1.5 pr-4 font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                        {row.left}
                      </td>
                      <td className="py-1.5 pr-4 font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                        {row.right}
                      </td>
                      <td className={`py-1.5 text-right font-mono tabular-nums font-semibold ${deltaClass}`}>
                        <span>{row.delta.text}</span>
                        <span className="ml-2 font-sans text-[10.5px] font-normal text-[#64746E] dark:text-[#8DA398]">
                          ({row.delta.context})
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
