export type UserRole = 'solar_company' | 'compound_rep' | 'developer';

export type BuildingRole =
  | 'pooled_host'
  | 'offtaker'
  | 'shaded_excluded'
  | 'context_neighbor'
  | 'high_roi'
  | 'medium_roi'
  | 'shaded';

export interface BuildingProperties {
  id: number;
  gba_id?: string;
  role: BuildingRole;
  height_m: number;
  height_var?: number | null;
  area_m2: number;
  usable_m2: number;
  kwp_potential: number;
  shading_loss_pct: number;
  winter_shading_pct?: number | null;
  summer_shading_pct?: number | null;
  annual_shading_p90_pct?: number | null;
  annual_kwh_potential: number;
  est_demand_kwh: number;
  solar_score: number;
  height_source: string;
}

export interface BuildingFeature {
  type: 'Feature';
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
  properties: BuildingProperties;
}

export interface BuildingFeatureCollection {
  type: 'FeatureCollection';
  features: BuildingFeature[];
}

export interface EnergyArc {
  source: [number, number] | [number, number, number];
  target: [number, number] | [number, number, number];
  type: 'generation' | 'distribution' | 'dispatch';
  label?: string;
}

export interface BessHub {
  lon: number;
  lat: number;
  utm_e?: number;
  utm_n?: number;
  zone_label: string;
  placement_mode?: string;
  street_highway_type?: string;
  road_dist_m: number;
  min_building_edge_clearance_m?: number;
  elev_m_asl?: number;
  slope_deg?: number;
  max_vdrop_pct?: number;
  annual_i2r_loss_pct?: number;
  shared_street_trench_m?: number;
  marker_radius_m?: number;
  marker_height_m?: number;
  scr_pct?: number;
  peak_kw_shave_pct?: number;
  evening_kwh_shave_pct?: number;
  efc_per_yr?: number;
}

export type OptimizationStrategyKey = 'balanced_pareto' | 'max_energy' | 'min_cost';

export interface StrategyNumericMetrics {
  buildingsTotal: number;
  pooledHosts: number;
  solarKwp: number;
  annualYieldKwh: number;
  bessKwh: number;
  capexEgp: number;
  lcoeEgpKwh: number;
  paybackYrs: number;
  irrPct: number;
  scrPct: number;
  peakShavePct: number;
  eveningKwhShavePct: number;
  backupAutonomyHrs: number;
  maxVdropPct: number;
  totalConductorM: number;
  co2TonsYr: number;
}

export interface StrategyMetadata {
  key: OptimizationStrategyKey;
  label: string;
  shortLabel: string;
  methodBadge: string;
  engineeringMethod: string;
  summary: string;
}

export interface ScenarioKpis {
  buildings_total: number;
  pooled_hosts: number;
  solar_kwp: string;
  bess_kwh: string;
  capex_egp: string;
  payback_yrs: string;
  irr_pct: string;
  annual_savings_egp: string;
  co2_tons_yr: string;
  verdict: string;
  regulatory: string;
  lcoe_egp_kwh?: string;
  scr_pct?: string;
  peak_shave_pct?: string;
  max_vdrop_pct?: string;
}

export interface CameraSpec {
  lon: number;
  lat: number;
  zoom: number;
  pitch: number;
  bearing: number;
}

export interface ScenarioData {
  key: string;
  scale_tag: string;
  title: string;
  subtitle: string;
  camera: CameraSpec;
  kpis: ScenarioKpis;
  bess: BessHub | null;
  arcs: EnergyArc[];
  roads: [number, number][][];
  geojson: BuildingFeatureCollection;
  activeStrategy?: StrategyMetadata;
  numericMetrics?: StrategyNumericMetrics;
}

export interface ScenariosPayload {
  metadata: {
    location: string;
    pvout_kwh_kwp_yr: number;
    tmax_peak_c: number;
    crs_calc: string;
    heights_mode: string;
    optimization_engine?: string;
    dem_check: string;
  };
  scenarios: ScenarioData[];
}

