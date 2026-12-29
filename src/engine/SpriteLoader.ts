/**
 * SpriteLoader & Crisp Pixel-Art Offscreen Baker
 *
 * - Provides deterministic native 1:1 integer pixel rasterization (`PixelCanvas`) with
 *   ASCII pixel-matrix stamping, automatic `#000000` outer outlines, pixel-level palette
 *   remapping (Hive Fleet Behemoth, Black Rage Death Company, Phase 2 Enraged Boss), and
 *   pre-baked solid `#ffffff` hit-flash silhouettes (`globalCompositeOperation = 'source-in'`).
 */

export interface BakedSprite {
  canvas: HTMLCanvasElement;
  flashCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  nativeFacing?: 'left' | 'right';
}

export type PixelRecolorFn = (
  r: number,
  g: number,
  b: number,
  a: number,
  x: number,
  y: number,
  w: number,
  h: number
) => [number, number, number, number];

/**
 * Low-resolution integer pixel buffer for crafting crisp 16-bit / 32-bit sprites.
 * Every primitive snaps strictly to integer pixels (zero anti-aliasing).
 */
export class PixelCanvas {
  public readonly width: number;
  public readonly height: number;
  private grid: (string | null)[];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.grid = new Array<string | null>(width * height).fill(null);
  }

  public px(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this.grid[iy * this.width + ix] = color;
  }

  public clearPx(x: number, y: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this.grid[iy * this.width + ix] = null;
  }

  public get(x: number, y: number): string | null {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return null;
    return this.grid[y * this.width + x];
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.px(px, py, color);
      }
    }
  }

  /** Crisp Bresenham pixel line with optional integer brush thickness */
  public line(x0: number, y0: number, x1: number, y1: number, color: string, thickness = 1): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    const r = Math.floor(thickness / 2);
    while (true) {
      if (thickness <= 1) {
        this.px(ix0, iy0, color);
      } else {
        this.rect(ix0 - r, iy0 - r, thickness, thickness, color);
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = err * 2;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  /** Crisp pixel-stepped filled ellipse */
  public ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    const minX = Math.floor(cx - rx);
    const maxX = Math.ceil(cx + rx);
    const minY = Math.floor(cy - ry);
    const maxY = Math.ceil(cy + ry);
    const rx2 = Math.max(0.5, rx * rx);
    const ry2 = Math.max(0.5, ry * ry);
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if ((dx * dx) / rx2 + (dy * dy) / ry2 <= 1.0) {
          this.px(px, py, color);
        }
      }
    }
  }

  /** Crisp pixel-stepped filled polygon via scanline even-odd test */
  public poly(points: Array<[number, number]>, color: string): void {
    if (points.length < 3) return;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of points) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const yStart = Math.max(0, Math.floor(minY));
    const yEnd = Math.min(this.height - 1, Math.ceil(maxY));

    for (let y = yStart; y <= yEnd; y++) {
      const nodes: number[] = [];
      let j = points.length - 1;
      for (let i = 0; i < points.length; i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if ((yi < y + 0.5 && yj >= y + 0.5) || (yj < y + 0.5 && yi >= y + 0.5)) {
          nodes.push(xi + ((y + 0.5 - yi) / (yj - yi)) * (xj - xi));
        }
        j = i;
      }
      nodes.sort((a, b) => a - b);
      for (let n = 0; n < nodes.length - 1; n += 2) {
        const x0 = Math.max(0, Math.floor(nodes[n]));
        const x1 = Math.min(this.width - 1, Math.ceil(nodes[n + 1]));
        for (let x = x0; x <= x1; x++) {
          this.px(x, y, color);
        }
      }
    }
  }

  /** Crisp quadratic Bezier curve rasterized onto integer pixels */
  public quadCurve(
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    color: string,
    thicknessStart = 1,
    thicknessEnd = thicknessStart
  ): void {
    const dist = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
    const steps = Math.max(8, Math.ceil(dist * 1.5));
    let prevX = Math.round(x0);
    let prevY = Math.round(y0);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const omt = 1 - t;
      const x = omt * omt * x0 + 2 * omt * t * cx + t * t * x1;
      const y = omt * omt * y0 + 2 * omt * t * cy + t * t * y1;
      const thick = Math.max(1, Math.round(thicknessStart + (thicknessEnd - thicknessStart) * t));
      const ix = Math.round(x);
      const iy = Math.round(y);
      this.line(prevX, prevY, ix, iy, color, thick);
      prevX = ix;
      prevY = iy;
    }
  }

  /** Crisp pixel-stepped ellipse outline */
  public strokeEllipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    const steps = Math.max(16, Math.ceil(Math.PI * (rx + ry) * 2));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      this.px(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, color);
    }
  }

  /** Pixel-dithered ellipse using ordered 2x2 Bayer pattern for rich retro shading */
  public ditherEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: string,
    density: 0.25 | 0.5 | 0.75 = 0.5
  ): void {
    const minX = Math.floor(cx - rx);
    const maxX = Math.ceil(cx + rx);
    const minY = Math.floor(cy - ry);
    const maxY = Math.ceil(cy + ry);
    const rx2 = Math.max(0.5, rx * rx);
    const ry2 = Math.max(0.5, ry * ry);
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if ((dx * dx) / rx2 + (dy * dy) / ry2 <= 1.0) {
          const bayer = ((px & 1) << 1) | (py & 1);
          const pass =
            density === 0.5
              ? ((px + py) & 1) === 0
              : density === 0.25
                ? bayer === 0
                : bayer !== 3;
          if (pass) this.px(px, py, color);
        }
      }
    }
  }

  /** Stamp an ASCII pixel-art matrix with palette mapping */
  public stampMatrix(
    rows: string[],
    palette: Record<string, string>,
    offsetX = 0,
    offsetY = 0
  ): void {
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) this.px(offsetX + c, offsetY + r, col);
      }
    }
  }

  /** Adds a crisp 1px outer pixel outline around all filled pixels (4-way cardinal outline) */
  public applyOutline(outlineColor = '#000000'): void {
    const toOutline: Array<[number, number]> = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== null) continue;
        if (
          this.get(x - 1, y) !== null ||
          this.get(x + 1, y) !== null ||
          this.get(x, y - 1) !== null ||
          this.get(x, y + 1) !== null
        ) {
          toOutline.push([x, y]);
        }
      }
    }
    for (const [x, y] of toOutline) {
      this.px(x, y, outlineColor);
    }
  }

  /** Bake to an offscreen canvas at 1:1 native pixel resolution */
  public toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const col = this.grid[y * this.width + x];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }
}

