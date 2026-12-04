import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { useGeospatialData } from './hooks/useGeospatialData';
import { SpatialMap3D } from './components/SpatialMap3D';
import { FloatingControlBar, type ScaleTabItem } from './components/FloatingControlBar';
import { ExecutiveSidebar, type SidebarTabKey } from './components/sidebar/ExecutiveSidebar';
import { HowItWorksModal } from './components/HowItWorksModal';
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
  buildFifthSettlementParcelScenario,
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
  fifth_settlement_parcel: '5th Sett. Parcel (597)',
};

const AL_DYAR_BOUNDS: [[number, number], [number, number]] = [
  [31.452, 30.002],
  [31.486, 30.028],
];

const FIFTH_SETTLEMENT_BOUNDS: [[number, number], [number, number]] = [
  [31.422, 29.998],
  [31.456, 30.024],
];

export function App() {
  const { scenariosData, role2Summary, role2Hardware, loading, error, uploadScenariosFile } =
    useGeospatialData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Role & Navigation State (Default: Solar EPC full access, Al Dyar Compound active)
  const [activeRole, setActiveRole] = useState<UserRole>('solar_company');
  const [activeScaleKey, setActiveScaleKey] = useState<string>('al_dyar_compound');
  const [activeTab, setActiveTab] = useState<SidebarTabKey>('overview');
  const [cameraCounter, setCameraCounter] = useState<number>(0);

  // Map Visual Toggles
  const [showSatellite, setShowSatellite] = useState<boolean>(false);
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [howItWorksOpen, setHowItWorksOpen] = useState<boolean>(false);
  const [pinnedBuilding, setPinnedBuilding] = useState<BuildingFeature | null>(null);
  const [compoundRoleFilter, setCompoundRoleFilter] = useState<string>('all');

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
    bessRatioKwhPerKwp: 1.0,
    capAt500Kw: false,
  });

  // Build scenarios map including derived 5th Settlement Developer Parcel
  const scenarioMap = useMemo(() => {
    const map = new Map<string, ScenarioData>();
    if (!scenariosData) return map;
    for (const s of scenariosData.scenarios) {
      map.set(s.key, s);
    }
    const district = map.get('district_heatmap');
    if (district) {
      map.set('fifth_settlement_parcel', buildFifthSettlementParcelScenario(district));
    }
    return map;
  }, [scenariosData]);

  // Determine available & locked scale tabs per Role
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
      const devAllowed = new Set(['1_house', '3_houses', '10_cluster', 'fifth_settlement_parcel']);
      return [
        ...baseKeys.map((key) => ({
          key,
          label: SCALE_LABELS[key] || key,
          locked: !devAllowed.has(key),
        })),
        {
          key: 'fifth_settlement_parcel',
          label: SCALE_LABELS.fifth_settlement_parcel,
          locked: false,
        },
      ];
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
    },
    [clearCustomSelection]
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
        const devAllowed = new Set(['1_house', '3_houses', '10_cluster', 'fifth_settlement_parcel']);
        if (!devAllowed.has(activeScaleKey)) {
          setActiveScaleKey('10_cluster');
          setCameraCounter((c) => c + 1);
        }
      } else {
        if (activeScaleKey === 'fifth_settlement_parcel') {
          setActiveScaleKey('district_heatmap');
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
        // Switch automatically to District Heatmap if currently on 1-house so full New Cairo is selectable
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
    if (activeRole === 'developer') return FIFTH_SETTLEMENT_BOUNDS;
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
        onChangeRole={handleChangeRole}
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
        config={analysisConfig}
        onChangeConfig={setAnalysisConfig}
        analysis={customAnalysis}
      />

      {/* Executive 400px Right Sidebar with 5 Tabs */}
      <ExecutiveSidebar
        scenario={activeScenario}
        metadata={scenariosData.metadata}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        activeRole={activeRole}
        role2Summary={role2Summary}
        role2Hardware={role2Hardware}
      />

      {/* Animated SVG "How It Works" Modal */}
      <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
    </main>
  );
}

export default App;
