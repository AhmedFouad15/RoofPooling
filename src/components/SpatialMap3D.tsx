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
import {
  Box,
  CloudSun,
  Layers,
  RotateCcw,
  Satellite,
  Sun,
  Zap,
} from 'lucide-react';
import type {
  BessHub,
  BuildingFeature,
  BuildingFeatureCollection,
  CameraSpec,
  EnergyArc,
  SelectionToolMode,
} from '../types/geospatial';
import { buildCirclePolygon } from '../utils/spatialAnalysis';

export type BasemapMode = 'light' | 'satellite' | 'dark';
export type MapColorMode = 'network' | 'solar' | 'shading';

const LIGHT_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esriLight: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
    },
    esriLightLabels: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
    },
  },
  layers: [
    { id: 'esri-light-base', type: 'raster', source: 'esriLight' },
    { id: 'esri-light-ref', type: 'raster', source: 'esriLightLabels' },
  ],
};

const DARK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esriDark: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
    },
    esriDarkLabels: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 16,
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
        'https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: '&copy; Esri World Imagery Clarity',
    },
  },
  layers: [
    {
      id: 'esri-sat',
      type: 'raster',
      source: 'esri',
      paint: {
        'raster-contrast': 0.08,
        'raster-saturation': 0.06,
      },
    },
  ],
};

function getStyleForMode(mode: BasemapMode): maplibregl.StyleSpecification {
  if (mode === 'satellite') return ESRI_SAT_STYLE;
  if (mode === 'dark') return DARK_STYLE;
  return LIGHT_STYLE;
}

// Clear, accessible architectural network palette:
// Forest Green = Solar Hosts, Soft Steel Blue = Shared Off-Takers, Muted Red = Shaded, Neutral Grey = Context
const ROLE_COLORS: Record<string, [number, number, number, number]> = {
  pooled_host: [21, 128, 61, 235],
  high_roi: [21, 128, 61, 235],
  offtaker: [96, 138, 189, 200],
  shaded_excluded: [217, 72, 72, 210],
  shaded: [217, 72, 72, 210],
  context_neighbor: [163, 174, 170, 175],
  medium_roi: [217, 119, 6, 215],
};

function getSolarScoreColor(score: number): [number, number, number, number] {
  if (score >= 82) return [20, 83, 45, 240];
  if (score >= 72) return [22, 163, 74, 230];
  if (score >= 60) return [217, 119, 6, 220];
  return [180, 188, 184, 185];
}

function getShadingColor(shadingPct: number): [number, number, number, number] {
  if (shadingPct <= 4) return [21, 128, 61, 225];
  if (shadingPct <= 10) return [132, 179, 98, 220];
  if (shadingPct <= 20) return [217, 119, 6, 225];
  return [217, 72, 72, 230];
}

interface SpatialMap3DProps {
  scenarioKey: string;
  geojson: BuildingFeatureCollection;
  roads: [number, number][][];
  arcs: EnergyArc[];
  bess: BessHub | null;
  camera: CameraSpec;
  cameraTrigger: string;
  basemapMode: BasemapMode;
  onChangeBasemapMode?: (mode: BasemapMode) => void;
  is3DView?: boolean;
  onToggle3DView?: () => void;
  colorMode?: MapColorMode;
  onChangeColorMode?: (mode: MapColorMode) => void;
  showArcs: boolean;
  onToggleArcs?: () => void;
  onResetView?: () => void;
  maxBounds?: [[number, number], [number, number]] | null;
  roleFilter?: string | null;
  pinnedBuilding: BuildingFeature | null;
  onPinBuilding: (feature: BuildingFeature | null) => void;
  // Custom spatial selection props (Pool creation & Solar EPC)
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
  showToolbar?: boolean;
  showLegend?: boolean;
  showNavControl?: boolean;
  compact?: boolean;
  // Optional camera sync for Split View
  externalCamera?: { lon: number; lat: number; zoom: number; pitch: number; bearing: number } | null;
  onCameraMoveEnd?: (cam: { lon: number; lat: number; zoom: number; pitch: number; bearing: number }) => void;
  onMapReady?: (map: maplibregl.Map | null) => void;
}

interface HoverState {
  feature: BuildingFeature;
  x: number;
  y: number;
}

