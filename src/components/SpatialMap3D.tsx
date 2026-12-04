import React, { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapboxOverlay } from '@deck.gl/mapbox';
import {
  ArcLayer,
  ColumnLayer,
  GeoJsonLayer,
  PathLayer,
  PolygonLayer,
  ScatterplotLayer,
} from '@deck.gl/layers';
import { X } from 'lucide-react';
import type {
  BessHub,
  BuildingFeature,
  BuildingFeatureCollection,
  CameraSpec,
  EnergyArc,
  SelectionToolMode,
} from '../types/geospatial';
import { buildCirclePolygon } from '../utils/spatialAnalysis';

const DARK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esriDark: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
    },
    esriDarkLabels: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
    },
  },
  layers: [
    { id: 'esri-dark-base', type: 'raster', source: 'esriDark' },
    { id: 'esri-dark-ref', type: 'raster', source: 'esriDarkLabels' },
  ],
};

const ESRI_SAT_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: '&copy; Esri World Imagery',
    },
  },
  layers: [{ id: 'esri-sat', type: 'raster', source: 'esri' }],
};

const ROLE_COLORS: Record<string, [number, number, number, number]> = {
  pooled_host: [16, 185, 129, 235],
  high_roi: [16, 185, 129, 235],
  offtaker: [59, 130, 246, 200],
  shaded_excluded: [239, 68, 68, 220],
  shaded: [239, 68, 68, 220],
  context_neighbor: [100, 116, 139, 165],
  medium_roi: [245, 158, 11, 210],
};

const ROLE_BADGE_STYLES: Record<string, string> = {
  pooled_host: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  high_roi: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  offtaker: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
  shaded_excluded: 'bg-red-500/15 text-red-300 border-red-500/35',
  shaded: 'bg-red-500/15 text-red-300 border-red-500/35',
  medium_roi: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  context_neighbor: 'bg-slate-500/15 text-slate-300 border-slate-500/35',
};

interface SpatialMap3DProps {
  scenarioKey: string;
  geojson: BuildingFeatureCollection;
  roads: [number, number][][];
  arcs: EnergyArc[];
  bess: BessHub | null;
  camera: CameraSpec;
  cameraTrigger: string;
  showSatellite: boolean;
  showArcs: boolean;
  maxBounds?: [[number, number], [number, number]] | null;
  roleFilter?: string | null;
  pinnedBuilding: BuildingFeature | null;
  onPinBuilding: (feature: BuildingFeature | null) => void;
  // Custom spatial selection props (Solar EPC)
  selectionMode?: SelectionToolMode;
  customHostIds?: Set<number>;
  customOfftakerIds?: Set<number>;
  customShadedIds?: Set<number>;
  hasActiveCustomSelection?: boolean;
  radiusCenter?: [number, number] | null;
  radiusMeters?: number;
  polygonVertices?: [number, number][];
  polygonClosed?: boolean;
  customBessHub?: [number, number] | null;
  customArcs?: EnergyArc[];
  onBuildingClick?: (feature: BuildingFeature) => void;
  onMapClick?: (lngLat: [number, number]) => void;
}

interface HoverState {
  feature: BuildingFeature;
  x: number;
  y: number;
}

