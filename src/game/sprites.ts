export type YasuoAnimName =
  | 'idle'
  | 'run'
  | 'slash'
  | 'basic_attack_1'
  | 'basic_attack_2'
  | 'hurt'
  | 'defeat'
  | 'q_skill'
  | 'w_skill'
  | 'e_skill'
  | 'eq_combo'
  | 'r_1'
  | 'r_2'
  | 'r_3'
  | 'r_4'
  | 'wind_wall'
  | 'q3_aura'
  | 'q3_tornado';

export interface SpriteFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  /** Horizontal center of Yasuo's body inside this cropped frame (ignoring bright wind VFX) */
  bodyCenterX: number;
  /** Vertical lift above the sheet's ground baseline (positive = airborne in frame) */
  liftFromGround: number;
  /** Scale-invariant character body mass (sqrt of dark ink pixel count) */
  bodyMass: number;
}

interface SheetConfig {
  src: string;
  expectedFrames: number;
  stripSecondaryDummy?: boolean;
  isGridPanel?: boolean;
  /** Grid layout for panels which place frames on more than one row. */
  gridColumns?: number;
  gridRows?: number;
}

const SHEET_PATHS: Record<YasuoAnimName, SheetConfig> = {
  idle: {
    src: '/assets/aistudio/B__sprite_chibi_Yasuo_nh_p_th__1fee6be4.webp',
    expectedFrames: 4,
  },
  run: {
    src: '/assets/aistudio/B__sprite_Yasuo_chibi_ch_y_999534c0.webp',
    expectedFrames: 5,
  },
  slash: {
    src: '/assets/aistudio/Chu_i_ch_m_katana_5_khung_3f6c756a.webp',
    expectedFrames: 5,
  },
  basic_attack_1: {
    src: '/assets/aistudio/yasuo-attack-type-1.webp',
    expectedFrames: 5,
    isGridPanel: true,
    gridColumns: 5,
    gridRows: 1,
  },
  basic_attack_2: {
    src: '/assets/aistudio/yasuo-attack-type-2.webp',
    expectedFrames: 5,
    isGridPanel: true,
    gridColumns: 5,
    gridRows: 1,
  },
  hurt: {
    src: '/assets/aistudio/B__sprite_chibi_ph_n__ng_tr_ng___n_448e87b2.webp',
    expectedFrames: 3,
  },
  defeat: {
    src: '/assets/aistudio/B__sprite_Yasuo_chibi_ng__g_c_658da8db.webp',
    expectedFrames: 5,
  },
  q_skill: {
    src: '/assets/aistudio/Yasuo_-_Q_skill_6139a84b.webp',
    expectedFrames: 5,
  },
  w_skill: {
    src: '/assets/aistudio/Yasuo_-_W_skill_ce41e919.webp',
    expectedFrames: 5,
  },
  e_skill: {
    src: '/assets/aistudio/Yasuo_-_E_skill_beb800bc.webp',
    expectedFrames: 5,
  },
  eq_combo: {
    src: '/assets/aistudio/Combo_E___Q_41acc520.webp',
    expectedFrames: 6,
  },
  r_1: {
    src: '/assets/aistudio/R_skill_start_-_1_a4b33ff4.webp',
    expectedFrames: 4,
  },
  r_2: {
    src: '/assets/aistudio/R_skill_start_-_2_3a0dc61e.webp',
    expectedFrames: 4,
  },
  r_3: {
    src: '/assets/aistudio/R_skill_-_3_dc17ccf0.webp',
    expectedFrames: 4,
  },
  r_4: {
    src: '/assets/aistudio/R_skill_-_4_a2b83fc3.webp',
    expectedFrames: 4,
    stripSecondaryDummy: true,
  },
  wind_wall: {
    src: '/assets/aistudio/W_assest_56b6e937.webp',
    expectedFrames: 10,
  },
  q3_aura: {
    src: '/assets/aistudio/Q3_effect_66cecbdd.webp',
    expectedFrames: 4,
    isGridPanel: true,
  },
  q3_tornado: {
    src: '/assets/aistudio/Q3_tonardo_effect_a9f78042.webp',
    expectedFrames: 4,
  },
};

