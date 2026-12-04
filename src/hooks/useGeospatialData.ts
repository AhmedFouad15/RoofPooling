import { useCallback, useEffect, useState } from 'react';
import type {
  Role2AnalyticsPayload,
  Role2HardwarePayload,
  Role2SummaryPayload,
  ScenariosPayload,
} from '../types/geospatial';

interface UseGeospatialDataResult {
  scenariosData: ScenariosPayload | null;
  analyticsData: Role2AnalyticsPayload | null;
  role2Summary: Role2SummaryPayload | null;
  role2Hardware: Role2HardwarePayload | null;
  loading: boolean;
  error: string | null;
  uploadScenariosFile: (file: File) => Promise<void>;
}

export function useGeospatialData(): UseGeospatialDataResult {
  const [scenariosData, setScenariosData] = useState<ScenariosPayload | null>(null);
  const [analyticsData, setAnalyticsData] = useState<Role2AnalyticsPayload | null>(null);
  const [role2Summary, setRole2Summary] = useState<Role2SummaryPayload | null>(null);
  const [role2Hardware, setRole2Hardware] = useState<Role2HardwarePayload | null>(null);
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

        // Fetch optional Role 2 backend data (analytics + summary). UI keeps verified embedded fallbacks.
        let anJson: Role2AnalyticsPayload | null = null;
        let summaryJson: Role2SummaryPayload | null = null;
        let hardwareJson: Role2HardwarePayload | null = null;
        try {
          const [anRes, summaryRes, hardwareRes] = await Promise.all([
            fetch('/api/analytics'),
            fetch('/api/role2/summary'),
            fetch('/api/role2/hardware'),
          ]);
          if (anRes.ok) anJson = (await anRes.json()) as Role2AnalyticsPayload;
          if (summaryRes.ok) summaryJson = (await summaryRes.json()) as Role2SummaryPayload;
          if (hardwareRes.ok) hardwareJson = (await hardwareRes.json()) as Role2HardwarePayload;
        } catch {
          // Embedded verified Role 2 datasets handle charts/tables when backend is unavailable.
        }

        if (!cancelled) {
          setScenariosData(scJson);
          setAnalyticsData(anJson);
          setRole2Summary(summaryJson);
          setRole2Hardware(hardwareJson);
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

  return {
    scenariosData,
    analyticsData,
    role2Summary,
    role2Hardware,
    loading,
    error,
    uploadScenariosFile,
  };
}
