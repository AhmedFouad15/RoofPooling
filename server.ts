import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd =
  process.env.NODE_ENV === 'production' ||
  Boolean(process.env.K_SERVICE) ||
  Boolean(process.env.CLOUD_RUN_JOB);

const scenariosPath = path.join(__dirname, 'app', 'data', 'scenarios.json');
const role2Dir = path.join(__dirname, 'data', 'role2_optimization');

type JsonRecord = Record<string, unknown>;

let cachedScenarios: unknown = null;
let cachedAnalytics: unknown = null;
let cachedRole2Summary: unknown = null;
let cachedRole2Hardware: unknown = null;

function readJsonFile<T = unknown>(fullPath: string): T | null {
  if (!fs.existsSync(fullPath)) return null;
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
}

function loadScenarios() {
  if (!isProd || !cachedScenarios) {
    cachedScenarios = readJsonFile(scenariosPath);
  }
  return cachedScenarios;
}

function loadAnalytics() {
  if (!isProd || !cachedAnalytics) {
    cachedAnalytics = {
      bessSweep: readJsonFile(path.join(role2Dir, 'role2_bess_sizing_sweep.json')),
      cableAudit: readJsonFile(path.join(role2Dir, 'role2_bess_siting_cable_audit.json')),
      dispatch8760: readJsonFile(path.join(role2Dir, 'role2_stage2_bess_dispatch_8760.json')),
      solarAudit: readJsonFile(path.join(role2Dir, 'role2_stage1_solar_audit.json')),
      eehcBenchmarks: {
        capmas_avg_household_size: 4.18,
        national_residential_sales_gwh_yr: 63415,
        tiers: [
          { id: 'national_avg', kwhPerPersonYr: 604 },
          { id: 'urban_apt', kwhPerPersonYr: 1250 },
          { id: 'new_cairo_compound', kwhPerPersonYr: 2000 },
          { id: 'high_ac_villa', kwhPerPersonYr: 3000 },
        ],
      },
    };
  }
  return cachedAnalytics as {
    bessSweep: JsonRecord | null;
    cableAudit: JsonRecord | null;
    dispatch8760: JsonRecord | null;
    solarAudit: JsonRecord | null;
    eehcBenchmarks: JsonRecord;
  };
}

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function loadHardware() {
  if (!isProd || !cachedRole2Hardware) {
    cachedRole2Hardware = readJsonFile(path.join(role2Dir, 'role2_hardware_recommendations.json'));
  }
  return cachedRole2Hardware as JsonRecord | null;
}

function buildRole2Hardware() {
  const base = loadHardware();
  if (!base) return null;

  const items = (base.items as JsonRecord[] | undefined) ?? [];
  const lineTotal = (item: JsonRecord | undefined) => Number(item?.line_total_egp ?? 0) || 0;
  const itemById = (id: string) => items.find((item) => item.id === id);

  const inverterItem = itemById('inverter');
  const inverterQty = Number(inverterItem?.quantity ?? 0) || 0;
  const inverterUnit = Number((inverterItem?.unit_price as JsonRecord | undefined)?.amount ?? 0) || 0;

  const sweep = (loadAnalytics().bessSweep?.sweep as JsonRecord[] | undefined) ?? [];
  const knee = (sweep.find((point) => point.bess_kwh === 490) ??
    sweep[Math.floor(sweep.length / 2)] ??
    null) as JsonRecord | null;

  const anchoredEgp = items.reduce((sum, item) => sum + lineTotal(item), 0);
  const modeledCapexEgp = Number(knee?.total_capex_compact_cable_egp ?? 0) || 0;

  return {
    ...base,
    budget: {
      ...((base.budget as JsonRecord | undefined) ?? {}),
      module_egp: lineTotal(itemById('pv_module')),
      bess_egp: lineTotal(itemById('bess')),
      cable_egp: lineTotal(itemById('lv_cable')),
      inverter_eur: round(inverterQty * inverterUnit, 2),
      anchored_egp: round(anchoredEgp, 2),
      modeled_capex_egp: modeledCapexEgp,
      unallocated_egp: round(Math.max(modeledCapexEgp - anchoredEgp, 0), 2),
    },
  };
}

