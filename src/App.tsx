import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Upload, X } from 'lucide-react';
import { useTheme } from './lib/themeContext';
import { useAuth } from './lib/authContext';
import { useGeospatialData } from './hooks/useGeospatialData';
import { LandingPage } from './components/LandingPage';
import { OnboardingFlow } from './components/OnboardingFlow';
import { TopNavBar, type WorkspaceSection } from './components/TopNavBar';
import { LeftControlPanel, type ScaleItem } from './components/LeftControlPanel';
import { SpatialMap3D, type BasemapMode, type MapColorMode } from './components/SpatialMap3D';
import { SplitCompareView } from './components/SplitCompareView';
import { HardwareWorkspaceView } from './components/HardwareWorkspaceView';
import { AnalysisWorkspaceView } from './components/AnalysisWorkspaceView';
import { ReportExportView } from './components/ReportExportView';
import { SolpoolLogo } from './components/SolpoolLogo';
import { InfoTooltip } from './components/InfoTooltip';
import {
  computeAnnualDemandPerHome,
  type OnboardingState,
} from './components/sidebar/OnboardingCoverageTab';
import { HowItWorksModal } from './components/HowItWorksModal';
import { RoleSelectionModal } from './components/RoleSelectionModal';
import { VERIFIED_HARDWARE_PAYLOAD } from './data/verifiedRole2Data';
import type {
  AnalysisConfig,
  BuildingFeature,
  OptimizationStrategyKey,
  ScenarioData,
  SelectionToolMode,
  UserRole,
} from './types/geospatial';
import { resolveScenarioStrategy } from './utils/optimizationEngine';
import {
  analyzeCustomSelection,
  autoSelectTopNRoofsUnder500Kw,
  getFeatureCentroid,
  haversineMeters,
  pointInPolygon,
} from './utils/spatialAnalysis';

