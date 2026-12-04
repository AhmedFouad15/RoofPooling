import rawHardwareRecommendations from '../../data/role2_optimization/role2_hardware_recommendations.json';
import type { Role2HardwarePayload } from '../types/geospatial';

// Verified offline fallback. The live backend serves the same canonical JSON from
// /api/role2/hardware, so the UI never loses the procurement package if the API stalls.
export const VERIFIED_HARDWARE_PAYLOAD = rawHardwareRecommendations as unknown as Role2HardwarePayload;

export interface ConsumptionTierOption {
  id: 'national_avg' | 'urban_apt' | 'new_cairo_compound' | 'high_ac_villa';
  label: string;
  subtitle: string;
  kwhPerPersonYr: number;
  recommended?: boolean;
}

export const EEHC_CAPMAS_TIERS: ConsumptionTierOption[] = [
  {
    id: 'national_avg',
    label: 'National Residential Avg (EEHC 22/23)',
    subtitle: 'EEHC national residential sales (63,415 GWh/yr across Egypt)',
    kwhPerPersonYr: 604,
  },
  {
    id: 'urban_apt',
    label: 'Greater Cairo Urban Apartment',
    subtitle: 'Standard multi-family Cairo apartment with split AC (Tier 5–6)',
    kwhPerPersonYr: 1250,
  },
  {
    id: 'new_cairo_compound',
    label: 'New Cairo Compound / Villa',
    subtitle: 'New Cairo housing studies (113–114 kWh/m²/yr, Tier 6–7)',
    kwhPerPersonYr: 2000,
    recommended: true,
  },
  {
    id: 'high_ac_villa',
    label: 'High-AC Luxury Villa (Central HVAC)',
    subtitle: 'Large standalone villa with heavy summer HVAC load (Tier 7)',
    kwhPerPersonYr: 3000,
  },
];

export interface VerifiedSweepPoint {
  bess_kwh: number;
  scr_pct: number;
  ssr_pct: number;
  peak_kw_shaved: number;
  peak_kw_shave_pct: number;
  evening_kwh_shave_pct: number;
  backup_autonomy_hrs: number;
  efc_per_yr: number;
  total_capex_egp: number;
  ph1_pb: number;
  ph1_irr: number;
  full_pb: number;
  full_irr: number;
}

export const VERIFIED_BESS_SWEEP: VerifiedSweepPoint[] = [
  { bess_kwh: 0, scr_pct: 48.05, ssr_pct: 38.67, peak_kw_shaved: 0.0, peak_kw_shave_pct: 0.0, evening_kwh_shave_pct: 0.0, backup_autonomy_hrs: 0.0, efc_per_yr: 0.0, total_capex_egp: 8429110, ph1_pb: 8.42, ph1_irr: 13.75, full_pb: 4.33, full_irr: 26.40 },
  { bess_kwh: 100, scr_pct: 51.56, ssr_pct: 41.27, peak_kw_shaved: 33.5, peak_kw_shave_pct: 7.5, evening_kwh_shave_pct: 5.9, backup_autonomy_hrs: 0.6, efc_per_yr: 312.0, total_capex_egp: 9679110, ph1_pb: 8.95, ph1_irr: 12.63, full_pb: 4.80, full_irr: 23.81 },
  { bess_kwh: 200, scr_pct: 55.07, ssr_pct: 43.86, peak_kw_shaved: 56.4, peak_kw_shave_pct: 12.7, evening_kwh_shave_pct: 11.9, backup_autonomy_hrs: 1.2, efc_per_yr: 311.4, total_capex_egp: 10929110, ph1_pb: 10.21, ph1_irr: 11.72, full_pb: 5.28, full_irr: 21.60 },
  { bess_kwh: 300, scr_pct: 58.56, ssr_pct: 46.44, peak_kw_shaved: 77.4, peak_kw_shave_pct: 17.4, evening_kwh_shave_pct: 17.8, backup_autonomy_hrs: 1.81, efc_per_yr: 310.7, total_capex_egp: 12179110, ph1_pb: 10.93, ph1_irr: 10.98, full_pb: 5.75, full_irr: 19.76 },
  { bess_kwh: 400, scr_pct: 62.02, ssr_pct: 49.0, peak_kw_shaved: 97.3, peak_kw_shave_pct: 21.9, evening_kwh_shave_pct: 23.7, backup_autonomy_hrs: 2.41, efc_per_yr: 309.7, total_capex_egp: 13429110, ph1_pb: 11.54, ph1_irr: 10.36, full_pb: 6.20, full_irr: 18.21 },
  { bess_kwh: 490, scr_pct: 65.1, ssr_pct: 51.27, peak_kw_shaved: 111.6, peak_kw_shave_pct: 25.1, evening_kwh_shave_pct: 28.9, backup_autonomy_hrs: 2.95, efc_per_yr: 308.5, total_capex_egp: 14554110, ph1_pb: 12.04, ph1_irr: 9.87, full_pb: 6.61, full_irr: 16.96 },
  { bess_kwh: 600, scr_pct: 68.83, ssr_pct: 54.03, peak_kw_shaved: 116.6, peak_kw_shave_pct: 26.2, evening_kwh_shave_pct: 35.2, backup_autonomy_hrs: 3.61, efc_per_yr: 307.1, total_capex_egp: 15929110, ph1_pb: 12.57, ph1_irr: 9.35, full_pb: 7.15, full_irr: 15.52 },
  { bess_kwh: 750, scr_pct: 73.82, ssr_pct: 57.71, peak_kw_shaved: 116.0, peak_kw_shave_pct: 26.1, evening_kwh_shave_pct: 43.5, backup_autonomy_hrs: 4.52, efc_per_yr: 304.6, total_capex_egp: 17804110, ph1_pb: 13.22, ph1_irr: 8.75, full_pb: 7.92, full_irr: 13.75 },
  { bess_kwh: 1000, scr_pct: 81.92, ssr_pct: 63.69, peak_kw_shaved: 115.1, peak_kw_shave_pct: 25.9, evening_kwh_shave_pct: 56.8, backup_autonomy_hrs: 6.02, efc_per_yr: 300.2, total_capex_egp: 20929110, ph1_pb: 14.13, ph1_irr: 7.92, full_pb: 11.18, full_irr: 11.39 },
];

