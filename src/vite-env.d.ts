/// <reference types="vite/client" />

declare module '@deck.gl/mapbox' {
  export class MapboxOverlay {
    constructor(props?: Record<string, unknown>);
    setProps(props: Record<string, unknown>): void;
    finalize(): void;
    onAdd(map: unknown): HTMLElement;
    onRemove(): void;
  }
}

declare module '@deck.gl/layers';