/**
 * Generates a pure solid `#ffffff` pixel silhouette using `globalCompositeOperation = 'source-in'`.
 * Matches the crisp solid-white hit flash from the reference art (no colored outline!).
 */
export function bakeWhiteSilhouette(source: HTMLCanvasElement | HTMLImageElement): HTMLCanvasElement {
  const w = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const h =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const off = document.createElement('canvas');
  off.width = Math.max(1, w);
  off.height = Math.max(1, h);
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, off.width, off.height);
  ctx.globalCompositeOperation = 'source-over';
  return off;
}

class SpriteLoader {
  private bakedCache = new Map<string, BakedSprite>();

  /**
   * Lazily bakes & caches a crisp native pixel-art canvas + solid-white hit-flash silhouette.
   */
  public getOrBake(
    key: string,
    baker: () => {
      pixelCanvas: PixelCanvas;
      anchorX?: number;
      anchorY?: number;
      nativeFacing?: 'left' | 'right';
    }
  ): BakedSprite {
    const existing = this.bakedCache.get(key);
    if (existing) return existing;

    const { pixelCanvas, anchorX, anchorY, nativeFacing } = baker();
    const canvas = pixelCanvas.toCanvas();
    const sprite: BakedSprite = {
      canvas,
      flashCanvas: bakeWhiteSilhouette(canvas),
      width: canvas.width,
      height: canvas.height,
      anchorX: anchorX ?? Math.round(canvas.width / 2),
      anchorY: anchorY ?? Math.round(canvas.height / 2),
      nativeFacing: nativeFacing ?? 'right',
    };
    this.bakedCache.set(key, sprite);
    return sprite;
  }

  public clearCache(): void {
    this.bakedCache.clear();
  }
}

export const spriteLoader = new SpriteLoader();
