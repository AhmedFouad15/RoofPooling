import type {
  AnalysisConfig,
  BuildingFeature,
  CustomSiteAnalysis,
  EnergyArc,
  ScenarioData,
} from '../types/geospatial';

const EARTH_RADIUS_M = 6371000;
const EGP_PER_USD = 54;
const CO2_KG_PER_KWH = 0.55;
// Reference grid tariff used across Role 2 EaaS economics (Commercial Tier 5 = 2.79 EGP/kWh,
// aligned with the bill calculator and financial report). Residential Tier 7 is 2.74.
const EAAS_GRID_TARIFF_EGP = 2.79;
const EAAS_DISCOUNT = 0.2;
const PV_CAPEX_EGP_PER_KWP = 14500;
const BESS_CAPEX_EGP_PER_KWH = 12500;
const CONDUCTOR_COST_EGP_PER_M = 350;
const TRENCH_COST_EGP_PER_M = 250;
const ROUTING_FACTOR = 1.28;
const CO_ROUTE_FACTOR = 0.45;
// XLPE Al 4x35mm² resistance @ 60°C (ohm/km)
const AL_35MM2_OHM_PER_KM = 1.005;

export function getFeatureCentroid(feature: BuildingFeature): [number, number] {
  const geom = feature.geometry;
  const ring =
    geom.type === 'Polygon'
      ? (geom.coordinates[0] as number[][])
      : (geom.coordinates[0][0] as number[][]);

  if (!ring || ring.length === 0) return [31.45, 30.01];
  let sumLon = 0;
  let sumLat = 0;
  const count = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.length - 1
    : ring.length;

  for (let i = 0; i < count; i++) {
    sumLon += ring[i][0];
    sumLat += ring[i][1];
  }
  return [sumLon / count, sumLat / count];
}

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pointInPolygon(point: [number, number], polygon: [number, number][]): boolean {
  if (polygon.length < 3) return false;
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function buildCirclePolygon(
  center: [number, number],
  radiusMeters: number,
  steps = 64
): [number, number][] {
  const [lon, lat] = center;
  const latDegPerM = 1 / 111320;
  const lonDegPerM = 1 / (111320 * Math.cos((lat * Math.PI) / 180));
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    ring.push([
      lon + Math.cos(angle) * radiusMeters * lonDegPerM,
      lat + Math.sin(angle) * radiusMeters * latDegPerM,
    ]);
  }
  return ring;
}

/**
 * Extracts the Real Estate Developer's assigned 5th Settlement 3-Block Parcel (597 buildings)
 * from the New Cairo District dataset so Developer access is strictly scoped to their parcel.
 */
export function buildFifthSettlementParcelScenario(districtScenario: ScenarioData): ScenarioData {
  const features = districtScenario.geojson.features.filter((f) => {
    const [lon] = getFeatureCentroid(f);
    return lon <= 31.455;
  });

  const roads = (districtScenario.roads || []).filter((path) =>
    path.some(([lon]) => lon <= 31.455)
  );

  const highRoi = features.filter((f) => f.properties.role === 'high_roi');
  const totalKwp = highRoi.reduce((acc, f) => acc + f.properties.kwp_potential, 0);
  const totalKwh = highRoi.reduce((acc, f) => acc + f.properties.annual_kwh_potential, 0);
  const co2 = (totalKwh * CO2_KG_PER_KWH) / 1000;

  return {
    key: 'fifth_settlement_parcel',
    scale_tag: 'ASSIGNED PARCEL · 5TH SETTLEMENT',
    title: '5th Settlement 3-Block Development Parcel',
    subtitle:
      'Complete assigned developer land parcel (597 habitable GBA buildings). Use phased clusters to stage microgrid rollouts under Law 87/2015.',
    camera: {
      lon: 31.4368,
      lat: 30.0112,
      zoom: 15.2,
      pitch: 48,
      bearing: -16,
    },
    kpis: {
      buildings_total: features.length,
      pooled_hosts: highRoi.length,
      solar_kwp: `${Math.round(totalKwp).toLocaleString()} kWp Bankable`,
      bess_kwh: `${Math.round(totalKwp).toLocaleString()} kWh Phased VPP`,
      capex_egp: 'Phased 3 / 10 / Block Clusters',
      payback_yrs: '6.12 – 6.45 yrs (EaaS)',
      irr_pct: '17.8% – 18.3% Target IRR',
      annual_savings_egp: `${(totalKwh / 1e6).toFixed(2)}M kWh/yr Potential`,
      co2_tons_yr: `${Math.round(co2).toLocaleString()} tons/yr`,
      verdict: `${highRoi.length} of ${features.length} parcel roofs score >= 75 for unshaded PV hosting`,
      regulatory: 'Stage into < 500 kW Law 87/2015 License-Exempt Phases',
    },
    bess: null,
    arcs: [],
    roads,
    geojson: {
      type: 'FeatureCollection',
      features,
    },
  };
}

