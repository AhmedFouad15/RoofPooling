import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useGeospatialData } from './hooks/useGeospatialData';
import { SpatialMap3D } from './components/SpatialMap3D';
import { FloatingControlBar, type ScaleTabItem } from './components/FloatingControlBar';
import { ExecutiveSidebar, type SidebarTabKey } from './components/sidebar/ExecutiveSidebar';
import {
  computeAnnualDemandPerHome,
  type OnboardingState,
} from './components/sidebar/OnboardingCoverageTab';
import { HowItWorksModal } from './components/HowItWorksModal';
import { RoleSelectionModal } from './components/RoleSelectionModal';
import { CustomAreaAnalyzerDrawer } from './components/CustomAreaAnalyzerDrawer';
import type {
  AnalysisConfig,
  BuildingFeature,
  ScenarioData,
  SelectionToolMode,
  UserRole,
} from './types/geospatial';
import {
  analyzeCustomSelection,
  autoSelectTopNRoofsUnder500Kw,
  getFeatureCentroid,
  haversineMeters,
  pointInPolygon,
} from './utils/spatialAnalysis';

const SCALE_LABELS: Record<string, string> = {
  '1_house': '1. 1 House',
  '3_houses': '2. 3 Houses',
  '10_cluster': '3. 10 Buildings',
  al_dyar_compound: '4. Al Dyar (493 kWp)',
  district_heatmap: '5. District Heatmap',
};

const AL_DYAR_BOUNDS: [[number, number], [number, number]] = [
  [31.452, 30.002],
  [31.486, 30.028],
];

const DEVELOPER_OWNED_BOUNDS: [[number, number], [number, number]] = [
  [31.420, 29.996],
  [31.488, 30.030],
];

const DEVELOPER_ALLOWED_SCALES = new Set([
  '1_house',
  '3_houses',
  '10_cluster',
  'al_dyar_compound',
]);