export interface BessSweepPoint {
  bess_kwh: number;
  scr_pct: number;
  ssr_pct: number;
  peak_kw_shaved: number;
  peak_kw_shave_pct: number;
  evening_kwh_shave_pct: number;
  backup_autonomy_hrs: number;
  efc_per_yr: number;
  total_capex_compact_cable_egp: number;
  phase1_zero_export_payback_yrs: number;
  phase1_zero_export_irr_pct: number;
  compound_full_payback_yrs: number;
  compound_full_irr_pct: number;
}

export interface CableFeeder {
  host_id: number;
  gba_id: string;
  kwp: number;
  euclidean_m: number;
  routed_cable_m: number;
  vdrop_pct: number;
  iec_compliant: boolean;
  annual_i2r_kwh?: number;
}

export interface CableSiteAudit {
  scenario: string;
  unconstrained_centroid?: {
    lat: number;
    lon: number;
    dist_to_road_m: number;
    violates_building_exclusion: boolean;
  };
  constrained_optimal_hub: {
    lat: number;
    lon: number;
    zone_label: string;
    placement_mode?: string;
    street_highway_type?: string;
    road_dist_m: number;
    min_building_edge_clearance_m: number;
    dem_elev_m_asl: number;
    dem_slope_deg: number;
    slope_pass_le_5deg: boolean;
  };
  cable_audit: {
    total_feeders: number;
    total_conductor_m: number;
    shared_street_trench_m: number;
    max_vdrop_pct: number;
    all_feeders_iec_compliant: boolean;
    annual_i2r_loss_kwh: number;
    annual_i2r_loss_pct: number;
    conductor_cost_egp: number;
    civil_trench_cost_egp: number;
    total_cable_trench_capex_egp: number;
    feeders: CableFeeder[];
  };
}

export interface RepresentativeDay24h {
  hours_eet: number[];
  pv_kw: number[];
  load_kw: number[];
  bess_chg_kw: number[];
  bess_dis_kw: number[];
  grid_import_kw: number[];
  soc_pct: number[];
}

export interface Role2AnalyticsPayload {
  bessSweep: {
    al_dyar_kwp: number;
    compact_hosts: number;
    critical_evening_load_kw: number;
    sweep: BessSweepPoint[];
  } | null;
  cableAudit: {
    iec_standard: string;
    routing_factor: number;
    shared_trench_co_route_factor: number;
    sites: Record<string, CableSiteAudit>;
  } | null;
  dispatch8760: {
    owner: string;
    dispatch_strategy: string;
    al_dyar_representative_24h_days: {
      summer_peak_july: RepresentativeDay24h;
      winter_solstice_dec?: RepresentativeDay24h;
      winter_solstice_dec21?: RepresentativeDay24h;
    };
    scenarios: Record<string, Record<string, number | boolean>>;
  } | null;
  solarAudit?: Record<string, unknown> | null;
  eehcBenchmarks?: {
    capmas_avg_household_size: number;
    national_residential_sales_gwh_yr: number;
    tiers: { id: string; kwhPerPersonYr: number }[];
  } | null;
}

export interface Role2SummaryPayload {
  owner: string;
  scope: string;
  status: string;
  al_dyar_recommended_design: {
    pv_kwp: number;
    bess_kwh: number;
    bess_chemistry: string;
    compact_hosts: number;
    host_radius_m: number;
    hub: {
      lat: number;
      lon: number;
      road_setback_m: number;
      min_building_clearance_m: number;
      dem_elev_m_asl: number;
      slope_deg: number;
    };
    dispatch: {
      annual_pv_kwh: number;
      annual_load_kwh: number;
      scr_pct: number;
      peak_kw_shave_pct: number;
      evening_peak_before_kw: number;
      evening_peak_after_kw: number;
      bms_derated_hours: number;
      ac_balance_residual_kwh: number;
      dc_balance_residual_kwh: number;
    };
    economics_at_490kwh: {
      total_capex_egp: number;
      phase1_irr_pct: number;
      full_eaas_irr_pct: number;
      full_payback_yrs: number;
      backup_autonomy_hrs: number;
    };
    cable_audit: {
      total_conductor_m: number;
      shared_trench_m: number;
      max_vdrop_pct: number;
      iec_pass: boolean;
      annual_i2r_loss_pct: number;
      total_cable_trench_capex_egp: number;
    };
  };
  endpoints: Record<string, string>;
}

