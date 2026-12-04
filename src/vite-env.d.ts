/// <reference types="vite/client" />

declare module '*.css';

declare module '@deck.gl/mapbox' {
  export class MapboxOverlay {
    constructor(props?: { interleaved?: boolean; layers?: unknown[] });
    setProps(props: { layers?: unknown[] }): void;
  }
}

declare module '@deck.gl/layers' {
  export class ArcLayer {
    constructor(props: Record<string, unknown>);
  }
  export class ColumnLayer {
    constructor(props: Record<string, unknown>);
  }
  export class GeoJsonLayer {
    constructor(props: Record<string, unknown>);
  }
  export class PathLayer {
    constructor(props: Record<string, unknown>);
  }
  export class PolygonLayer {
    constructor(props: Record<string, unknown>);
  }
  export class ScatterplotLayer {
    constructor(props: Record<string, unknown>);
  }
}