class YasuoSpriteManager {
  private animations: Partial<Record<YasuoAnimName, SpriteFrame[]>> = {};
  private animRefMass: Partial<Record<YasuoAnimName, number>> = {};
  private loadingStarted = false;
  private pending = new Map<YasuoAnimName, Promise<void>>();
  private standingRefHeight = 311;
  private standingRefMass = 158;

  public ensureLoaded(): void {
    if (this.loadingStarted || typeof window === 'undefined') return;
    this.loadingStarted = true;

    (Object.keys(SHEET_PATHS) as YasuoAnimName[]).forEach((anim) => {
      const cfg = SHEET_PATHS[anim];
      this.pending.set(anim, new Promise<void>(resolve => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const frames = this.extractFrames(img, cfg);
            if (frames.length === 0) return;
            this.animations[anim] = frames;
            const maxMass = Math.max(1, ...frames.map(frame => frame.bodyMass));
            this.animRefMass[anim] = maxMass;
            if (anim === 'idle') {
              this.standingRefHeight = frames[0].h;
              this.standingRefMass = maxMass;
            }
          } catch {
            // Leave the procedural sprite fallback available on decode errors.
          } finally {
            resolve();
          }
        };
        img.onerror = () => resolve();
        img.src = cfg.src;
      }));
    });
  }

  public waitFor(anim: YasuoAnimName): Promise<void> {
    this.ensureLoaded();
    return this.pending.get(anim) ?? Promise.resolve();
  }

  public isReady(anim: YasuoAnimName): boolean {
    const frames = this.animations[anim];
    return Boolean(frames && frames.length > 0);
  }

  public getStandingRefHeight(): number {
    return this.standingRefHeight;
  }

  public getUniformScale(anim: YasuoAnimName, targetStandingHeight = 84): number {
    const idleH = Math.max(100, this.standingRefHeight);
    const idleMass = Math.max(20, this.standingRefMass);
    const animMass = this.animRefMass[anim] || idleMass;
    const effectiveRefH = idleH * (animMass / idleMass);
    return targetStandingHeight / Math.max(60, effectiveRefH);
  }

  public getMaxFrameHeight(anim: YasuoAnimName): number {
    const frames = this.animations[anim];
    if (!frames || frames.length === 0) return this.standingRefHeight;
    let maxH = 1;
    for (const f of frames) {
      if (f.h > maxH) maxH = f.h;
    }
    return maxH;
  }

  public getFrame(anim: YasuoAnimName, index: number): SpriteFrame | null {
    const frames = this.animations[anim];
    if (!frames || frames.length === 0) return null;
    const clamped = Math.max(0, Math.min(frames.length - 1, index));
    return frames[clamped];
  }

  private extractFrames(img: HTMLImageElement, cfg: SheetConfig): SpriteFrame[] {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return [];

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return [];

    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Remove opaque white backdrop via edge-connected flood-fill
    const r0 = data[0];
    const g0 = data[1];
    const b0 = data[2];
    const a0 = data[3];

    const sheetScale = w / 2172;
    let segments: Array<{ x0: number; x1: number; y0?: number; y1?: number }>;
    if (cfg.isGridPanel) {
      const columns = Math.max(1, cfg.gridColumns ?? cfg.expectedFrames);
      const rows = Math.max(1, cfg.gridRows ?? 1);
      this.cleanGridPanelLines(data, w, h, columns, rows, sheetScale);
      const margin = Math.max(2, Math.round(6 * sheetScale));
      segments = Array.from({ length: cfg.expectedFrames }, (_, i) => {
        const row = Math.floor(i / columns);
        const column = i % columns;
        return {
          x0: Math.floor((column * w) / columns) + margin,
          x1: Math.floor(((column + 1) * w) / columns) - margin,
          y0: Math.floor((row * h) / rows) + margin,
          y1: Math.floor(((row + 1) * h) / rows) - margin,
        };
      });
    } else {
      if (a0 > 20 && r0 > 225 && g0 > 225 && b0 > 225) {
        this.removeEdgeConnectedWhite(data, w, h);
      }
      segments = this.segmentSheet(data, w, h, cfg.expectedFrames, sheetScale);
    }

    if (cfg.stripSecondaryDummy) {
      this.removeSecondaryCharacters(data, w, h, segments, sheetScale);
    }

    ctx.putImageData(imgData, 0, 0);

    const boundsList: Array<{
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      bodyCenterX: number;
      bodyMass: number;
    }> = [];

    for (const seg of segments) {
      const y0 = seg.y0 ?? 0;
      const y1 = seg.y1 ?? h - 1;
      let minY = y1;
      let maxY = 0;
      let minX = seg.x1;
      let maxX = seg.x0;
      let bodySumX = 0;
      let bodyCount = 0;

      for (let y = y0; y <= y1; y++) {
        for (let x = seg.x0; x <= seg.x1; x++) {
          const p = (y * w + x) * 4;
          const alpha = data[p + 3];
          if (alpha > 24) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;

            // Dark character ink/clothing pixels locate Yasuo's body vs bright wind VFX
            if (alpha > 140 && data[p] < 95 && data[p + 1] < 95 && data[p + 2] < 115) {
              bodySumX += x;
              bodyCount += 1;
            }
          }
        }
      }

      if (maxX <= minX || maxY <= minY) continue;
      const fw = maxX - minX + 1;
      const minBodySamples = Math.max(5, Math.round(20 * sheetScale * sheetScale));
      const bodyCenterX =
        bodyCount > minBodySamples ? bodySumX / bodyCount - minX : fw * 0.5;

      boundsList.push({
        minX,
        maxX,
        minY,
        maxY,
        bodyCenterX,
        bodyMass: Math.sqrt(Math.max(1, bodyCount)),
      });
    }

    if (boundsList.length === 0) return [];

    // Ground baseline is the lowest foot/ground pixel across poses in this sheet
    let groundBaselineY = 0;
    for (const b of boundsList) {
      if (b.maxY > groundBaselineY) groundBaselineY = b.maxY;
    }

    const frames: SpriteFrame[] = [];
    for (const b of boundsList) {
      const fw = b.maxX - b.minX + 1;
      const fh = b.maxY - b.minY + 1;
      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = fw;
      frameCanvas.height = fh;
      const fctx = frameCanvas.getContext('2d');
      if (fctx) {
        fctx.drawImage(off, b.minX, b.minY, fw, fh, 0, 0, fw, fh);
        frames.push({
          canvas: frameCanvas,
          w: fw,
          h: fh,
          bodyCenterX: b.bodyCenterX,
          liftFromGround: Math.max(0, groundBaselineY - b.maxY),
          bodyMass: b.bodyMass,
        });
      }
    }

    return frames;
  }

  private segmentSheet(
    data: Uint8ClampedArray,
    w: number,
    h: number,
    expectedFrames: number,
    sheetScale = 1
  ): Array<{ x0: number; x1: number }> {
    if (expectedFrames <= 1) {
      return [{ x0: 0, x1: w - 1 }];
    }

    const colActive = new Uint8Array(w);
    const colEnergy = new Float32Array(w);

    for (let x = 0; x < w; x++) {
      let hasPixel = false;
      let energy = 0;
      for (let y = 0; y < h; y++) {
        const p = (y * w + x) * 4;
        const a = data[p + 3];
        if (a > 24) {
          hasPixel = true;
          const whiteness = Math.min(data[p], data[p + 1], data[p + 2]);
          energy += (260 - whiteness) * (a / 255);
        }
      }
      colActive[x] = hasPixel ? 1 : 0;
      colEnergy[x] = energy;
    }

    // Bridge small horizontal gaps so detached wind sparks stay attached to their pose
    const maxBridgeGap = Math.max(6, Math.round(26 * sheetScale));
    const bridged = new Uint8Array(colActive);
    let gapCount = 0;
    let gapStart = -1;
    for (let x = 0; x < w; x++) {
      if (colActive[x] === 0) {
        if (gapStart === -1) gapStart = x;
        gapCount++;
      } else {
        if (gapStart !== -1 && gapStart > 0 && gapCount < maxBridgeGap) {
          for (let gx = gapStart; gx < x; gx++) bridged[gx] = 1;
        }
        gapStart = -1;
        gapCount = 0;
      }
    }

    const minSegmentWidth = Math.max(12, Math.round(45 * sheetScale));
    const rawSegments: Array<{ x0: number; x1: number }> = [];
    let inSeg = false;
    let segStart = 0;
    for (let x = 0; x < w; x++) {
      if (bridged[x] && !inSeg) {
        inSeg = true;
        segStart = x;
      } else if (!bridged[x] && inSeg) {
        if (x - 1 - segStart > minSegmentWidth) {
          rawSegments.push({ x0: segStart, x1: x - 1 });
        }
        inSeg = false;
      }
    }
    if (inSeg && w - 1 - segStart > minSegmentWidth) {
      rawSegments.push({ x0: segStart, x1: w - 1 });
    }

    if (rawSegments.length === expectedFrames) {
      return rawSegments;
    }

    // Fallback: locate lowest-ink vertical valley near each expected cell boundary
    const splitXs: number[] = [0];
    const searchRadius = Math.min(Math.max(20, Math.round(95 * sheetScale)), Math.floor(w / (expectedFrames * 3.2)));
    const minCellPad = Math.max(12, Math.round(40 * sheetScale));
    for (let i = 1; i < expectedFrames; i++) {
      const center = Math.round((i * w) / expectedFrames);
      const lo = Math.max(splitXs[splitXs.length - 1] + minCellPad, center - searchRadius);
      const hi = Math.min(w - minCellPad, center + searchRadius);

      let bestX = center;
      let bestEnergy = Infinity;
      for (let x = lo; x <= hi; x++) {
        if (colEnergy[x] < bestEnergy) {
          bestEnergy = colEnergy[x];
          bestX = x;
        }
      }

      // If there's a zero-energy whitespace gap, cut right through its midpoint
      if (bestEnergy === 0) {
        let g0 = bestX;
        let g1 = bestX;
        while (g0 > lo && colEnergy[g0 - 1] === 0) g0--;
        while (g1 < hi && colEnergy[g1 + 1] === 0) g1++;
        bestX = Math.round((g0 + g1) / 2);
      }

      splitXs.push(bestX);
    }
    splitXs.push(w);

    return Array.from({ length: expectedFrames }, (_, i) => ({
      x0: splitXs[i],
      x1: Math.max(splitXs[i], splitXs[i + 1] - 1),
    }));
  }

  private removeSecondaryCharacters(
    data: Uint8ClampedArray,
    w: number,
    h: number,
    segments: Array<{ x0: number; x1: number; y0?: number; y1?: number }>,
    sheetScale = 1
  ): void {
    const isCharPixel = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = data[p + 3];
      if (a < 24) return false;
      // Ignore bright cyan/blue wind VFX so connected wind arcs never bridge Yasuo to knocked targets
      if (b > r + 18 && b > 140 && g > 110) return false;
      return true;
    };

    for (const seg of segments) {
      const sw = seg.x1 - seg.x0 + 1;
      if (sw <= 0) continue;
      const vis = new Uint8Array(sw * h);
      const comps: Array<{ pixels: number[]; warm: number }> = [];

      for (let y = 0; y < h; y++) {
        for (let x = seg.x0; x <= seg.x1; x++) {
          const li = y * sw + (x - seg.x0);
          if (vis[li] || !isCharPixel(y * w + x)) continue;

          const q: number[] = [li];
          vis[li] = 1;
          let head = 0;
          let warm = 0;

          while (head < q.length) {
            const cur = q[head++];
            const cy = (cur / sw) | 0;
            const cx = seg.x0 + (cur % sw);
            const p = (cy * w + cx) * 4;
            if (data[p] > data[p + 2] + 16 && data[p] > 70) {
              warm++;
            }

            if (cx > seg.x0) {
              const nli = cur - 1;
              if (!vis[nli] && isCharPixel(cy * w + cx - 1)) {
                vis[nli] = 1;
                q.push(nli);
              }
            }
            if (cx < seg.x1) {
              const nli = cur + 1;
              if (!vis[nli] && isCharPixel(cy * w + cx + 1)) {
                vis[nli] = 1;
                q.push(nli);
              }
            }
            if (cy > 0) {
              const nli = cur - sw;
              if (!vis[nli] && isCharPixel((cy - 1) * w + cx)) {
                vis[nli] = 1;
                q.push(nli);
              }
            }
            if (cy < h - 1) {
              const nli = cur + sw;
              if (!vis[nli] && isCharPixel((cy + 1) * w + cx)) {
                vis[nli] = 1;
                q.push(nli);
              }
            }
          }

          const areaScale = sheetScale * sheetScale;
          if (q.length > Math.max(25, Math.round(200 * areaScale))) {
            comps.push({ pixels: q, warm });
          }
        }
      }

      if (comps.length <= 1) continue;
      let maxSize = 0;
      for (const c of comps) {
        if (c.pixels.length > maxSize) maxSize = c.pixels.length;
      }

      const minWarmPixels = Math.max(150, Math.round(1200 * sheetScale * sheetScale));
      const fringe = Math.max(1, Math.round(2 * sheetScale));
      for (const c of comps) {
        if (c.pixels.length < maxSize * 0.45 && c.warm > minWarmPixels) {
          for (const li of c.pixels) {
            const cy = (li / sw) | 0;
            const cx = seg.x0 + (li % sw);
            // Clear pixel and tiny anti-aliased fringe (preserving bright cyan wind if nearby)
            for (let dy = -fringe; dy <= fringe; dy++) {
              const ny = cy + dy;
              if (ny < 0 || ny >= h) continue;
              for (let dx = -fringe; dx <= fringe; dx++) {
                const nx = cx + dx;
                if (nx < seg.x0 || nx > seg.x1) continue;
                const p = (ny * w + nx) * 4;
                if (dy === 0 && dx === 0) {
                  data[p + 3] = 0;
                } else if (!(data[p + 2] > data[p] + 24 && data[p + 2] > 150)) {
                  data[p + 3] = 0;
                }
              }
            }
          }
        }
      }
    }
  }

  private removeEdgeConnectedWhite(data: Uint8ClampedArray, w: number, h: number): void {
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isBackdrop = (idx: number): boolean => {
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = data[p + 3];
      if (a < 15) return true;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      return minC > 224 && maxC - minC < 26;
    };

    const enqueue = (x: number, y: number) => {
      const idx = y * w + x;
      if (!visited[idx] && isBackdrop(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      data[idx * 4 + 3] = 0;

      const x = idx % w;
      const y = (idx / w) | 0;

      if (x > 0) enqueue(x - 1, y);
      if (x < w - 1) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y < h - 1) enqueue(x, y + 1);
    }

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (visited[idx]) continue;
        const p = idx * 4;
        if (data[p] > 195 && data[p + 1] > 195 && data[p + 2] > 195) {
          const touchesBg =
            visited[idx - 1] || visited[idx + 1] || visited[idx - w] || visited[idx + w];
          if (touchesBg) {
            data[p + 3] = Math.round(data[p + 3] * 0.35);
          }
        }
      }
    }
  }

  private cleanGridPanelLines(
    data: Uint8ClampedArray,
    w: number,
    h: number,
    columns: number,
    rows: number,
    sheetScale = 1
  ): void {
    const dividers: number[] = [];
    for (let i = 1; i < columns; i++) {
      dividers.push(Math.round((i * w) / columns));
    }
    const rowDividers: number[] = [];
    for (let i = 1; i < rows; i++) {
      rowDividers.push(Math.round((i * h) / rows));
    }

    const borderPad = Math.max(2, Math.round(6 * sheetScale));
    const linePad = Math.max(1, Math.round(5 * sheetScale));
    for (let y = 0; y < h; y++) {
      const borderY = y < borderPad || y >= h - borderPad || rowDividers.some((dy) => Math.abs(y - dy) <= linePad);
      for (let x = 0; x < w; x++) {
        const p = (y * w + x) * 4;
        if (borderY || x < borderPad || x >= w - borderPad || dividers.some((dx) => Math.abs(x - dx) <= linePad)) {
          data[p + 3] = 0;
          continue;
        }
        const a = data[p + 3];
        if (a === 0) continue;
        const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
        const minC = Math.min(data[p], data[p + 1], data[p + 2]);
        if (maxC - minC < 10 && a < 80) {
          data[p + 3] = 0;
        }
      }
    }
  }
}

export const yasuoSprites = new YasuoSpriteManager();