export function App() {
  const {
    scenariosData,
    analyticsData,
    role2Summary,
    role2Hardware,
    loading,
    error,
    uploadScenariosFile,
  } = useGeospatialData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Role & Navigation State (Default: Solar EPC full access, Al Dyar Compound active)
  const [activeRole, setActiveRole] = useState<UserRole>('solar_company');
  const [roleModalOpen, setRoleModalOpen] = useState<boolean>(false);
  const [activeScaleKey, setActiveScaleKey] = useState<string>('al_dyar_compound');
  const [activeTab, setActiveTab] = useState<SidebarTabKey>('overview');
  const [cameraCounter, setCameraCounter] = useState<number>(0);

  // Map Visual Toggles
  const [showSatellite, setShowSatellite] = useState<boolean>(false);
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [howItWorksOpen, setHowItWorksOpen] = useState<boolean>(false);
  const [pinnedBuilding, setPinnedBuilding] = useState<BuildingFeature | null>(null);
  const [compoundRoleFilter, setCompoundRoleFilter] = useState<string>('all');

  // EEHC / CAPMAS Resident Onboarding State
  const [onboardingState, setOnboardingState] = useState<OnboardingState>({
    numProperties: 90,
    residentsPerProperty: 4,
    tierId: 'new_cairo_compound',
    useBillOverride: false,
    monthlyBillEgp: 2500,
    overrideTariff: 2.79,
  });

  // Solar EPC Custom Area Selection & Analysis State
  const [analyzerOpen, setAnalyzerOpen] = useState<boolean>(false);
  const [selectionMode, setSelectionMode] = useState<SelectionToolMode>('inspect');
  const [radiusCenter, setRadiusCenter] = useState<[number, number] | null>(null);
  const [radiusMeters, setRadiusMeters] = useState<number>(160);
  const [polygonVertices, setPolygonVertices] = useState<[number, number][]>([]);
  const [polygonClosed, setPolygonClosed] = useState<boolean>(false);
  const [pickedIds, setPickedIds] = useState<Set<number>>(new Set());
  const [analysisConfig, setAnalysisConfig] = useState<AnalysisConfig>({
    minSolarScore: 70,
    maxShadingPct: 10,
    minUsableAreaM2: 40,
    bessRatioKwhPerKwp: 1.0,
    capAt500Kw: false,
  });

  // Build scenarios map from live /data/scenarios.json
  const scenarioMap = useMemo(() => {
    const map = new Map<string, ScenarioData>();
    if (!scenariosData) return map;
    for (const s of scenariosData.scenarios) {
      map.set(s.key, s);
    }
    return map;
  }, [scenariosData]);

  // Determine available & locked scale tabs per Role (aligned with RoleSelectionModal)
  const scaleTabs = useMemo<ScaleTabItem[]>(() => {
    if (!scenariosData) return [];
    const baseKeys = scenariosData.scenarios.map((s) => s.key);

    if (activeRole === 'compound_rep') {
      return baseKeys.map((key) => ({
        key,
        label: SCALE_LABELS[key] || key,
        locked: key !== 'al_dyar_compound',
      }));
    }

    if (activeRole === 'developer') {
      return baseKeys.map((key) => ({
        key,
        label: SCALE_LABELS[key] || key,
        locked: !DEVELOPER_ALLOWED_SCALES.has(key),
      }));
    }

    // Solar Company: Full unrestricted access to all 5 scales
    return baseKeys.map((key) => ({
      key,
      label: SCALE_LABELS[key] || key,
      locked: false,
    }));
  }, [scenariosData, activeRole]);

  const activeScenario = useMemo<ScenarioData | null>(() => {
    if (!scenariosData) return null;
    return (
      scenarioMap.get(activeScaleKey) ||
      scenarioMap.get('al_dyar_compound') ||
      scenariosData.scenarios[0] ||
      null
    );
  }, [scenariosData, scenarioMap, activeScaleKey]);

  const maxProperties = useMemo(() => {
    const total = activeScenario?.kpis.buildings_total ?? 894;
    return Math.max(1, total);
  }, [activeScenario]);

  const clearCustomSelection = useCallback(() => {
    setRadiusCenter(null);
    setPolygonVertices([]);
    setPolygonClosed(false);
    setPickedIds(new Set());
  }, []);

  const handleSelectScale = useCallback(
    (key: string) => {
      setActiveScaleKey(key);
      setPinnedBuilding(null);
      clearCustomSelection();
      setCameraCounter((c) => c + 1);
      const nextScenario = scenarioMap.get(key);
      if (nextScenario) {
        const cap = Math.max(1, nextScenario.kpis.buildings_total || 894);
        setOnboardingState((prev) => ({
          ...prev,
          numProperties: Math.min(prev.numProperties, cap),
        }));
      }
    },
    [clearCustomSelection, scenarioMap]
  );

  const handleChangeRole = useCallback(
    (nextRole: UserRole) => {
      setActiveRole(nextRole);
      setPinnedBuilding(null);
      clearCustomSelection();
      setCompoundRoleFilter('all');

      if (nextRole !== 'solar_company') {
        setAnalyzerOpen(false);
        setSelectionMode('inspect');
      }

      if (nextRole === 'compound_rep') {
        setActiveScaleKey('al_dyar_compound');
        setCameraCounter((c) => c + 1);
      } else if (nextRole === 'developer') {
        if (!DEVELOPER_ALLOWED_SCALES.has(activeScaleKey)) {
          setActiveScaleKey('al_dyar_compound');
          setCameraCounter((c) => c + 1);
        }
      }
    },
    [activeScaleKey, clearCustomSelection]
  );

  const handleToggleAnalyzer = useCallback(() => {
    setAnalyzerOpen((prev) => {
      const next = !prev;
      if (next) {
        if (activeScaleKey === '1_house' || activeScaleKey === '3_houses') {
          setActiveScaleKey('district_heatmap');
          setCameraCounter((c) => c + 1);
        }
        setSelectionMode('radius');
      } else {
        setSelectionMode('inspect');
        clearCustomSelection();
      }
      return next;
    });
  }, [activeScaleKey, clearCustomSelection]);

  const handleAutoSelectTop500Kw = useCallback(() => {
    if (!activeScenario) return;
    const ids = autoSelectTopNRoofsUnder500Kw(activeScenario.geojson.features, analysisConfig, 495);
    setRadiusCenter(null);
    setPolygonVertices([]);
    setPolygonClosed(false);
    setSelectionMode('multipick');
    setPickedIds(new Set(ids));
  }, [activeScenario, analysisConfig]);

  const handleMapClick = useCallback(
    (lngLat: [number, number]) => {
      if (selectionMode === 'radius') {
        setRadiusCenter(lngLat);
      } else if (selectionMode === 'polygon') {
        if (polygonClosed) {
          setPolygonVertices([lngLat]);
          setPolygonClosed(false);
        } else {
          setPolygonVertices((prev) => [...prev, lngLat]);
        }
      }
    },
    [selectionMode, polygonClosed]
  );

  const handleBuildingClick = useCallback(
    (feature: BuildingFeature) => {
      if (selectionMode === 'multipick') {
        setPickedIds((prev) => {
          const next = new Set(prev);
          if (next.has(feature.properties.id)) {
            next.delete(feature.properties.id);
          } else {
            next.add(feature.properties.id);
          }
          return next;
        });
      }
    },
    [selectionMode]
  );

  // Compute captured buildings for Solar EPC Custom Area Analyzer
  const capturedFeatures = useMemo<BuildingFeature[]>(() => {
    if (!activeScenario || !analyzerOpen) return [];
    const features = activeScenario.geojson.features;

    if (selectionMode === 'radius' && radiusCenter) {
      return features.filter(
        (f) => haversineMeters(getFeatureCentroid(f), radiusCenter) <= radiusMeters
      );
    }

    if (selectionMode === 'polygon' && polygonClosed && polygonVertices.length >= 3) {
      return features.filter((f) => pointInPolygon(getFeatureCentroid(f), polygonVertices));
    }

    if (selectionMode === 'multipick' && pickedIds.size > 0) {
      return features.filter((f) => pickedIds.has(f.properties.id));
    }

    return [];
  }, [
    activeScenario,
    analyzerOpen,
    selectionMode,
    radiusCenter,
    radiusMeters,
    polygonClosed,
    polygonVertices,
    pickedIds,
  ]);

  const customAnalysis = useMemo(
    () =>
      analyzeCustomSelection(
        capturedFeatures,
        analysisConfig,
        activeScenario?.geojson.features || capturedFeatures,
        activeScenario?.roads || []
      ),
    [capturedFeatures, analysisConfig, activeScenario]
  );

  const hasActiveCustomSelection = analyzerOpen && capturedFeatures.length > 0;

  // Dynamic live solar supply powering OnboardingCoverageTab across all 3 roles & custom EPC selections
  const { availableSolarKwh, availableSolarSourceLabel } = useMemo(() => {
    if (hasActiveCustomSelection && customAnalysis.annualYieldKwh > 0) {
      return {
        availableSolarKwh: customAnalysis.annualYieldKwh,
        availableSolarSourceLabel: `Custom EPC Pool (${customAnalysis.selectedHosts.length} hosts · ${customAnalysis.totalSolarKwp.toFixed(1)} kWp)`,
      };
    }
    if (!activeScenario) {
      return {
        availableSolarKwh: 925525,
        availableSolarSourceLabel: 'Al Dyar Compact Pool (26 hosts · 493.2 kWp)',
      };
    }
    if (activeScenario.key === 'al_dyar_compound') {
      const livePv = Number(
        analyticsData?.dispatch8760?.scenarios?.al_dyar_compound_liquid_cooled?.pv_annual_kwh ??
          role2Summary?.al_dyar_recommended_design?.dispatch?.annual_pv_kwh ??
          925525
      );
      return {
        availableSolarKwh: livePv,
        availableSolarSourceLabel: `Al Dyar Compact Pool (${activeScenario.kpis.pooled_hosts} hosts · ${activeScenario.kpis.solar_kwp})`,
      };
    }
    const pooled = activeScenario.geojson.features.filter(
      (f) => f.properties.role === 'pooled_host' || f.properties.role === 'high_roi'
    );
    const poolFeatures = pooled.length > 0 ? pooled : activeScenario.geojson.features;
    const sumKwh = poolFeatures.reduce((s, f) => s + (f.properties.annual_kwh_potential || 0), 0);
    return {
      availableSolarKwh: Math.max(1, sumKwh),
      availableSolarSourceLabel: `${activeScenario.title} (${activeScenario.kpis.solar_kwp})`,
    };
  }, [hasActiveCustomSelection, customAnalysis, activeScenario, analyticsData, role2Summary]);

  // Summary for Solar EPC Site Audit JSON export
  const onboardingSummary = useMemo(() => {
    const demandPerHome = computeAnnualDemandPerHome(onboardingState);
    const annualDemandKwh = Math.max(1, onboardingState.numProperties * demandPerHome);
    const rawRatio = availableSolarKwh / annualDemandKwh;
    const estimatedCoveragePct =
      onboardingState.numProperties === 1
        ? Math.min(51.3, Math.round(rawRatio * 65.1 * 10) / 10)
        : Math.min(85, Math.round(rawRatio * 65.1 * 10) / 10);
    return {
      numProperties: onboardingState.numProperties,
      annualDemandKwh,
      estimatedCoveragePct,
    };
  }, [onboardingState, availableSolarKwh]);

  const customHostIds = useMemo(
    () => new Set(customAnalysis.selectedHosts.map((f) => f.properties.id)),
    [customAnalysis.selectedHosts]
  );
  const customOfftakerIds = useMemo(
    () => new Set(customAnalysis.offTakers.map((f) => f.properties.id)),
    [customAnalysis.offTakers]
  );
  const customShadedIds = useMemo(
    () => new Set(customAnalysis.shadedExcluded.map((f) => f.properties.id)),
    [customAnalysis.shadedExcluded]
  );

  const roleMaxBounds = useMemo(() => {
    if (activeRole === 'compound_rep') return AL_DYAR_BOUNDS;
    if (activeRole === 'developer') return DEVELOPER_OWNED_BOUNDS;
    return null;
  }, [activeRole]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadScenariosFile(file);
    }
  };

  if (loading) {
    return (
      <div className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#0B111B] text-slate-200">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.08),transparent_40%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'linear-gradient(rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.35) 1px, transparent 1px)', backgroundSize: '44px 44px' }} />
        <div className="relative flex flex-col items-center gap-4 rounded-2xl border border-slate-700/60 bg-[#0F1724]/90 px-10 py-8 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
            </div>
            <div>
              <div className="text-[15px] font-extrabold tracking-[0.04em] text-white">ROOF POOLING</div>
              <div className="text-[10px] font-semibold tracking-[0.14em] text-emerald-400 uppercase">New Cairo · Role 2 Engine</div>
            </div>
          </div>
          <div className="h-px w-full bg-gradient-to-r from-transparent via-slate-600/70 to-transparent" />
          <div className="text-center">
            <div className="text-sm font-semibold text-slate-100">Loading 3D geospatial workspace</div>
            <div className="mt-1 font-mono text-[10.5px] tracking-wide text-slate-400">
              GlobalBuildingAtlas LoD1 · PVGIS v5.3 SARAH3 · 8,760h LFP dispatch
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !scenariosData || !activeScenario) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#0B111B] p-6 text-slate-200">
        <div className="max-w-md rounded-xl border border-slate-800 bg-[#0F1724] p-6 text-center">
          <div className="text-sm font-bold text-white">Geospatial Scenario File Required</div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {error || 'Could not locate /data/scenarios.json.'} Upload a verified{' '}
            <span className="font-mono text-slate-200">scenarios.json</span> dataset below to launch
            the 3D New Cairo dashboard.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Load scenarios.json</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0B111B]">
      {/* Full-Viewport 3D MapLibre + Deck.gl Canvas */}
      <SpatialMap3D
        scenarioKey={activeScenario.key}
        geojson={activeScenario.geojson}
        roads={activeScenario.roads}
        arcs={activeScenario.arcs}
        bess={activeScenario.bess}
        camera={activeScenario.camera}
        cameraTrigger={`${activeScenario.key}-${cameraCounter}`}
        showSatellite={showSatellite}
        showArcs={showArcs}
        maxBounds={roleMaxBounds}
        roleFilter={activeRole === 'compound_rep' ? compoundRoleFilter : null}
        pinnedBuilding={pinnedBuilding}
        onPinBuilding={setPinnedBuilding}
        selectionMode={analyzerOpen ? selectionMode : 'inspect'}
        customHostIds={customHostIds}
        customOfftakerIds={customOfftakerIds}
        customShadedIds={customShadedIds}
        hasActiveCustomSelection={hasActiveCustomSelection}
        radiusCenter={radiusCenter}
        radiusMeters={radiusMeters}
        polygonVertices={polygonVertices}
        polygonClosed={polygonClosed}
        customBessHub={customAnalysis.bessHub}
        customArcs={customAnalysis.arcs}
        onBuildingClick={handleBuildingClick}
        onMapClick={handleMapClick}
      />

      {/* Top Floating Executive Control Bar (Left of Right Sidebar) */}
      <FloatingControlBar
        activeRole={activeRole}
        onOpenRoleModal={() => setRoleModalOpen(true)}
        scales={scaleTabs}
        activeScaleKey={activeScenario.key}
        onSelectScale={handleSelectScale}
        showSatellite={showSatellite}
        onToggleSatellite={() => setShowSatellite((s) => !s)}
        showArcs={showArcs}
        onToggleArcs={() => setShowArcs((a) => !a)}
        onOpenHowItWorks={() => setHowItWorksOpen(true)}
        analyzerOpen={analyzerOpen}
        onToggleAnalyzer={handleToggleAnalyzer}
        compoundRoleFilter={compoundRoleFilter}
        onChangeCompoundRoleFilter={setCompoundRoleFilter}
      />

      {/* Optional Solar EPC Custom Area Analyzer Drawer */}
      <CustomAreaAnalyzerDrawer
        open={analyzerOpen && activeRole === 'solar_company'}
        onClose={() => {
          setAnalyzerOpen(false);
          setSelectionMode('inspect');
          clearCustomSelection();
        }}
        selectionMode={selectionMode}
        onChangeSelectionMode={(m) => {
          clearCustomSelection();
          setSelectionMode(m);
        }}
        radiusMeters={radiusMeters}
        onChangeRadiusMeters={setRadiusMeters}
        polygonVertexCount={polygonVertices.length}
        polygonClosed={polygonClosed}
        onClosePolygon={() => setPolygonClosed(true)}
        onClearSelection={clearCustomSelection}
        onAutoSelectTop500Kw={handleAutoSelectTop500Kw}
        config={analysisConfig}
        onChangeConfig={setAnalysisConfig}
        analysis={customAnalysis}
        onboardingSummary={onboardingSummary}
      />

      {/* Executive 400px Right Sidebar with 6 Tabs (incl. Onboarding & Hardware BOM) */}
      <ExecutiveSidebar
        scenario={activeScenario}
        metadata={scenariosData.metadata}
        analyticsData={analyticsData}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        activeRole={activeRole}
        role2Summary={role2Summary}
        role2Hardware={role2Hardware}
        onboardingState={onboardingState}
        onChangeOnboardingState={setOnboardingState}
        availableSolarKwh={availableSolarKwh}
        availableSolarSourceLabel={availableSolarSourceLabel}
        maxProperties={maxProperties}
      />

      {/* 3-Role Workspace Access Portal Modal */}
      <RoleSelectionModal
        open={roleModalOpen}
        activeRole={activeRole}
        onSelectRole={handleChangeRole}
        onClose={() => setRoleModalOpen(false)}
      />

      {/* Animated SVG "How It Works" Modal */}
      <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
    </main>
  );
}

export default App;