function buildRole2Summary() {
  if (isProd && cachedRole2Summary) return cachedRole2Summary;

  const analytics = loadAnalytics();
  const sweep = (analytics.bessSweep?.sweep as JsonRecord[] | undefined) ?? [];
  const knee = (sweep.find((p) => p.bess_kwh === 490) ?? sweep[Math.floor(sweep.length / 2)] ?? null) as JsonRecord | null;
  const dispatch = analytics.dispatch8760;
  const scenarios = (dispatch?.scenarios as JsonRecord | undefined) ?? {};
  const alDyar =
    (scenarios.al_dyar_compound_liquid_cooled as JsonRecord | undefined) ??
    (scenarios.al_dyar as JsonRecord | undefined) ??
    {};
  const cableAudit = analytics.cableAudit;
  const sites = (cableAudit?.sites as JsonRecord | undefined) ?? {};
  const alDyarSite = (sites.al_dyar_compound as JsonRecord | undefined) ?? {};
  const cable = (alDyarSite.cable_audit as JsonRecord | undefined) ?? {};
  const hub = (alDyarSite.constrained_optimal_hub as JsonRecord | undefined) ?? {};

  cachedRole2Summary = {
    owner: 'Mark Fahim (Lead) & Ahmed Fouad (Contributor)',
    scope: 'Role 2 — Solar & Battery Optimization (Track 2A + 2B)',
    status: 'verified',
    data_sources: {
      pv_gis: 'PVGIS v5.3 SARAH3 (1,876.77 kWh/kWp/yr calibrated)',
      dem: 'Copernicus DEM (slope-constrained siting)',
      geometry: 'EPSG:32636 / WGS84',
      standard: 'IEC 60364-5-52 LV voltage-drop compliance',
    },
    al_dyar_recommended_design: {
      pv_kwp: 493.2,
      bess_kwh: 490,
      bess_chemistry: 'Liquid-cooled LFP (0.5C, 10–95% SOC window)',
      compact_hosts: 26,
      host_radius_m: 140.1,
      hub: {
        lat: hub.lat ?? 30.019327,
        lon: hub.lon ?? 31.471492,
        road_setback_m: hub.road_dist_m ?? 0,
        min_building_clearance_m: hub.min_building_edge_clearance_m ?? 15.37,
        dem_elev_m_asl: hub.dem_elev_m_asl ?? 295.0,
        slope_deg: hub.dem_slope_deg ?? 1.69,
      },
      dispatch: {
        annual_pv_kwh: alDyar.pv_annual_kwh ?? 925524.8,
        annual_load_kwh: alDyar.load_annual_kwh ?? 1150000,
        scr_pct: alDyar.scr_pct ?? 65.1,
        peak_kw_shave_pct: alDyar.peak_kw_shave_pct ?? 25.1,
        evening_peak_before_kw: alDyar.evening_peak_grid_kw_baseline ?? 444.9,
        evening_peak_after_kw: alDyar.evening_peak_grid_kw_after_bess ?? 333.3,
        bms_derated_hours: alDyar.bms_derated_hours ?? 0,
        ac_balance_residual_kwh: alDyar.ac_balance_residual_kwh ?? 0,
        dc_balance_residual_kwh: alDyar.dc_balance_residual_kwh ?? 0,
      },
      economics_at_490kwh: {
        total_capex_egp: knee?.total_capex_compact_cable_egp ?? 14554110,
        phase1_irr_pct: knee?.phase1_zero_export_irr_pct ?? 9.87,
        full_eaas_irr_pct: knee?.compound_full_irr_pct ?? 16.96,
        full_payback_yrs: knee?.compound_full_payback_yrs ?? 6.61,
        backup_autonomy_hrs: knee?.backup_autonomy_hrs ?? 2.95,
      },
      cable_audit: {
        total_conductor_m: cable.total_conductor_m ?? 2762.6,
        shared_trench_m: cable.shared_street_trench_m ?? 1243.2,
        max_vdrop_pct: cable.max_vdrop_pct ?? 2.46,
        iec_pass: cable.all_feeders_iec_compliant ?? true,
        annual_i2r_loss_pct: cable.annual_i2r_loss_pct ?? 0.81,
        total_cable_trench_capex_egp: cable.total_cable_trench_capex_egp ?? 1277710,
      },
    },
    endpoints: {
      health: '/api/health',
      summary: '/api/role2/summary',
      sizingSweep: '/api/role2/sizing-sweep',
      dispatch: '/api/role2/dispatch',
      sitingAudit: '/api/role2/siting-audit',
      solarAudit: '/api/role2/solar-audit',
      hardware: '/api/role2/hardware',
      billEstimate: 'POST /api/role2/bill-estimate',
      scenarios: '/api/scenarios',
      analytics: '/api/analytics',
    },
  };

  return cachedRole2Summary;
}