export interface HourlyDispatchRow {
  hour: string;
  hourNum: number;
  pv_kw: number;
  load_kw: number;
  bess_chg_kw: number;
  bess_dis_kw: number;
  grid_import_kw: number;
  soc_pct: number;
}

const SUMMER_RAW = {
  pv_kw: [0, 0, 0, 0, 0, 0, 20.46, 108.89, 202.65, 287.33, 341.42, 371.86, 378.14, 357.1, 316.06, 251.86, 167.47, 70.26, 11.91, 0, 0, 0, 0, 0],
  load_kw: [82.54, 62.16, 53.8, 50.21, 52.6, 59.77, 77.71, 95.64, 110.65, 121.63, 128.58, 138.63, 153.66, 240.54, 274.22, 303.76, 334.38, 371.38, 396.35, 384.23, 351.3, 292.72, 220.2, 141.72],
  bess_chg_kw: [0, 0, 0, 0, 0, 0, 0, 13.25, 92.0, 165.7, 163.31, 0.02, 0.02, 0.02, 0.02, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  bess_dis_kw: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 39.06, 122.09, 121.3, 87.77, 29.14, 0, 0],
  grid_import_kw: [82.54, 62.16, 53.8, 50.21, 52.6, 59.77, 57.25, 0, 0, 0, 0, 0, 0, 0, 0, 53.58, 168.56, 263.58, 263.58, 263.58, 263.58, 263.58, 220.2, 141.72],
  soc_pct: [10, 10, 10, 10, 10, 10, 10, 12.6, 30.6, 63, 95, 95, 95, 95, 95, 95, 95, 86.7, 60.7, 34.9, 16.2, 10, 10, 10],
};

const WINTER_RAW = {
  pv_kw: [0, 0, 0, 0, 0, 0, 0, 2.16, 16.46, 72.55, 103.16, 138.06, 181.31, 211.8, 281.65, 185.07, 56.01, 0, 0, 0, 0, 0, 0, 0],
  load_kw: [74.12, 62.16, 53.8, 50.21, 52.6, 59.77, 77.71, 95.64, 101.62, 93.25, 86.07, 83.68, 86.07, 93.25, 102.81, 112.38, 124.33, 141.07, 157.8, 169.76, 174.54, 164.98, 138.68, 100.42],
  bess_chg_kw: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 17.08, 54.37, 95.24, 118.55, 149.02, 0.02, 0, 0, 0, 0, 0, 0, 0, 0],
  bess_dis_kw: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 48.52, 65.25, 77.21, 81.99, 72.42, 46.12, 7.87],
  grid_import_kw: [74.12, 62.16, 53.8, 50.21, 52.6, 59.77, 77.71, 93.47, 85.16, 20.69, 0, 0, 0, 0, 0, 0, 68.32, 92.55, 92.55, 92.55, 92.55, 92.55, 92.55, 92.55],
  soc_pct: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 13.3, 24, 42.6, 65.8, 95, 95, 95, 84.7, 70.8, 54.3, 36.9, 21.5, 11.7, 10],
};