/**
 * Extracts outer [lon, lat][] polygon ring cleanly from a GeoJSON BuildingFeature.
 */
export function getBuildingOuterRing(feature: BuildingFeature): [number, number][] {
  const geom = feature.geometry;
  const ring =
    geom.type === 'Polygon'
      ? (geom.coordinates[0] as number[][])
      : (geom.coordinates[0][0] as number[][]);
  return (ring || []).map((p) => [p[0], p[1]]);
}

/**
 * Shortest Euclidean distance in meters from point [lon, lat] to segment A->B.
 */
export function pointToSegmentMeters(
  pt: [number, number],
  a: [number, number],
  b: [number, number]
): number {
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * Math.cos((pt[1] * Math.PI) / 180);
  const dx = (b[0] - a[0]) * mPerDegLon;
  const dy = (b[1] - a[1]) * mPerDegLat;
  const px = (pt[0] - a[0]) * mPerDegLon;
  const py = (pt[1] - a[1]) * mPerDegLat;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-12) return Math.hypot(px, py);
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
  return Math.hypot(px - t * dx, py - t * dy);
}

/**
 * Exact point-to-building-footprint clearance in meters (-1 if point is inside any building).
 */
export function minBuildingEdgeDistanceMeters(
  pt: [number, number],
  features: BuildingFeature[]
): number {
  let minEdgeM = Number.POSITIVE_INFINITY;
  for (const f of features) {
    const ring = getBuildingOuterRing(f);
    if (ring.length < 3) continue;
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [rx, ry] of ring) {
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry;
      if (ry > maxY) maxY = ry;
    }
    if (
      pt[0] < minX - 0.0012 ||
      pt[0] > maxX + 0.0012 ||
      pt[1] < minY - 0.0012 ||
      pt[1] > maxY + 0.0012
    ) {
      continue;
    }
    if (pointInPolygon(pt, ring)) return -1;
    for (let i = 0; i < ring.length - 1; i++) {
      const d = pointToSegmentMeters(pt, ring[i], ring[i + 1]);
      if (d < minEdgeM) minEdgeM = d;
    }
    if (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1]) {
      const d = pointToSegmentMeters(pt, ring[ring.length - 1], ring[0]);
      if (d < minEdgeM) minEdgeM = d;
    }
  }
  return minEdgeM;
}

/**
 * Snaps any custom Solar EPC BESS hub strictly onto a cleared street centerline outside all buildings.
 */