const SCALE_META: Record<string, { tier: string; title: string; subtitle: string }> = {
  '1_house': {
    tier: 'Single',
    title: 'Single House',
    subtitle: '1 villa · Individual PV baseline',
  },
  '3_houses': {
    tier: 'Micro-Pool',
    title: 'Micro-Pool (3 Villas)',
    subtitle: '3 neighbors · Shared micro-hub',
  },
  '10_cluster': {
    tier: 'Micro-Pool',
    title: 'Block Cluster (10 Units)',
    subtitle: '10 buildings · Street-level pool',
  },
  al_dyar_compound: {
    tier: 'Compound',
    title: 'Residential Compound',
    subtitle: 'Al Dyar · 894 roofs · 493.2 kWp',
  },
  district_heatmap: {
    tier: 'District',
    title: 'District / City Scale',
    subtitle: 'New Cairo · 1,491 roofs · 20.5 MWp',
  },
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

  // App Screen State: Landing -> Auth (Sign Up / Log In) -> First-Time Onboarding -> Workspace
  const [appView, setAppView] = useState<'landing' | 'auth' | 'onboarding' | 'workspace'>('landing');
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('map');
  const { user, profile, updateSavedRole, signOutUser } = useAuth();

  // Collapsible Left Planning Panel (open on desktop, collapsed on narrow screens)
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 1024
  );

  // Role & Scenario State
  const [activeRole, setActiveRole] = useState<UserRole>('solar_company');
  const [roleModalOpen, setRoleModalOpen] = useState<boolean>(false);
  const [activeScaleKey, setActiveScaleKey] = useState<string>('al_dyar_compound');
  const [activeStrategy, setActiveStrategy] = useState<OptimizationStrategyKey>('balanced_pareto');
  const [cameraCounter, setCameraCounter] = useState<number>(0);

  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Map Visual Controls (Satellite Clarity default)
  const [basemapMode, setBasemapMode] = useState<BasemapMode>('satellite');
  const [is3DView, setIs3DView] = useState<boolean>(true);
  const [colorMode, setColorMode] = useState<MapColorMode>('network');
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [howItWorksOpen, setHowItWorksOpen] = useState<boolean>(false);
  const [pinnedBuilding, setPinnedBuilding] = useState<BuildingFeature | null>(null);
  const [compoundRoleFilter, setCompoundRoleFilter] = useState<string>('all');

  // Keep map basemap synced when switching Light <-> Dark (preserving Satellite if explicitly chosen)
  useEffect(() => {
    setBasemapMode((prev) => {
      if (prev === 'satellite') return prev;
      return theme === 'dark' ? 'dark' : 'light';
    });
  }, [theme]);

  // Sync saved user role preference from Firestore profile
  useEffect(() => {
    if (profile?.role) {
      setActiveRole(profile.role);
    }
  }, [profile?.role]);

  // EEHC / CAPMAS Coverage State
  const [onboardingState, setOnboardingState] = useState<OnboardingState>({
    numProperties: 90,
    residentsPerProperty: 4,
    tierId: 'new_cairo_compound',
    useBillOverride: false,
    monthlyBillEgp: 2500,
    overrideTariff: 2.79,
  });

  // Energy Pool Builder & Custom Site Analysis State
  const [poolName, setPoolName] = useState<string>('Al Dyar North Pool');
  const [poolToolsOpen, setPoolToolsOpen] = useState<boolean>(false);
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

  const scenarioMap = useMemo(() => {
    const map = new Map<string, ScenarioData>();
    if (!scenariosData) return map;
    for (const s of scenariosData.scenarios) {
      map.set(s.key, s);
    }
    return map;
  }, [scenariosData]);

  // Role-scoped scale access
  const scaleItems = useMemo<ScaleItem[]>(() => {
    if (!scenariosData) return [];
    return scenariosData.scenarios.map((s) => {
      const meta = SCALE_META[s.key] || {
        tier: s.scale_tag,
        title: s.title,
        subtitle: s.subtitle,
      };
      const locked =
        activeRole === 'compound_rep'
          ? s.key !== 'al_dyar_compound'
          : activeRole === 'developer'
          ? !DEVELOPER_ALLOWED_SCALES.has(s.key)
          : false;
      return {
        key: s.key,
        tier: meta.tier,
        title: meta.title,
        subtitle: meta.subtitle,
        locked,
      };
    });
  }, [scenariosData, activeRole]);

  const allowedScaleKeys = useMemo(
    () => new Set(scaleItems.filter((item) => !item.locked).map((item) => item.key)),
    [scaleItems]
  );

  const rawActiveScenario = useMemo<ScenarioData | null>(() => {
    if (!scenariosData) return null;
    return (
      scenarioMap.get(activeScaleKey) ||
      scenarioMap.get('al_dyar_compound') ||
      scenariosData.scenarios[0] ||
      null
    );
  }, [scenariosData, scenarioMap, activeScaleKey]);

  const activeScenario = useMemo<ScenarioData | null>(() => {
    if (!rawActiveScenario) return null;
    return resolveScenarioStrategy(rawActiveScenario, activeStrategy, analyticsData);
  }, [rawActiveScenario, activeStrategy, analyticsData]);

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
      if (user) {
        void updateSavedRole(nextRole).catch(() => {});
      }

      if (nextRole === 'compound_rep') {
        setPoolToolsOpen(false);
        setSelectionMode('inspect');
        setActiveScaleKey('al_dyar_compound');
        setCameraCounter((c) => c + 1);
      } else if (nextRole === 'developer') {
        if (!DEVELOPER_ALLOWED_SCALES.has(activeScaleKey)) {
          setActiveScaleKey('al_dyar_compound');
          setCameraCounter((c) => c + 1);
        }
      }
    },
    [activeScaleKey, clearCustomSelection, updateSavedRole, user]
  );

  const handleTogglePoolTools = useCallback(() => {
    setPoolToolsOpen((prev) => {
      const next = !prev;
      if (next) {
        setSelectionMode('multipick');
      } else {
        setSelectionMode('inspect');
        clearCustomSelection();
      }
      return next;
    });
  }, [clearCustomSelection]);

  const handleAutoSelectTop500Kw = useCallback(() => {
    if (!activeScenario) return;
    const ids = autoSelectTopNRoofsUnder500Kw(activeScenario.geojson.features, analysisConfig, 495);
    setRadiusCenter(null);
    setPolygonVertices([]);
    setPolygonClosed(false);
    setPoolToolsOpen(true);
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

  const handlePinBuilding = useCallback((feature: BuildingFeature | null) => {
    setPinnedBuilding(feature);
  }, []);

  const handleBuildingClick = useCallback(
    (feature: BuildingFeature) => {
      if (poolToolsOpen && selectionMode === 'multipick') {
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
    [poolToolsOpen, selectionMode]
  );

  const handleTogglePinnedInPool = useCallback(
    (feature: BuildingFeature) => {
      if (!poolToolsOpen) {
        setPoolToolsOpen(true);
        setSelectionMode('multipick');
        setRadiusCenter(null);
        setPolygonVertices([]);
        setPolygonClosed(false);
      } else if (selectionMode !== 'multipick') {
        setSelectionMode('multipick');
      }

      setPickedIds((prev) => {
        const next = new Set(prev);
        if (next.has(feature.properties.id)) {
          next.delete(feature.properties.id);
        } else {
          next.add(feature.properties.id);
        }
        return next;
      });
    },
    [poolToolsOpen, selectionMode]
  );

  const handleRemoveCapturedBuilding = useCallback((id: number) => {
    setPickedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // Captured buildings for custom Energy Pool Builder
  const capturedFeatures = useMemo<BuildingFeature[]>(() => {
    if (!activeScenario || !poolToolsOpen) return [];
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
    poolToolsOpen,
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

  const hasActiveCustomSelection = poolToolsOpen && capturedFeatures.length > 0;

  // Dynamic live solar supply across all roles & custom pools
  const { availableSolarKwh, availableSolarSourceLabel } = useMemo(() => {
    if (hasActiveCustomSelection && customAnalysis.annualYieldKwh > 0) {
      return {
        availableSolarKwh: customAnalysis.annualYieldKwh,
        availableSolarSourceLabel: `${poolName || 'Custom Pool'} (${customAnalysis.selectedHosts.length} hosts · ${customAnalysis.totalSolarKwp.toFixed(1)} kWp)`,
      };
    }
    if (!activeScenario) {
      return {
        availableSolarKwh: 925525,
        availableSolarSourceLabel: 'Al Dyar Compact Pool (26 hosts · 493.2 kWp)',
      };
    }
    if (activeScenario.numericMetrics?.annualYieldKwh) {
      return {
        availableSolarKwh: activeScenario.numericMetrics.annualYieldKwh,
        availableSolarSourceLabel: `${activeScenario.title} — ${activeScenario.activeStrategy?.shortLabel || 'Balanced'} (${activeScenario.kpis.pooled_hosts} hosts · ${activeScenario.kpis.solar_kwp})`,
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
  }, [hasActiveCustomSelection, customAnalysis, poolName, activeScenario, analyticsData, role2Summary]);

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

  const liveHardware = role2Hardware ?? VERIFIED_HARDWARE_PAYLOAD;
  const liveMaxVdrop =
    activeScenario?.numericMetrics?.maxVdropPct ??
    analyticsData?.cableAudit?.sites?.al_dyar_compound?.cable_audit?.max_vdrop_pct ??
    role2Summary?.al_dyar_recommended_design?.cable_audit.max_vdrop_pct ??
    2.46;

  const canEditPool = activeRole === 'solar_company' || activeRole === 'developer';
  const isPinnedInPool = pinnedBuilding ? pickedIds.has(pinnedBuilding.properties.id) : false;

  const handleExploreClick = () => {
    if (!user) {
      setAppView('auth');
      return;
    }
    if (profile && !profile.onboardingCompleted) {
      setAppView('onboarding');
      return;
    }
    setActiveSection('map');
    setAppView('workspace');
  };

  const handleEnterDemo = () => {
    setActiveScaleKey('al_dyar_compound');
    setActiveSection('map');
    setShowArcs(true);
    setColorMode('network');
    setIs3DView(true);
    setAppView('workspace');
    setCameraCounter((c) => c + 1);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAppView('landing');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadScenariosFile(file);
    }
  };

  // Welcome Landing Page + Left-Sliding Auth Panel over the Same Continuous Background
  if (appView === 'landing' || appView === 'auth') {
    return (
      <>
        <LandingPage
          onExplore={handleExploreClick}
          onViewDemo={handleEnterDemo}
          onOpenHowItWorks={() => setHowItWorksOpen(true)}
          authOpen={appView === 'auth'}
          onCloseAuth={() => setAppView('landing')}
          onAuthenticated={(needsOnboarding) => {
            if (needsOnboarding) {
              setAppView('onboarding');
            } else {
              setActiveSection('map');
              setAppView('workspace');
            }
          }}
        />
        <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
      </>
    );
  }

  // First-Time Onboarding Flow (~2 min, under 3 min max)
  if (appView === 'onboarding') {
    return (
      <OnboardingFlow
        initialStep={profile?.onboardingStep ?? 0}
        initialRole={profile?.role ?? activeRole}
        onFinish={(chosenRole, startSection) => {
          handleChangeRole(chosenRole);
          setActiveSection(startSection);
          setAppView('workspace');
        }}
      />
    );
  }

  // Solpool Loading State
  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#F7F9F8] px-6 text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0]">
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#DCE3DF] bg-white px-10 py-8 shadow-sm dark:border-[#1F3029] dark:bg-[#101A16]">
          <SolpoolLogo variant={isDark ? 'light' : 'dark'} size="md" />
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#14532D] border-t-transparent dark:border-[#4ADE80] dark:border-t-transparent" />
          <div className="text-center">
            <div className="text-sm font-semibold text-[#111C18] dark:text-[#EDF3F0]">
              Preparing 3D solar workspace
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#64746E] dark:text-[#7F968B]">
              GlobalBuildingAtlas LoD1 · PVGIS v5.3 · Shared LFP Engine
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Fallback File Upload State
  if (error || !scenariosData || !activeScenario) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#F7F9F8] p-6 text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0]">
        <div className="max-w-md rounded-2xl border border-[#DCE3DF] bg-white p-7 text-center shadow-sm dark:border-[#1F3029] dark:bg-[#101A16]">
          <div className="flex justify-center">
            <SolpoolLogo variant={isDark ? 'light' : 'dark'} size="md" />
          </div>
          <div className="mt-4 text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
            Geospatial Scenario File Required
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#52645D] dark:text-[#9EB3A9]">
            {error || 'Could not locate /data/scenarios.json.'} Upload a verified{' '}
            <span className="font-mono text-[#111C18] dark:text-[#EDF3F0]">scenarios.json</span> dataset below to launch
            Solpool.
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
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Load scenarios.json</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#F7F9F8] text-[#111C18] dark:bg-[#0A110E] dark:text-[#EDF3F0]">
      {/* Clean Single-Row Top Navigation Bar */}
      <TopNavBar
        activeSection={activeSection}
        onChangeSection={setActiveSection}
        onReturnHome={() => setAppView('landing')}
        activeRole={activeRole}
        onOpenRoleModal={() => setRoleModalOpen(true)}
        onOpenHowItWorks={() => setHowItWorksOpen(true)}
        userName={profile?.displayName ?? user?.displayName ?? null}
        onOpenAuth={() => setAppView('auth')}
        onSignOut={handleSignOut}
      />

      {/* Main Workspace Area */}
      <main className="relative flex flex-1 overflow-hidden">
        {activeSection === 'map' && (
          <>
            {/* Independently Collapsible Left Planning Panel */}
            <LeftControlPanel
              collapsed={leftCollapsed}
              onToggleCollapse={() => setLeftCollapsed((c) => !c)}
              activeRole={activeRole}
              scales={scaleItems}
              activeScaleKey={activeScenario.key}
              onSelectScale={handleSelectScale}
              activeStrategy={activeStrategy}
              onChangeStrategy={setActiveStrategy}
              compoundRoleFilter={compoundRoleFilter}
              onChangeCompoundRoleFilter={setCompoundRoleFilter}
              poolName={poolName}
              onChangePoolName={setPoolName}
              poolToolsOpen={poolToolsOpen}
              onTogglePoolTools={handleTogglePoolTools}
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
              capturedFeatures={capturedFeatures}
              onRemoveCapturedBuilding={handleRemoveCapturedBuilding}
              config={analysisConfig}
              onChangeConfig={setAnalysisConfig}
              customAnalysis={customAnalysis}
              onProceedToAnalysis={() => setActiveSection('analysis')}
              onboardingSummary={onboardingSummary}
            />

            {/* Primary Full-Width Interactive 3D Map */}
            <div className="relative flex-1 min-w-0 h-full">
              <SpatialMap3D
                scenarioKey={activeScenario.key}
                geojson={activeScenario.geojson}
                roads={activeScenario.roads}
                arcs={activeScenario.arcs}
                bess={activeScenario.bess}
                camera={activeScenario.camera}
                cameraTrigger={`${activeScenario.key}-${cameraCounter}`}
                basemapMode={basemapMode}
                onChangeBasemapMode={setBasemapMode}
                is3DView={is3DView}
                onToggle3DView={() => setIs3DView((v) => !v)}
                colorMode={colorMode}
                onChangeColorMode={setColorMode}
                showArcs={showArcs}
                onToggleArcs={() => setShowArcs((a) => !a)}
                onResetView={() => setCameraCounter((c) => c + 1)}
                maxBounds={roleMaxBounds}
                roleFilter={activeRole === 'compound_rep' ? compoundRoleFilter : null}
                pinnedBuilding={pinnedBuilding}
                onPinBuilding={handlePinBuilding}
                selectionMode={poolToolsOpen ? selectionMode : 'inspect'}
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

              {/* Compact Dismissible Selected Building Card (only shown when a building is clicked) */}
              {pinnedBuilding && (
                <section className="no-print absolute bottom-8 left-3 z-20 w-[300px] max-w-[calc(100%-24px)] rounded-xl border border-[#CFE0D5] bg-white/96 p-3.5 shadow-xl backdrop-blur-sm dark:border-[#1F4A33] dark:bg-[#101A16]/96">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10.5px] font-medium text-[#14532D] dark:text-[#4ADE80]">
                        Selected Building
                      </div>
                      <h2 className="font-display text-sm font-bold text-[#111C18] dark:text-[#EDF3F0]">
                        Building #{pinnedBuilding.properties.id}
                      </h2>
                      {pinnedBuilding.properties.gba_id && (
                        <div className="font-mono text-[10px] text-[#64746E] dark:text-[#8DA398]">
                          GBA {pinnedBuilding.properties.gba_id}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPinnedBuilding(null)}
                      aria-label="Dismiss selected building"
                      className="rounded-md p-1 text-[#64746E] hover:bg-[#F1F5F3] hover:text-[#111C18] cursor-pointer dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 border-y border-[#E6ECE9] py-2 dark:border-[#1F3029]">
                    <div>
                      <div className="text-[10px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                        <span>Solar Score</span>
                        <InfoTooltip term="solarScore" size={11} />
                      </div>
                      <div className="font-mono tabular-nums text-sm font-bold text-[#14532D] dark:text-[#4ADE80]">
                        {pinnedBuilding.properties.solar_score}
                        <span className="text-[11px] font-normal text-[#64746E] dark:text-[#8DA398]"> / 100</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#64746E] dark:text-[#8DA398] flex items-center">
                        <span>Solar Potential</span>
                        <InfoTooltip term="kwp" size={11} />
                      </div>
                      <div className="font-mono tabular-nums text-xs font-bold text-[#111C18] dark:text-[#EDF3F0]">
                        {pinnedBuilding.properties.kwp_potential} kWp
                      </div>
                      <div className="font-mono tabular-nums text-[10px] text-[#52645D] dark:text-[#9EB3A9]">
                        {Number(pinnedBuilding.properties.annual_kwh_potential).toLocaleString()} kWh/yr
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 space-y-1 text-[11px]">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#64746E] dark:text-[#8DA398]">Usable Roof</span>
                      <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                        {pinnedBuilding.properties.usable_m2} m² of {pinnedBuilding.properties.area_m2} m²
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#64746E] dark:text-[#8DA398]">Building Height</span>
                      <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                        {pinnedBuilding.properties.height_m} m
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#64746E] dark:text-[#8DA398]">Annual Shading</span>
                      <span className="font-mono tabular-nums text-[#92400E] dark:text-[#FBBF24]">
                        {pinnedBuilding.properties.shading_loss_pct}%
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#64746E] dark:text-[#8DA398]">Yearly Power Use</span>
                      <span className="font-mono tabular-nums text-[#111C18] dark:text-[#EDF3F0]">
                        {Number(pinnedBuilding.properties.est_demand_kwh).toLocaleString()} kWh/yr
                      </span>
                    </div>
                  </div>

                  {canEditPool && (
                    <button
                      type="button"
                      onClick={() => handleTogglePinnedInPool(pinnedBuilding)}
                      className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                        isPinnedInPool
                          ? 'border border-[#D8E2DC] bg-white text-[#1E2925] hover:text-[#DC2626] dark:border-[#293E35] dark:bg-[#15221C] dark:text-[#DCE8E2] dark:hover:text-[#F87171]'
                          : 'bg-[#14532D] text-white hover:bg-[#166534] dark:bg-[#22C55E] dark:text-[#04140A] dark:hover:bg-[#4ADE80]'
                      }`}
                    >
                      {isPinnedInPool ? (
                        <>
                          <Minus className="h-3.5 w-3.5" />
                          <span>Remove from Custom Pool</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Building to Pool</span>
                        </>
                      )}
                    </button>
                  )}
                </section>
              )}
            </div>
          </>
        )}

        {activeSection === 'split' && (
          <SplitCompareView
            scenarios={scenariosData.scenarios}
            allowedKeys={allowedScaleKeys}
            initialScaleKey={activeScenario.key}
            analyticsData={analyticsData}
            basemapMode={basemapMode}
            onChangeBasemapMode={setBasemapMode}
            is3DView={is3DView}
            onToggle3DView={() => setIs3DView((v) => !v)}
            showArcs={showArcs}
            onToggleArcs={() => setShowArcs((a) => !a)}
            maxBounds={roleMaxBounds}
            onReturnToMap={() => setActiveSection('map')}
          />
        )}

        {activeSection === 'hardware' && (
          <HardwareWorkspaceView
            hardware={liveHardware}
            scenarioKey={activeScenario.key}
            maxVdropPct={liveMaxVdrop}
          />
        )}

        {activeSection === 'analysis' && (
          <AnalysisWorkspaceView
            scenario={activeScenario}
            metadata={scenariosData.metadata}
            analyticsData={analyticsData}
            activeRole={activeRole}
            poolName={poolName}
            hasActiveCustomSelection={hasActiveCustomSelection}
            customAnalysis={customAnalysis}
            onboardingState={onboardingState}
            onChangeOnboardingState={setOnboardingState}
            availableSolarKwh={availableSolarKwh}
            availableSolarSourceLabel={availableSolarSourceLabel}
            maxProperties={maxProperties}
          />
        )}

        {activeSection === 'report' && (
          <ReportExportView
            scenario={activeScenario}
            metadata={scenariosData.metadata}
            hardware={liveHardware}
            activeRole={activeRole}
            poolName={poolName}
            hasActiveCustomSelection={hasActiveCustomSelection}
            customAnalysis={customAnalysis}
            onboardingState={onboardingState}
            availableSolarKwh={availableSolarKwh}
            onReturnToMap={() => setActiveSection('map')}
          />
        )}
      </main>

      {/* Modals */}
      <RoleSelectionModal
        open={roleModalOpen}
        activeRole={activeRole}
        onSelectRole={handleChangeRole}
        onClose={() => setRoleModalOpen(false)}
      />
      <HowItWorksModal open={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
    </div>
  );
}

export default App;