export type HardwareIcon = 'sun' | 'zap' | 'battery' | 'cable';

export interface HardwarePrice {
  amount: number;
  currency: 'EGP' | 'EUR';
  basis: string;
  confidence: 'listed' | 'budget' | 'indicative';
}

export interface HardwareSpec {
  label: string;
  value: string;
}

export interface HardwareAlternative {
  label: string;
  note: string;
}

export interface HardwareItem {
  id: 'pv_module' | 'inverter' | 'bess' | 'lv_cable';
  category: string;
  icon: HardwareIcon;
  brand: string;
  model: string;
  tagline: string;
  quantity: number;
  quantity_unit: string;
  unit_price: HardwarePrice;
  line_total_egp: number | null;
  specs: HardwareSpec[];
  why: string[];
  alternatives: HardwareAlternative[];
  source: {
    label: string;
    url?: string;
  };
}

export interface Role2HardwarePayload {
  scope: string;
  reference_design: {
    pv_kwp: number;
    bess_kwh: number;
    pooled_hosts: number;
    usable_roof_m2: number;
  };
  summary: {
    module_count: number;
    installed_kwp: number;
    array_area_m2: number;
    roof_coverage_pct: number;
    inverter_count: number;
    ac_kw: number;
    dc_ac_ratio: number;
    bess_count: number;
    bess_kwh: number;
    bess_power_kw: number;
    conductor_m: number;
  };
  top_pick: string;
  items: HardwareItem[];
  budget: {
    module_egp: number;
    bess_egp: number;
    cable_egp: number;
    inverter_eur: number;
    anchored_egp: number;
    modeled_capex_egp: number;
    unallocated_egp: number;
  };
  notes: string[];
  sources: Array<{ label: string; url?: string }>;
}

export type SelectionToolMode = 'inspect' | 'radius' | 'polygon' | 'multipick';

export interface AnalysisConfig {
  minSolarScore: number;
  maxShadingPct: number;
  minUsableAreaM2: number;
  bessRatioKwhPerKwp: number;
  capAt500Kw: boolean;
}

export interface CustomSiteAnalysis {
  totalBuildings: number;
  selectedHosts: BuildingFeature[];
  offTakers: BuildingFeature[];
  shadedExcluded: BuildingFeature[];
  totalFootprintM2: number;
  usableRoofM2: number;
  totalSolarKwp: number;
  annualYieldKwh: number;
  totalDemandKwh: number;
  avgSolarScore: number;
  avgShadingPct: number;
  recommendedBessKwh: number;
  bessHub: [number, number] | null;
  bessHubClearanceM?: number;
  bessHubOnStreet?: boolean;
  arcs: EnergyArc[];
  totalConductorM: number;
  sharedTrenchM: number;
  maxFeederDistM: number;
  estimatedMaxVdropPct: number;
  iecCompliant: boolean;
  pvCapexEgp: number;
  bessCapexEgp: number;
  cableCapexEgp: number;
  totalCapexEgp: number;
  totalCapexUsd: number;
  scrPct: number;
  peakShavePct: number;
  annualResidentSavingsEgp: number;
  annualEaasRevenueEgp: number;
  paybackYrs: number;
  irrPct: number;
  co2TonsYr: number;
  law87Exempt: boolean;
  regulatoryLabel: string;
}