export function findConstrainedStreetHub(
  hubBasis: BuildingFeature[],
  allFeatures: BuildingFeature[],
  roads: [number, number][][]
): { hub: [number, number] | null; clearanceM: number; onStreet: boolean } {
  if (hubBasis.length === 0) return { hub: null, clearanceM: 0, onStreet: false };

  let wLon = 0;
  let wLat = 0;
  let wSum = 0;
  const hostCentroids: { pt: [number, number]; kwp: number }[] = [];
  for (const f of hubBasis) {
    const pt = getFeatureCentroid(f);
    const w = Math.max(1, f.properties.kwp_potential);
    hostCentroids.push({ pt, kwp: w });
    wLon += pt[0] * w;
    wLat += pt[1] * w;
    wSum += w;
  }
  if (wSum <= 0) return { hub: null, clearanceM: 0, onStreet: false };
  const target: [number, number] = [wLon / wSum, wLat / wSum];

  const bldgBasis = allFeatures.length > 0 ? allFeatures : hubBasis;
  const nearbyBuildings = bldgBasis.filter((f) => haversineMeters(getFeatureCentroid(f), target) <= 420);

  // Sample vertices + interpolated <=12m midpoints along nearby roads within 320m
  const streetCandidates: [number, number][] = [];
  for (const line of roads) {
    if (!line || line.length < 2) continue;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      if (haversineMeters(a, target) > 360 && haversineMeters(b, target) > 360) continue;
      const segM = haversineMeters(a, b);
      const steps = Math.max(1, Math.ceil(segM / 12));
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const cand: [number, number] = [a[0] + frac * (b[0] - a[0]), a[1] + frac * (b[1] - a[1])];
        if (haversineMeters(cand, target) <= 320) {
          streetCandidates.push(cand);
        }
      }
    }
  }

  for (const minClr of [8.0, 5.0, 2.0]) {
    let bestPt: [number, number] | null = null;
    let bestCost = Number.POSITIVE_INFINITY;
    let bestClr = 0;
    for (const cand of streetCandidates) {
      const clr = minBuildingEdgeDistanceMeters(cand, nearbyBuildings);
      if (clr < minClr) continue;
      let cost = 0;
      for (const h of hostCentroids) {
        cost += h.kwp * haversineMeters(cand, h.pt);
      }
      if (cost < bestCost) {
        bestCost = cost;
        bestPt = cand;
        bestClr = clr;
      }
    }
    if (bestPt) {
      return {
        hub: bestPt,
        clearanceM: Number((Number.isFinite(bestClr) ? bestClr : 25).toFixed(2)),
        onStreet: true,
      };
    }
  }

  // Fallback only if road network empty: radial ring outward sweep >= 6m clear of every building
  const targetClr = minBuildingEdgeDistanceMeters(target, nearbyBuildings);
  if (targetClr >= 6.0) {
    return {
      hub: target,
      clearanceM: Number((Number.isFinite(targetClr) ? targetClr : 25).toFixed(2)),
      onStreet: false,
    };
  }
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * Math.cos((target[1] * Math.PI) / 180);
  for (let radM = 12; radM <= 120; radM += 10) {
    let bestFallback: [number, number] | null = null;
    let bestClr = 0;
    let bestDistCost = Number.POSITIVE_INFINITY;
    for (let deg = 0; deg < 360; deg += 12) {
      const th = (deg * Math.PI) / 180;
      const cand: [number, number] = [
        target[0] + (radM * Math.cos(th)) / mPerDegLon,
        target[1] + (radM * Math.sin(th)) / mPerDegLat,
      ];
      const clr = minBuildingEdgeDistanceMeters(cand, nearbyBuildings);
      if (clr >= 6.0) {
        const dCost = hostCentroids.reduce((s, h) => s + h.kwp * haversineMeters(cand, h.pt), 0);
        if (dCost < bestDistCost) {
          bestDistCost = dCost;
          bestFallback = cand;
          bestClr = clr;
        }
      }
    }
    if (bestFallback) {
      return { hub: bestFallback, clearanceM: Number(bestClr.toFixed(2)), onStreet: false };
    }
  }

  return {
    hub: target,
    clearanceM: Number(Math.max(0, targetClr).toFixed(2)),
    onStreet: false,
  };
}

/**
 * Live Role-2 grounded engineering & financial analyzer for ANY custom geographic selection
 * (Radius, Drawn Polygon, or Multi-Picked Roofs) made by the Solar Panel Company.
 */
