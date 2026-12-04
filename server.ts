import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Cache parsed datasets in memory for instant role-filtered API responses
const scenariosPath = path.join(__dirname, 'app', 'data', 'scenarios.json');
const role2Dir = path.join(__dirname, 'data', 'role2_optimization');

let cachedScenarios: unknown = null;
let cachedAnalytics: unknown = null;

function loadScenarios() {
  if (!cachedScenarios) {
    cachedScenarios = JSON.parse(fs.readFileSync(scenariosPath, 'utf-8'));
  }
  return cachedScenarios;
}

function loadAnalytics() {
  if (!cachedAnalytics) {
    const readJson = (filename: string) => {
      const fullPath = path.join(role2Dir, filename);
      if (!fs.existsSync(fullPath)) return null;
      return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
    };
    cachedAnalytics = {
      bessSweep: readJson('role2_bess_sizing_sweep.json'),
      cableAudit: readJson('role2_bess_siting_cable_audit.json'),
      dispatch8760: readJson('role2_stage2_bess_dispatch_8760.json'),
      solarAudit: readJson('role2_stage1_solar_audit.json'),
    };
  }
  return cachedAnalytics;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Serve /data/scenarios.json directly per schema contract
  app.get('/data/scenarios.json', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(loadScenarios());
    } catch (err) {
      console.error('Failed to read /data/scenarios.json:', err);
      res.status(500).json({ error: 'Unable to load geospatial scenario dataset' });
    }
  });

  // Serve precomputed geospatial scenarios (API alias)
  app.get('/api/scenarios', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(loadScenarios());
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

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Roof Pooling platform running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
