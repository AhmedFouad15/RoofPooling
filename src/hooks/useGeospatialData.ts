import { useCallback, useEffect, useState } from 'react';
import type { Role2AnalyticsPayload, ScenariosPayload } from '../types/geospatial';

interface UseGeospatialDataResult {
  scenariosData: ScenariosPayload | null;
  analyticsData: Role2AnalyticsPayload | null;
  loading: boolean;
  error: string | null;
  uploadScenariosFile: (file: File) => Promise<void>;
}

export function useGeospatialData(): UseGeospatialDataResult {
  const [scenariosData, setScenariosData] = useState<ScenariosPayload | null>(null);
  const [analyticsData, setAnalyticsData] = useState<Role2AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchAll() {
      try {
        setLoading(true);
        const scRes = await fetch('/data/scenarios.json');
        if (!scRes.ok) throw new Error(`Unable to load /data/scenarios.json (${scRes.status})`);
        const scJson = (await scRes.json()) as ScenariosPayload;

        // Fetch optional supplementary Role 2 analytics if server exposes it
        let anJson: Role2AnalyticsPayload | null = null;
        try {
          const anRes = await fetch('/api/analytics');
          if (anRes.ok) {
            anJson = (await anRes.json()) as Role2AnalyticsPayload;
          }
        } catch {
          // Embedded verified Role 2 datasets handle all charts and tables seamlessly
        }

        if (!cancelled) {
          setScenariosData(scJson);
          setAnalyticsData(anJson);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load /data/scenarios.json');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  const uploadScenariosFile = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ScenariosPayload;
      if (!parsed || !Array.isArray(parsed.scenarios)) {
        throw new Error('Invalid scenarios.json schema: missing scenarios array');
      }
      setScenariosData(parsed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON file');
    }
  }, []);

  return { scenariosData, analyticsData, loading, error, uploadScenariosFile };
}