export function analyzeCustomSelection(
  capturedFeatures: BuildingFeature[],
  config: AnalysisConfig,
  allFeatures: BuildingFeature[] = capturedFeatures,
  roads: [number, number][][] = []
): CustomSiteAnalysis {
  if (capturedFeatures.length === 0) {
    return {
      totalBuildings: 0,
      selectedHosts: [],
      offTakers: [],
      shadedExcluded: [],
      totalFootprintM2: 0,
      usableRoofM2: 0,
      totalSolarKwp: 0,
      annualYieldKwh: 0,
      totalDemandKwh: 0,
      avgSolarScore: 0,
      avgShadingPct: 0,
      recommendedBessKwh: 0,
      bessHub: null,
      bessHubClearanceM: 0,
      bessHubOnStreet: false,
      arcs: [],
      totalConductorM: 0,
      sharedTrenchM: 0,
      maxFeederDistM: 0,
      estimatedMaxVdropPct: 0,
      iecCompliant: true,
      pvCapexEgp: 0,
      bessCapexEgp: 0,
      cableCapexEgp: 0,
      totalCapexEgp: 0,
      totalCapexUsd: 0,
      scrPct: 0,
      peakShavePct: 0,
      annualResidentSavingsEgp: 0,
      annualEaasRevenueEgp: 0,
      paybackYrs: 0,
      irrPct: 0,
      co2TonsYr: 0,
      law87Exempt: true,
      regulatoryLabel: 'Select an area on the map to evaluate regulatory tier',
    };
  }

  const shadedExcluded: BuildingFeature[] = [];
  const eligible: BuildingFeature[] = [];
  const otherOffTakers: BuildingFeature[] = [];

  for (const f of capturedFeatures) {
    const p = f.properties;
    if (p.shading_loss_pct > config.maxShadingPct || p.solar_score < 55) {
      shadedExcluded.push(f);
    } else if (
      p.solar_score >= config.minSolarScore &&
      p.usable_m2 >= config.minUsableAreaM2 &&
      p.kwp_potential >= 3
    ) {
      eligible.push(f);
    } else {
      otherOffTakers.push(f);
    }
  }

  // Sort eligible hosts by solar_score descending, then kwp_potential descending
  eligible.sort((a, b) => {
    const scoreDiff = b.properties.solar_score - a.properties.solar_score;
    if (Math.abs(scoreDiff) > 0.5) return scoreDiff;
    return b.properties.kwp_potential - a.properties.kwp_potential;
  });

  const selectedHosts: BuildingFeature[] = [];
  const overflowOffTakers: BuildingFeature[] = [...otherOffTakers];

  let runningKwp = 0;
  for (const host of eligible) {
    if (config.capAt500Kw && runningKwp + host.properties.kwp_potential > 495) {
      overflowOffTakers.push(host);
      continue;
    }
    selectedHosts.push(host);
    runningKwp += host.properties.kwp_potential;
  }

  const totalFootprintM2 = capturedFeatures.reduce((s, f) => s + f.properties.area_m2, 0);
  const usableRoofM2 = selectedHosts.reduce((s, f) => s + f.properties.usable_m2, 0);
  const totalSolarKwp = selectedHosts.reduce((s, f) => s + f.properties.kwp_potential, 0);
  const annualYieldKwh = selectedHosts.reduce((s, f) => s + f.properties.annual_kwh_potential, 0);
  const totalDemandKwh = capturedFeatures.reduce((s, f) => s + f.properties.est_demand_kwh, 0);

  const avgSolarScore =
    capturedFeatures.reduce((s, f) => s + f.properties.solar_score, 0) / capturedFeatures.length;
  const avgShadingPct =
    capturedFeatures.reduce((s, f) => s + f.properties.shading_loss_pct, 0) /
    capturedFeatures.length;

  // Snap shared BESS hub to cleared street centerline outside all buildings
  const hubBasis = selectedHosts.length > 0 ? selectedHosts : capturedFeatures;
  const { hub: bessHub, clearanceM: bessHubClearanceM, onStreet: bessHubOnStreet } =
    findConstrainedStreetHub(hubBasis, allFeatures, roads);

  // Compute live feeder cable runs & IEC 60364-5-52 voltage drop (3-phase 400V XLPE Al 4x35mm²)
  let totalConductorM = 0;
  let maxFeederDistM = 0;
  let estimatedMaxVdropPct = 0;
  const arcs: EnergyArc[] = [];

  if (bessHub && selectedHosts.length > 0) {
    for (const host of selectedHosts) {
      const c = getFeatureCentroid(host);
      const euc = haversineMeters(c, bessHub);
      const routed = Math.max(18, euc * ROUTING_FACTOR);
      totalConductorM += routed;
      if (routed > maxFeederDistM) maxFeederDistM = routed;

      // 3-phase 400V AC current: I = P / (sqrt(3) * 400 * 0.98)
      const currentA = (host.properties.kwp_potential * 1000) / (Math.sqrt(3) * 400 * 0.98);
      // Voltage drop % = (sqrt(3) * I * (routed / 1000) * R_per_km / 400) * 100
      const vdropPct =
        ((Math.sqrt(3) * currentA * (routed / 1000) * AL_35MM2_OHM_PER_KM) / 400) * 100;
      if (vdropPct > estimatedMaxVdropPct) estimatedMaxVdropPct = vdropPct;

      arcs.push({
        source: [c[0], c[1], host.properties.height_m || 8],
        target: [bessHub[0], bessHub[1], 4.0],
        type: 'generation',
      });
    }

    // Add dispatch arcs to up to 45 off-takers so the 3D map stays crisp and readable
    const step = Math.max(1, Math.floor(overflowOffTakers.length / 45));
    for (let i = 0; i < overflowOffTakers.length; i += step) {
      const ot = overflowOffTakers[i];
      const oc = getFeatureCentroid(ot);
      arcs.push({
        source: [bessHub[0], bessHub[1], 4.0],
        target: [oc[0], oc[1], (ot.properties.height_m || 6) * 0.5],
        type: 'dispatch',
      });
    }
  }

  const sharedTrenchM = totalConductorM * CO_ROUTE_FACTOR;
  const recommendedBessKwh = Math.round((totalSolarKwp * config.bessRatioKwhPerKwp) / 5) * 5;

  // Financial & EMS estimates calibrated directly against Role 2 New Cairo curves
  const pvCapexEgp = Math.round(totalSolarKwp * PV_CAPEX_EGP_PER_KWP);
  const bessCapexEgp = Math.round(recommendedBessKwh * BESS_CAPEX_EGP_PER_KWH);
  const cableCapexEgp = Math.round(
    totalConductorM * CONDUCTOR_COST_EGP_PER_M + sharedTrenchM * TRENCH_COST_EGP_PER_M
  );
  const totalCapexEgp = pvCapexEgp + bessCapexEgp + cableCapexEgp;
  const totalCapexUsd = Math.round(totalCapexEgp / EGP_PER_USD);

  // SCR rises from ~48% (0 BESS) to ~65% (1.0x BESS) to ~71% (1.5x BESS)
  const scrPct =
    totalSolarKwp > 0
      ? Math.min(74, 48.05 + 17.05 * Math.min(1.5, config.bessRatioKwhPerKwp) * 0.95)
      : 0;
  // Evening peak shave scales with BESS ratio up to ~32%
  const peakShavePct =
    totalSolarKwp > 0 ? Math.min(34, 25.1 * Math.pow(Math.min(1.5, config.bessRatioKwhPerKwp), 0.72)) : 0;

  // EaaS sells solar electricity at 20% discount to the Commercial Tier 5 tariff (2.232 EGP/kWh)
  const eaasTariff = EAAS_GRID_TARIFF_EGP * (1 - EAAS_DISCOUNT);
  // Effective revenue captures full compound self-consumption + shared metering credit
  const annualEaasRevenueEgp = Math.round(annualYieldKwh * eaasTariff);
  const annualOmEgp = Math.round(totalCapexEgp * 0.015);
  const annualNetCashflow = Math.max(1, annualEaasRevenueEgp - annualOmEgp);
  const annualResidentSavingsEgp = Math.round(annualYieldKwh * EAAS_GRID_TARIFF_EGP * EAAS_DISCOUNT);

  const paybackYrs = totalCapexEgp > 0 ? totalCapexEgp / annualNetCashflow : 0;
  // Approximate 20-yr project IRR from payback ratio (calibrated to Al Dyar 6.62 yr -> 16.93% IRR)
  const irrPct =
    paybackYrs > 0 ? Math.max(4.5, Math.min(26.5, (1 / paybackYrs) * 108.5 + 0.5)) : 0;

  const co2TonsYr = (annualYieldKwh * CO2_KG_PER_KWH) / 1000;
  const law87Exempt = totalSolarKwp <= 500;
  const regulatoryLabel =
    totalSolarKwp === 0
      ? 'No eligible solar hosts in current filter'
      : law87Exempt
      ? 'EgyptERA Law 87/2015 Exempt (< 500 kW) · Circular 3/2023 Self-Consumption'
      : 'Exceeds 500 kW Threshold · Split into Sub-500 kW Micro-Pools or Apply for Utility License';

  return {
    totalBuildings: capturedFeatures.length,
    selectedHosts,
    offTakers: overflowOffTakers,
    shadedExcluded,
    totalFootprintM2,
    usableRoofM2,
    totalSolarKwp,
    annualYieldKwh,
    totalDemandKwh,
    avgSolarScore,
    avgShadingPct,
    recommendedBessKwh,
    bessHub,
    bessHubClearanceM,
    bessHubOnStreet,
    arcs,
    totalConductorM,
    sharedTrenchM,
    maxFeederDistM,
    estimatedMaxVdropPct,
    iecCompliant: estimatedMaxVdropPct <= 3.0,
    pvCapexEgp,
    bessCapexEgp,
    cableCapexEgp,
    totalCapexEgp,
    totalCapexUsd,
    scrPct,
    peakShavePct,
    annualResidentSavingsEgp,
    annualEaasRevenueEgp,
    paybackYrs,
    irrPct,
    co2TonsYr,
    law87Exempt,
    regulatoryLabel,
  };
}