function buildHourlyRows(raw: typeof SUMMER_RAW): HourlyDispatchRow[] {
  return Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, '0')}:00`,
    hourNum: h,
    pv_kw: raw.pv_kw[h],
    load_kw: raw.load_kw[h],
    bess_chg_kw: raw.bess_chg_kw[h],
    bess_dis_kw: raw.bess_dis_kw[h],
    grid_import_kw: raw.grid_import_kw[h],
    soc_pct: raw.soc_pct[h],
  }));
}

export const VERIFIED_24H_PROFILES = {
  summer: {
    label: 'Summer Peak (July)',
    peakCapKw: 263.6,
    rows: buildHourlyRows(SUMMER_RAW),
  },
  winter: {
    label: 'Winter Solstice (Dec 21)',
    peakCapKw: 92.6,
    rows: buildHourlyRows(WINTER_RAW),
  },
};

export const THERMAL_COMPARISON = {
  liquid: {
    title: 'Liquid-Cooled LFP Cabinet',
    maxTemp2023: '28.6 °C',
    maxTempExtreme: '29.6 °C (at 45.49 °C ambient)',
    bmsDeratedHours: '0 hrs/yr',
    expectedLifeYrs: '18.0 yrs',
    chillerAuxLoad: '722.9 kWh/yr (0.08% of PV)',
    verdict: 'Zero thermal throttling across extreme Cairo heatwaves; eliminates mid-project battery replacements.',
  },
  air: {
    title: 'Air-Cooled Counterfactual',
    maxTemp2023: '49.3 °C',
    maxTempExtreme: '54.0 °C (at 45.49 °C ambient)',
    bmsDeratedHours: '163 hrs/yr',
    expectedLifeYrs: '10.1 yrs (Yr-7/14 refreshes)',
    chillerAuxLoad: 'Passive fan / severe summer derate',
    verdict: 'Violates 45 °C LFP longevity envelope; forces BMS power curtailment during June–August evening peaks.',
  },
};

export const COMPACT_CLUSTERING_AUDIT = {
  naive: {
    label: 'Naive Scattered Baseline',
    hosts: '15 roofs across 128 ha',
    conductorM: '10,019.3 m',
    trenchM: '4,508.7 m',
    cableSpec: 'Up to XLPE Al 4x240 mm²',
    maxVdrop: '4.13% ΔV (IEC FAIL > 3%)',
    i2rLoss: '1.75%',
    totalCostEgpNum: 12487973,
    totalCostEgp: '12,487,973 EGP',
    pass: false,
  },
  compact: {
    label: 'Compact Optimum (140.1 m Radius)',
    hosts: '26 roofs within 140.1 m',
    conductorM: '2,762.6 m',
    conductorDeltaPct: '-72.4%',
    trenchM: '1,243.2 m shared street trench',
    cableSpec: 'Standardized XLPE Al 4x35 mm²',
    maxVdrop: '2.46% max ΔV (ALL 26 IEC PASS)',
    i2rLoss: '0.81%',
    totalCostEgpNum: 1277710,
    totalCostEgp: '1,277,710 EGP',
    savingsPct: '-89.8%',
    savingsM: '11.21M EGP',
    pass: true,
  },
};

export interface WeberHubAuditRow {
  key: string;
  scale: string;
  unconstrainedStatus: string;
  unconstrainedRoadOffset: string;
  constrainedRoadSetback: string;
  polygonClearance: string;
  demElevM: string;
  demSlopeDeg: string;
  zoneLabel: string;
  status: string;
}

export const WEBER_HUB_TELEMETRY: WeberHubAuditRow[] = [
  {
    key: '3_houses',
    scale: '3 Houses',
    unconstrainedStatus: 'REJECTED (hits footprint)',
    unconstrainedRoadOffset: '24.4 m off-road',
    constrainedRoadSetback: '0.0 m',
    polygonClearance: '12.44 m',
    demElevM: '281.0 m ASL',
    demSlopeDeg: '1.17° (<=5°)',
    zoneLabel: 'Street Centerline Hub (residential)',
    status: 'PASS',
  },
  {
    key: '10_cluster',
    scale: '10 Cluster',
    unconstrainedStatus: 'REJECTED (hits footprint)',
    unconstrainedRoadOffset: '27.0 m off-road',
    constrainedRoadSetback: '0.0 m',
    polygonClearance: '9.90 m',
    demElevM: '281.0 m ASL',
    demSlopeDeg: '0.84° (<=5°)',
    zoneLabel: 'Street Centerline Hub (residential)',
    status: 'PASS',
  },
  {
    key: 'al_dyar_compound',
    scale: 'Al Dyar Compound',
    unconstrainedStatus: 'REJECTED (hits footprint)',
    unconstrainedRoadOffset: '30.9 m off-road',
    constrainedRoadSetback: '0.0 m',
    polygonClearance: '15.37 m',
    demElevM: '295.0 m ASL',
    demSlopeDeg: '1.69° (<=5°)',
    zoneLabel: 'Street Centerline Hub (residential)',
    status: 'PASS',
  },
];

export const POLYGON_CLEARANCE_BY_SCENARIO: Record<string, string> = {
  '3_houses': '12.44 m',
  '10_cluster': '9.90 m',
  al_dyar_compound: '15.37 m',
};