function BuildingInspectorBody({ feature }: { feature: BuildingFeature }) {
  const p = feature.properties;
  const roleLabel = p.role.replace(/_/g, ' ').toUpperCase();
  const badgeCls = ROLE_BADGE_STYLES[p.role] || ROLE_BADGE_STYLES.context_neighbor;

  return (
    <div className="space-y-1.5 text-[11.5px] leading-snug text-slate-200">
      <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-700/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-white whitespace-nowrap">Building #{p.id}</span>
          <span
            className={`px-1.5 py-0.5 text-[9.5px] font-semibold tracking-wider rounded border whitespace-nowrap ${badgeCls}`}
          >
            {roleLabel}
          </span>
        </div>
      </div>

      {p.gba_id && (
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="text-slate-400">GBA ID</span>
          <span className="font-mono text-slate-300 truncate">{p.gba_id}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">Footprint / 60% Usable</span>
        <span className="font-mono tabular-nums text-white">
          {p.area_m2} m² / <span className="text-emerald-300">{p.usable_m2} m²</span>
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">Official GBA Height</span>
        <span className="font-mono tabular-nums text-white">
          {p.height_m} m
          {p.height_var != null ? (
            <span className="text-slate-400"> (±{p.height_var} m)</span>
          ) : null}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">Solar Score</span>
        <span className="font-mono tabular-nums font-semibold text-emerald-300">
          {p.solar_score} / 100
        </span>
      </div>

      <div className="rounded bg-slate-900/80 border border-slate-800 px-2 py-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            Multi-Season 3D Shading
          </span>
          <span className="font-mono tabular-nums font-semibold text-amber-300">
            {p.shading_loss_pct}% avg
          </span>
        </div>
        {p.winter_shading_pct != null && (
          <div className="mt-1 font-mono tabular-nums text-[10.5px] text-slate-300">
            Win {p.winter_shading_pct}% · Sum {p.summer_shading_pct}% · P90{' '}
            {p.annual_shading_p90_pct}%
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">Solar Potential</span>
        <span className="font-mono tabular-nums text-emerald-300">
          {p.kwp_potential} kWp · {Number(p.annual_kwh_potential).toLocaleString()} kWh/yr
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-400">Est. Annual Demand</span>
        <span className="font-mono tabular-nums text-slate-100">
          {Number(p.est_demand_kwh).toLocaleString()} kWh/yr
        </span>
      </div>

      <div className="pt-1 border-t border-slate-800 text-[10px] text-slate-400">
        Source: {p.height_source}
      </div>
    </div>
  );
}

export const SpatialMap3D: React.FC<SpatialMap3DProps> = ({
  scenarioKey,
  geojson,
  roads,
  arcs,
  bess,
  camera,
  cameraTrigger,
  showSatellite,
  showArcs,
  maxBounds = null,
  roleFilter = null,
  pinnedBuilding,
  onPinBuilding,
  selectionMode = 'inspect',
  customHostIds,
  customOfftakerIds,
  customShadedIds,
  hasActiveCustomSelection = false,
  radiusCenter = null,
  radiusMeters = 160,
  polygonVertices = [],
  polygonClosed = false,
  customBessHub = null,
  customArcs = [],
  onBuildingClick,
  onMapClick,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const styleRef = useRef<boolean>(showSatellite);
  const [hoverInfo, setHoverInfo] = useState<HoverState | null>(null);
  const [styleRevision, setStyleRevision] = useState(0);

  const onMapClickRef = useRef(onMapClick);
  const onBuildingClickRef = useRef(onBuildingClick);
  const onPinBuildingRef = useRef(onPinBuilding);
  const selectionModeRef = useRef(selectionMode);
  onMapClickRef.current = onMapClick;
  onBuildingClickRef.current = onBuildingClick;
  onPinBuildingRef.current = onPinBuilding;
  selectionModeRef.current = selectionMode;

  // Initialize MapLibre + Deck.gl once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: showSatellite ? ESRI_SAT_STYLE : DARK_STYLE,
      center: [camera.lon, camera.lat],
      zoom: camera.zoom,
      pitch: camera.pitch,
      bearing: camera.bearing,
      antialias: true,
      maxBounds: maxBounds ?? undefined,
    });

    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as maplibregl.IControl);
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-left');

    map.on('style.load', () => {
      setStyleRevision((r) => r + 1);
    });

    map.on('click', (e) => {
      if (selectionModeRef.current === 'radius' || selectionModeRef.current === 'polygon') {
        onMapClickRef.current?.([e.lngLat.lng, e.lngLat.lat]);
      }
    });

    mapRef.current = map;
    overlayRef.current = overlay;

    const handleResize = () => map.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Basemap switch
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRef.current === showSatellite) return;
    styleRef.current = showSatellite;
    map.setStyle(showSatellite ? ESRI_SAT_STYLE : DARK_STYLE);
  }, [showSatellite]);

  // Role-based maxBounds lock
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setMaxBounds(maxBounds ?? null);
  }, [maxBounds]);

  // Smooth camera flyTo on scale/focus change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [camera.lon, camera.lat],
      zoom: camera.zoom,
      pitch: camera.pitch,
      bearing: camera.bearing,
      duration: 1350,
      essential: true,
    });
  }, [camera.lon, camera.lat, camera.zoom, camera.pitch, camera.bearing, cameraTrigger]);

  const roadData = useMemo(() => (roads || []).map((path) => ({ path })), [roads]);
  const pinnedId = pinnedBuilding?.properties.id ?? null;

  // Render Deck.gl layers
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const layers: unknown[] = [
      new PathLayer({
        id: 'osm-roads',
        data: roadData,
        getPath: (d: { path: [number, number][] }) => d.path,
        getColor: [148, 163, 184, 75],
        getWidth: 3.5,
        widthMinPixels: 1.2,
        capRounded: true,
        jointRounded: true,
      }),
    ];

    // Optional Solar EPC Radius ring
    if (radiusCenter && selectionMode === 'radius') {
      const circleRing = buildCirclePolygon(radiusCenter, radiusMeters);
      layers.push(
        new PolygonLayer({
          id: 'selection-radius-poly',
          data: [{ polygon: circleRing }],
          getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
          getFillColor: [16, 185, 129, 28],
          getLineColor: [52, 211, 153, 240],
          getLineWidth: 2.5,
          lineWidthMinPixels: 2,
          stroked: true,
          filled: true,
        }),
        new ScatterplotLayer({
          id: 'selection-radius-center',
          data: [{ pos: radiusCenter }],
          getPosition: (d: { pos: [number, number] }) => d.pos,
          getRadius: 7,
          radiusMinPixels: 5,
          getFillColor: [52, 211, 153, 255],
          getLineColor: [11, 17, 27, 255],
          stroked: true,
          lineWidthMinPixels: 2,
        })
      );
    }

    // Optional Solar EPC Custom Polygon
    if (polygonVertices.length > 0 && selectionMode === 'polygon') {
      if (polygonVertices.length >= 3) {
        layers.push(
          new PolygonLayer({
            id: 'selection-custom-polygon',
            data: [{ polygon: [...polygonVertices, polygonVertices[0]] }],
            getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
            getFillColor: polygonClosed ? [16, 185, 129, 28] : [6, 182, 212, 24],
            getLineColor: polygonClosed ? [52, 211, 153, 240] : [6, 182, 212, 240],
            getLineWidth: 2.5,
            lineWidthMinPixels: 2,
            stroked: true,
            filled: true,
          })
        );
      } else if (polygonVertices.length === 2) {
        layers.push(
          new PathLayer({
            id: 'selection-polygon-edge',
            data: [{ path: polygonVertices }],
            getPath: (d: { path: [number, number][] }) => d.path,
            getColor: [6, 182, 212, 240],
            getWidth: 3,
            widthMinPixels: 2,
          })
        );
      }

      layers.push(
        new ScatterplotLayer({
          id: 'selection-polygon-vertices',
          data: polygonVertices.map((pos, idx) => ({ pos, idx })),
          getPosition: (d: { pos: [number, number] }) => d.pos,
          getRadius: 6,
          radiusMinPixels: 5,
          getFillColor: (d: { idx: number }) =>
            d.idx === 0 ? [245, 158, 11, 255] : [6, 182, 212, 255],
          getLineColor: [11, 17, 27, 255],
          stroked: true,
          lineWidthMinPixels: 2,
        })
      );
    }

    // Main 3D GBA Buildings Layer
    layers.push(
      new GeoJsonLayer({
        id: 'buildings-3d',
        data: geojson,
        extruded: true,
        wireframe: true,
        pickable: selectionMode === 'inspect' || selectionMode === 'multipick',
        getElevation: (f: BuildingFeature) => f.properties.height_m || 12,
        getFillColor: (f: BuildingFeature): [number, number, number, number] => {
          const id = f.properties.id;
          if (pinnedId !== null && id === pinnedId) {
            return [248, 250, 252, 245];
          }

          if (hasActiveCustomSelection) {
            if (customHostIds?.has(id)) return [16, 185, 129, 240];
            if (customOfftakerIds?.has(id)) return [59, 130, 246, 205];
            if (customShadedIds?.has(id)) return [239, 68, 68, 225];
            return [51, 65, 85, 85];
          }

          const base = ROLE_COLORS[f.properties.role] || [148, 163, 184, 180];
          if (roleFilter && roleFilter !== 'all' && f.properties.role !== roleFilter) {
            return [51, 65, 85, 65];
          }
          return base;
        },
        getLineColor: (f: BuildingFeature): [number, number, number, number] => {
          if (pinnedId !== null && f.properties.id === pinnedId) {
            return [16, 185, 129, 255];
          }
          return [255, 255, 255, 45];
        },
        lineWidthMinPixels: 1,
        material: { ambient: 0.45, diffuse: 0.65, shininess: 32 },
        updateTriggers: {
          getFillColor: [
            roleFilter,
            pinnedId,
            hasActiveCustomSelection,
            customHostIds?.size,
            customOfftakerIds?.size,
            customShadedIds?.size,
          ],
          getLineColor: [pinnedId],
        },
        onHover: ({ object, x, y }: { object?: BuildingFeature; x: number; y: number }) => {
          if (!object) {
            setHoverInfo(null);
            return;
          }
          setHoverInfo({ feature: object, x, y });
        },
        onClick: ({ object }: { object?: BuildingFeature }) => {
          if (!object) return;
          if (selectionModeRef.current === 'multipick') {
            onBuildingClickRef.current?.(object);
          } else {
            onPinBuildingRef.current(object);
            onBuildingClickRef.current?.(object);
          }
        },
      })
    );

    const activeArcs = hasActiveCustomSelection ? customArcs : arcs;
    const activeBessPos: [number, number] | null = hasActiveCustomSelection
      ? customBessHub
      : bess
      ? [bess.lon, bess.lat]
      : null;

    if (activeBessPos) {
      if (showArcs && activeArcs && activeArcs.length > 0) {
        layers.push(
          new ArcLayer({
            id: 'energy-arcs',
            data: activeArcs,
            getSourcePosition: (d: EnergyArc) => d.source,
            getTargetPosition: (d: EnergyArc) => d.target,
            getSourceColor: (d: EnergyArc) =>
              d.type === 'generation' ? [16, 185, 129, 220] : [245, 158, 11, 185],
            getTargetColor: (d: EnergyArc) =>
              d.type === 'generation' ? [245, 158, 11, 240] : [6, 182, 212, 200],
            getWidth: (d: EnergyArc) => (d.type === 'generation' ? 2.6 : 1.5),
            greatCircle: false,
          })
        );
      }

      const isCompoundScale = !hasActiveCustomSelection && scenarioKey === 'al_dyar_compound';
      const markerRadiusM =
        !hasActiveCustomSelection && bess?.marker_radius_m
          ? bess.marker_radius_m
          : isCompoundScale
          ? 6
          : 4;
      const markerHeightM =
        !hasActiveCustomSelection && bess?.marker_height_m
          ? bess.marker_height_m
          : isCompoundScale
          ? 9
          : 6.5;

      layers.push(
        new ScatterplotLayer({
          id: 'bess-halo',
          data: [{ pos: activeBessPos }],
          getPosition: (d: { pos: [number, number] }) => [d.pos[0], d.pos[1], 0],
          getRadius: isCompoundScale ? 13 : 8.5,
          getFillColor: [245, 158, 11, 55],
          getLineColor: [245, 158, 11, 240],
          stroked: true,
          lineWidthMinPixels: 2,
        }),
        new ColumnLayer({
          id: 'bess-column',
          data: [{ pos: activeBessPos }],
          diskResolution: 6,
          radius: markerRadiusM,
          extruded: true,
          getPosition: (d: { pos: [number, number] }) => [d.pos[0], d.pos[1], 0],
          getElevation: markerHeightM,
          getFillColor: [245, 158, 11, 255],
        })
      );
    }

    overlay.setProps({ layers: layers as never });
  }, [
    scenarioKey,
    geojson,
    roadData,
    arcs,
    bess,
    showArcs,
    roleFilter,
    pinnedId,
    selectionMode,
    hasActiveCustomSelection,
    customHostIds,
    customOfftakerIds,
    customShadedIds,
    radiusCenter,
    radiusMeters,
    polygonVertices,
    polygonClosed,
    customBessHub,
    customArcs,
    styleRevision,
  ]);

  const cursorClass =
    selectionMode === 'radius' || selectionMode === 'polygon'
      ? 'cursor-crosshair'
      : hoverInfo
      ? 'cursor-pointer'
      : 'cursor-grab';

  return (
    <div className={`relative w-full h-full ${cursorClass}`}>
      <div ref={containerRef} className="w-full h-full" />

      {/* Live Hover Tooltip (hidden if hovering the already-pinned building) */}
      {hoverInfo && hoverInfo.feature.properties.id !== pinnedId && (
        <div
          className="pointer-events-none fixed z-30 w-[290px] rounded-xl border border-emerald-500/40 bg-[#0B111B]/95 px-3.5 py-3 shadow-2xl backdrop-blur-md"
          style={{
            left: Math.min(window.innerWidth - 720, Math.max(16, hoverInfo.x + 16)),
            top: Math.min(window.innerHeight - 250, Math.max(82, hoverInfo.y + 16)),
          }}
        >
          <BuildingInspectorBody feature={hoverInfo.feature} />
          <div className="mt-1.5 text-[10px] text-emerald-400/90">
            {selectionMode === 'multipick'
              ? 'Click roof to toggle in custom pool'
              : 'Click building to pin inspector'}
          </div>
        </div>
      )}

      {/* Pinned Click Building Inspector (bottom-left above nav control, recording-safe) */}
      {pinnedBuilding && (
        <div className="fixed bottom-4 left-14 z-30 w-[310px] rounded-xl border border-emerald-500/45 bg-[#0F1724]/95 px-4 py-3.5 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              Pinned Building Inspector
            </span>
            <button
              type="button"
              onClick={() => onPinBuilding(null)}
              aria-label="Close building inspector"
              className="rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <BuildingInspectorBody feature={pinnedBuilding} />
        </div>
      )}
    </div>
  );
};