export const SpatialMap3D: React.FC<SpatialMap3DProps> = ({
  scenarioKey,
  geojson,
  roads,
  arcs,
  bess,
  camera,
  cameraTrigger,
  basemapMode,
  onChangeBasemapMode,
  is3DView = true,
  onToggle3DView,
  colorMode = 'network',
  onChangeColorMode,
  showArcs,
  onToggleArcs,
  onResetView,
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
  showToolbar = true,
  showLegend = true,
  showNavControl = true,
  compact = false,
  externalCamera = null,
  onCameraMoveEnd,
  onMapReady,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const styleRef = useRef<BasemapMode>(basemapMode);
  const isApplyingSyncRef = useRef(false);
  const [hoverInfo, setHoverInfo] = useState<HoverState | null>(null);
  const [styleRevision, setStyleRevision] = useState(0);

  const onMapClickRef = useRef(onMapClick);
  const onBuildingClickRef = useRef(onBuildingClick);
  const onPinBuildingRef = useRef(onPinBuilding);
  const selectionModeRef = useRef(selectionMode);
  const onCameraMoveEndRef = useRef(onCameraMoveEnd);
  const onMapReadyRef = useRef(onMapReady);
  onMapClickRef.current = onMapClick;
  onBuildingClickRef.current = onBuildingClick;
  onPinBuildingRef.current = onPinBuilding;
  selectionModeRef.current = selectionMode;
  onCameraMoveEndRef.current = onCameraMoveEnd;
  onMapReadyRef.current = onMapReady;

  // Initialize MapLibre + Deck.gl + ResizeObserver so collapsible sidebars resize cleanly
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getStyleForMode(basemapMode),
      center: [camera.lon, camera.lat],
      zoom: camera.zoom,
      maxZoom: 19.5,
      pitch: is3DView ? camera.pitch : 0,
      bearing: camera.bearing,
      antialias: true,
      maxBounds: maxBounds ?? undefined,
    });

    const overlay = new MapboxOverlay({ interleaved: false, layers: [] });
    map.addControl(overlay as unknown as maplibregl.IControl);
    if (showNavControl) {
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-left');
    }

    map.on('style.load', () => {
      setStyleRevision((r) => r + 1);
    });

    map.on('click', (e) => {
      if (selectionModeRef.current === 'radius' || selectionModeRef.current === 'polygon') {
        onMapClickRef.current?.([e.lngLat.lng, e.lngLat.lat]);
      }
    });

    map.on('moveend', () => {
      if (isApplyingSyncRef.current) return;
      const c = map.getCenter();
      onCameraMoveEndRef.current?.({
        lon: c.lng,
        lat: c.lat,
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      });
    });

    mapRef.current = map;
    overlayRef.current = overlay;
    onMapReadyRef.current?.(map);

    // WebGL context safeguards for dual side-by-side 3D viewports
    const canvas = map.getCanvas();
    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    const handleContextRestored = () => {
      map.resize();
      setStyleRevision((r) => r + 1);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // ResizeObserver automatically handles left/right collapsible panel & split divider transitions
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      resizeObserver.disconnect();
      onMapReadyRef.current?.(null);
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Basemap switch
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRef.current === basemapMode) return;
    styleRef.current = basemapMode;
    map.setStyle(getStyleForMode(basemapMode));
  }, [basemapMode]);

  // 3D vs 2D pitch transition
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({
      pitch: is3DView ? Math.max(45, camera.pitch) : 0,
      duration: 450,
    });
  }, [is3DView, camera.pitch]);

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
      pitch: is3DView ? camera.pitch : 0,
      bearing: camera.bearing,
      duration: 1100,
      essential: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera.lon, camera.lat, camera.zoom, camera.pitch, camera.bearing, cameraTrigger]);

  // External synchronized camera for Split View
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !externalCamera) return;
    isApplyingSyncRef.current = true;
    map.jumpTo({
      center: [externalCamera.lon, externalCamera.lat],
      zoom: externalCamera.zoom,
      pitch: externalCamera.pitch,
      bearing: externalCamera.bearing,
    });
    window.setTimeout(() => {
      isApplyingSyncRef.current = false;
    }, 60);
  }, [externalCamera]);

  const roadData = useMemo(() => (roads || []).map((path) => ({ path })), [roads]);
  const pinnedId = pinnedBuilding?.properties.id ?? null;

  // Render Deck.gl layers
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const roadColor: [number, number, number, number] =
      basemapMode === 'light' ? [100, 116, 110, 65] : [148, 163, 184, 75];

    const layers: unknown[] = [
      new PathLayer({
        id: 'osm-roads',
        data: roadData,
        getPath: (d: { path: [number, number][] }) => d.path,
        getColor: roadColor,
        getWidth: 3.2,
        widthMinPixels: 1,
        capRounded: true,
        jointRounded: true,
      }),
    ];

    // Radius selection overlay
    if (radiusCenter && selectionMode === 'radius') {
      const circleRing = buildCirclePolygon(radiusCenter, radiusMeters);
      layers.push(
        new PolygonLayer({
          id: 'selection-radius-poly',
          data: [{ polygon: circleRing }],
          getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
          getFillColor: [20, 83, 45, 28],
          getLineColor: [20, 83, 45, 225],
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
          getFillColor: [20, 83, 45, 255],
          getLineColor: [255, 255, 255, 255],
          stroked: true,
          lineWidthMinPixels: 2,
        })
      );
    }

    // Polygon selection overlay
    if (polygonVertices.length > 0 && selectionMode === 'polygon') {
      if (polygonVertices.length >= 3) {
        layers.push(
          new PolygonLayer({
            id: 'selection-custom-polygon',
            data: [{ polygon: [...polygonVertices, polygonVertices[0]] }],
            getPolygon: (d: { polygon: [number, number][] }) => d.polygon,
            getFillColor: polygonClosed ? [20, 83, 45, 28] : [37, 99, 235, 24],
            getLineColor: polygonClosed ? [20, 83, 45, 225] : [37, 99, 235, 225],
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
            getColor: [37, 99, 235, 230],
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
            d.idx === 0 ? [217, 119, 6, 255] : [37, 99, 235, 255],
          getLineColor: [255, 255, 255, 255],
          stroked: true,
          lineWidthMinPixels: 2,
        })
      );
    }

    // 3D GBA Buildings Layer
    layers.push(
      new GeoJsonLayer({
        id: 'buildings-3d',
        data: geojson,
        extruded: is3DView,
        wireframe: is3DView,
        pickable: selectionMode === 'inspect' || selectionMode === 'multipick',
        getElevation: (f: BuildingFeature) => (is3DView ? f.properties.height_m || 12 : 0),
        getFillColor: (f: BuildingFeature): [number, number, number, number] => {
          const id = f.properties.id;
          if (pinnedId !== null && id === pinnedId) {
            return [20, 83, 45, 255];
          }

          if (colorMode === 'solar') {
            return getSolarScoreColor(f.properties.solar_score);
          }

          if (colorMode === 'shading') {
            return getShadingColor(f.properties.shading_loss_pct);
          }

          if (hasActiveCustomSelection) {
            if (customHostIds?.has(id)) return [21, 128, 61, 240];
            if (customOfftakerIds?.has(id)) return [59, 130, 246, 200];
            if (customShadedIds?.has(id)) return [217, 72, 72, 215];
            return [180, 190, 186, 115];
          }

          const base = ROLE_COLORS[f.properties.role] || [163, 174, 170, 180];
          if (roleFilter && roleFilter !== 'all' && f.properties.role !== roleFilter) {
            return [180, 190, 186, 85];
          }
          return base;
        },
        getLineColor: (f: BuildingFeature): [number, number, number, number] => {
          if (pinnedId !== null && f.properties.id === pinnedId) {
            return [255, 255, 255, 255];
          }
          return basemapMode === 'light' ? [255, 255, 255, 110] : [255, 255, 255, 55];
        },
        lineWidthMinPixels: 1,
        material: { ambient: 0.55, diffuse: 0.6, shininess: 24 },
        updateTriggers: {
          getFillColor: [
            geojson,
            roleFilter,
            pinnedId,
            colorMode,
            basemapMode,
            hasActiveCustomSelection,
            customHostIds?.size,
            customOfftakerIds?.size,
            customShadedIds?.size,
          ],
          getLineColor: [pinnedId, basemapMode],
          getElevation: [is3DView],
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
            // Warm amber/gold for generation flow -> cobalt blue distribution
            getSourceColor: (d: EnergyArc) =>
              d.type === 'generation' ? [217, 119, 6, 235] : [37, 99, 235, 210],
            getTargetColor: (d: EnergyArc) =>
              d.type === 'generation' ? [245, 158, 11, 240] : [217, 119, 6, 200],
            getWidth: (d: EnergyArc) => (d.type === 'generation' ? 2.6 : 1.6),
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
          getFillColor: [37, 99, 235, 50],
          getLineColor: [37, 99, 235, 230],
          stroked: true,
          lineWidthMinPixels: 2,
        }),
        new ColumnLayer({
          id: 'bess-column',
          data: [{ pos: activeBessPos }],
          diskResolution: 6,
          radius: markerRadiusM,
          extruded: is3DView,
          getPosition: (d: { pos: [number, number] }) => [d.pos[0], d.pos[1], 0],
          getElevation: is3DView ? markerHeightM : 1,
          getFillColor: [37, 99, 235, 255],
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
    is3DView,
    colorMode,
    basemapMode,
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

  const wrapperRect = wrapperRef.current?.getBoundingClientRect();
  const tooltipLeft = hoverInfo
    ? Math.min((wrapperRect?.width ?? 800) - 270, Math.max(12, hoverInfo.x + 14))
    : 0;
  const tooltipTop = hoverInfo
    ? Math.min((wrapperRect?.height ?? 600) - 180, Math.max(12, hoverInfo.y + 14))
    : 0;

  return (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full overflow-hidden bg-[#ECEFED] dark:bg-[#0B1410] ${cursorClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Compact Grouped Map Control Toolbar (Top-Right inside Map Canvas) */}
      {showToolbar && (
        <div className="no-print absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
          {/* Basemap Switcher */}
          {onChangeBasemapMode && (
            <div
              role="group"
              aria-label="Basemap style"
              className="flex items-center rounded-lg border border-[#D8E2DC] bg-white/95 p-0.5 shadow-sm backdrop-blur-sm dark:border-[#293E35] dark:bg-[#101A16]/94"
            >
              {(
                [
                  { id: 'light', label: 'Map', icon: Layers },
                  { id: 'satellite', label: 'Satellite', icon: Satellite },
                  { id: 'dark', label: 'Dark', icon: Layers },
                ] as const
              ).map((opt) => {
                const active = basemapMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeBasemapMode(opt.id)}
                    title={`Switch to ${opt.label} basemap`}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#14532D] text-white dark:bg-[#22C55E] dark:text-[#04140A]'
                        : 'text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Layer & View Mode Toggles */}
          <div className="flex items-center gap-1 rounded-lg border border-[#D8E2DC] bg-white/95 p-0.5 shadow-sm backdrop-blur-sm dark:border-[#293E35] dark:bg-[#101A16]/94">
            {onToggle3DView && (
              <button
                type="button"
                onClick={onToggle3DView}
                title={is3DView ? 'Switch to 2D top-down view' : 'Switch to 3D extruded buildings'}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  is3DView
                    ? 'bg-[#ECF3EE] text-[#14532D] font-semibold dark:bg-[#163324] dark:text-[#4ADE80]'
                    : 'text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                <span>3D</span>
              </button>
            )}

            {onChangeColorMode && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeColorMode(colorMode === 'solar' ? 'network' : 'solar')
                  }
                  title="Visualize rooftop solar suitability potential"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    colorMode === 'solar'
                      ? 'bg-[#ECF3EE] text-[#14532D] font-semibold dark:bg-[#163324] dark:text-[#4ADE80]'
                      : 'text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  {!compact && <span>Solar</span>}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onChangeColorMode(colorMode === 'shading' ? 'network' : 'shading')
                  }
                  title="Visualize multi-season 3D rooftop shading loss"
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                    colorMode === 'shading'
                      ? 'bg-[#FEF3C7] text-[#92400E] font-semibold dark:bg-[#2F2411] dark:text-[#FBBF24]'
                      : 'text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]'
                  }`}
                >
                  <CloudSun className="h-3.5 w-3.5" />
                  {!compact && <span>Shading</span>}
                </button>
              </>
            )}

            {onToggleArcs && (
              <button
                type="button"
                onClick={onToggleArcs}
                title="Toggle energy flow connections between rooftops and shared battery"
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  showArcs
                    ? 'bg-[#FEF3C7] text-[#92400E] font-semibold dark:bg-[#2F2411] dark:text-[#FBBF24]'
                    : 'text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                {!compact && <span>Flow</span>}
              </button>
            )}

            {onResetView && (
              <button
                type="button"
                onClick={onResetView}
                title="Reset camera view"
                aria-label="Reset camera view"
                className="flex items-center justify-center rounded-md p-1.5 text-[#52645D] hover:bg-[#F3F7F5] hover:text-[#111C18] cursor-pointer dark:text-[#9EB3A9] dark:hover:bg-[#182620] dark:hover:text-[#EDF3F0]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clean Minimal Map Legend (Bottom-Right inside Map Canvas) */}
      {showLegend && (
        <div className="no-print pointer-events-none absolute right-3 bottom-8 z-10 rounded-lg border border-[#D8E2DC] bg-white/94 px-3 py-2 shadow-sm backdrop-blur-sm dark:border-[#293E35] dark:bg-[#101A16]/94">
          {colorMode === 'network' && (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-[#33413B] dark:text-[#C5D6CE]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#15803D]" />
                Solar Roof
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#608ABD]" />
                Shared Member
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" />
                Shared Battery
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-[#D97706]" />
                Power Flow
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D94848]" />
                Shaded
              </span>
            </div>
          )}

          {colorMode === 'solar' && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#33413B] dark:text-[#C5D6CE]">
              <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">Solar Score:</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#14532D]" />
                Best (82+)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#16A34A]" />
                Good (72–81)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D97706]" />
                Fair
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#B4BCB8]" />
                Low
              </span>
            </div>
          )}

          {colorMode === 'shading' && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#33413B] dark:text-[#C5D6CE]">
              <span className="font-medium text-[#111C18] dark:text-[#EDF3F0]">Yearly Shade:</span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#15803D]" />
                &lt;= 4%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#84B362]" />
                5–10%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D97706]" />
                11–20%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] bg-[#D94848]" />
                &gt; 20%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Clean Architectural Hover Tooltip */}
      {hoverInfo && (
        <div
          className="pointer-events-none absolute z-30 w-[256px] rounded-lg border border-[#D8E2DC] bg-white/96 px-3.5 py-2.5 shadow-lg backdrop-blur-sm dark:border-[#293E35] dark:bg-[#101A16]/96"
          style={{ left: tooltipLeft, top: tooltipTop }}
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-[#EDF1EF] pb-1.5 dark:border-[#1F3029]">
            <span className="font-display text-xs font-bold text-[#111C18] dark:text-[#EDF3F0]">
              Building #{hoverInfo.feature.properties.id}
            </span>
            <span className="text-[10.5px] font-medium text-[#52645D] dark:text-[#9EB3A9]">
              {hoverInfo.feature.properties.role === 'pooled_host' ||
              hoverInfo.feature.properties.role === 'high_roi'
                ? 'Solar Roof'
                : hoverInfo.feature.properties.role === 'offtaker'
                ? 'Shared Member'
                : hoverInfo.feature.properties.role === 'shaded_excluded' ||
                  hoverInfo.feature.properties.role === 'shaded'
                ? 'Shaded Roof'
                : hoverInfo.feature.properties.role === 'medium_roi'
                ? 'Good Potential'
                : 'Nearby Building'}
            </span>
          </div>

          <div className="mt-2 space-y-1 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-[#64746E] dark:text-[#8DA398]">Usable Roof</span>
              <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                {hoverInfo.feature.properties.usable_m2} m² / {hoverInfo.feature.properties.area_m2} m²
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64746E] dark:text-[#8DA398]">Solar Score</span>
              <span className="font-mono tabular-nums font-semibold text-[#14532D] dark:text-[#4ADE80]">
                {hoverInfo.feature.properties.solar_score} / 100
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64746E] dark:text-[#8DA398]">Shading Loss</span>
              <span className="font-mono tabular-nums text-[#92400E] dark:text-[#FBBF24]">
                {hoverInfo.feature.properties.shading_loss_pct}%
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#64746E] dark:text-[#8DA398]">Solar Output</span>
              <span className="font-mono tabular-nums font-medium text-[#111C18] dark:text-[#EDF3F0]">
                {hoverInfo.feature.properties.kwp_potential} kWp ·{' '}
                {Number(hoverInfo.feature.properties.annual_kwh_potential).toLocaleString()} kWh/yr
              </span>
            </div>
          </div>

          <div className="mt-2 border-t border-[#EDF1EF] pt-1.5 text-[10px] font-medium text-[#14532D] dark:border-[#1F3029] dark:text-[#4ADE80]">
            {selectionMode === 'multipick'
              ? 'Click to add or remove from pool'
              : 'Click to view full building details'}
          </div>
        </div>
      )}
    </div>
  );
};