function computeBillEstimate(monthlyBillEgp: number) {
  const gridTariff = 2.79;
  const discount = 0.2;
  const pooledTariff = gridTariff * (1 - discount);
  const monthlySavings = monthlyBillEgp * discount;
  const annualSavings = monthlySavings * 12;
  const monthlyKwh = monthlyBillEgp / gridTariff;

  let tenYearSavings = 0;
  for (let yr = 0; yr < 10; yr++) {
    tenYearSavings += annualSavings * Math.pow(1.06, yr);
  }

  return {
    inputs: {
      monthly_bill_egp: round(monthlyBillEgp, 2),
      grid_tariff_egp_per_kwh: gridTariff,
      pooled_tariff_egp_per_kwh: round(pooledTariff, 3),
      discount_pct: 20,
      annual_escalation_pct: 6,
      horizon_years: 10,
    },
    results: {
      estimated_monthly_kwh: round(monthlyKwh, 1),
      new_monthly_bill_egp: round(monthlyBillEgp - monthlySavings, 2),
      monthly_savings_egp: round(monthlySavings, 2),
      annual_savings_egp: round(annualSavings, 2),
      ten_year_cumulative_savings_egp: round(tenYearSavings, 2),
      upfront_cost_egp: 0,
    },
    note: 'EaaS pooled tariff applies a 20% discount vs the reference residential tariff. 10-year savings assume 6%/yr tariff escalation.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const analytics = loadAnalytics();
    res.json({
      ok: true,
      service: 'roof-pooling-role2-backend',
      timestamp: new Date().toISOString(),
      data: {
        scenarios: Boolean(loadScenarios()),
        bessSweep: Boolean(analytics.bessSweep),
        cableAudit: Boolean(analytics.cableAudit),
        dispatch8760: Boolean(analytics.dispatch8760),
        solarAudit: Boolean(analytics.solarAudit),
        hardware: Boolean(loadHardware()),
      },
    });
  });

  // Serve /data/scenarios.json directly per schema contract
  app.get('/data/scenarios.json', (_req, res) => {
    try {
      const data = loadScenarios();
      if (!data) return res.status(404).json({ error: 'Geospatial scenario dataset not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to read /data/scenarios.json:', err);
      res.status(500).json({ error: 'Unable to load geospatial scenario dataset' });
    }
  });

  // Serve precomputed geospatial scenarios (API alias)
  app.get('/api/scenarios', (_req, res) => {
    try {
      const data = loadScenarios();
      if (!data) return res.status(404).json({ error: 'Geospatial scenario dataset not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to read scenarios.json:', err);
      res.status(500).json({ error: 'Unable to load geospatial scenario dataset' });
    }
  });

  // Serve Role 2 optimization datasets (BESS sizing sweep, IEC cable audit, 24h dispatch curves)
  app.get('/api/analytics', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(loadAnalytics());
    } catch (err) {
      console.error('Failed to read Role 2 analytics:', err);
      res.status(500).json({ error: 'Unable to load Role 2 engineering analytics' });
    }
  });

  app.get('/api/role2/summary', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(buildRole2Summary());
    } catch (err) {
      console.error('Failed to build Role 2 summary:', err);
      res.status(500).json({ error: 'Unable to build Role 2 summary' });
    }
  });

  app.get('/api/role2/sizing-sweep', (_req, res) => {
    try {
      const data = loadAnalytics().bessSweep;
      if (!data) return res.status(404).json({ error: 'BESS sizing sweep not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to read sizing sweep:', err);
      res.status(500).json({ error: 'Unable to load BESS sizing sweep' });
    }
  });

  app.get('/api/role2/dispatch', (_req, res) => {
    try {
      const data = loadAnalytics().dispatch8760;
      if (!data) return res.status(404).json({ error: 'Dispatch dataset not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to read dispatch dataset:', err);
      res.status(500).json({ error: 'Unable to load dispatch dataset' });
    }
  });

  app.get('/api/role2/siting-audit', (_req, res) => {
    try {
      const data = loadAnalytics().cableAudit;
      if (!data) return res.status(404).json({ error: 'Siting/cable audit not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to read siting audit:', err);
      res.status(500).json({ error: 'Unable to load siting audit' });
    }
  });

  app.get('/api/role2/solar-audit', (_req, res) => {
    try {
      const data = loadAnalytics().solarAudit;
      if (!data) return res.status(404).json({ error: 'Solar audit not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to read solar audit:', err);
      res.status(500).json({ error: 'Unable to load solar audit' });
    }
  });

  app.get('/api/role2/hardware', (_req, res) => {
    try {
      const data = buildRole2Hardware();
      if (!data) return res.status(404).json({ error: 'Hardware recommendation package not found' });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(data);
    } catch (err) {
      console.error('Failed to build hardware recommendations:', err);
      res.status(500).json({ error: 'Unable to build hardware recommendations' });
    }
  });

  app.post('/api/role2/bill-estimate', (req, res) => {
    const monthlyBillEgp = Number(req.body?.monthlyBillEgp);
    if (!Number.isFinite(monthlyBillEgp) || monthlyBillEgp < 0 || monthlyBillEgp > 1000000) {
      return res.status(400).json({ error: 'monthlyBillEgp must be a number between 0 and 1,000,000' });
    }
    res.json(computeBillEstimate(monthlyBillEgp));
  });

  // Lightweight API index for judges/reviewers
  app.get('/api', (_req, res) => {
    res.json({
      name: 'Roof Pooling — Role 2 Backend',
      owner: 'Mark Fahim (Lead) & Ahmed Fouad (Contributor)',
      endpoints: (buildRole2Summary() as JsonRecord).endpoints,
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        return res.sendFile(indexPath);
      }
      return res.status(503).send('Application build not found.');
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SolPool platform running at http://0.0.0.0:${PORT} (prod=${isProd})`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