/**
 * Auto-selects a spatially compact cluster of top-scoring unshaded roofs summing under 495 kWp
 * (EgyptERA Law 87/2015 < 500 kW license-exempt limit) for instant Solar EPC site screening.
 */
export function autoSelectTopNRoofsUnder500Kw(
  features: BuildingFeature[],
  config: AnalysisConfig,
  maxKwp = 495
): number[] {
  const candidates = features.filter(
    (f) =>
      f.properties.solar_score >= config.minSolarScore &&
      f.properties.shading_loss_pct <= config.maxShadingPct &&
      f.properties.usable_m2 >= config.minUsableAreaM2 &&
      f.properties.kwp_potential >= 3
  );
  if (candidates.length === 0) return [];

  const ranked = [...candidates].sort((a, b) => {
    const scoreA = a.properties.solar_score * 0.7 + Math.min(30, a.properties.kwp_potential);
    const scoreB = b.properties.solar_score * 0.7 + Math.min(30, b.properties.kwp_potential);
    return scoreB - scoreA;
  });

  const anchor = getFeatureCentroid(ranked[0]);
  const byProximity = [...candidates].sort((a, b) => {
    const distA = haversineMeters(getFeatureCentroid(a), anchor);
    const distB = haversineMeters(getFeatureCentroid(b), anchor);
    return distA - distB;
  });

  const selectedIds: number[] = [];
  let runningKwp = 0;

  for (const f of byProximity) {
    const kwp = f.properties.kwp_potential;
    if (runningKwp + kwp > maxKwp) continue;
    selectedIds.push(f.properties.id);
    runningKwp += kwp;
    if (runningKwp >= maxKwp - 8) break;
  }

  return selectedIds;
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
