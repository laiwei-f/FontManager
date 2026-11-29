export interface VerticalPunctMetrics {
  shiftXEm: number;
  marginTopEm: number;
  marginBottomEm: number;
}

interface GlyphBox {
  centerX: number;
  minY: number;
  maxY: number;
}

const CANVAS_SIZE = 128;
const SAMPLE_FONT_SIZE = 64;
const CENTER_COORD = CANVAS_SIZE / 2;

const metricsCache = new Map<string, VerticalPunctMetrics>();
const refBoxCache = new Map<string, GlyphBox>();

let sharedCanvas: HTMLCanvasElement | null = null;

function getContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!sharedCanvas) {
    sharedCanvas = document.createElement('canvas');
    sharedCanvas.width = CANVAS_SIZE;
    sharedCanvas.height = CANVAS_SIZE;
  }
  return sharedCanvas.getContext('2d', { willReadFrequently: true });
}

function measureGlyphInkBox(
  char: string,
  fontFamily: string,
  fontWeight: string | number = 400,
  fontStyle = 'normal'
): GlyphBox | null {
  const ctx = getContext();
  if (!ctx) return null;

  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.fillStyle = '#000000';
  ctx.font = `${fontStyle} ${fontWeight} ${SAMPLE_FONT_SIZE}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, CENTER_COORD, CENTER_COORD);

  const img = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;
  let minX = CANVAS_SIZE;
  let maxX = -1;
  let minY = CANVAS_SIZE;
  let maxY = -1;

  for (let y = 0; y < CANVAS_SIZE; y++) {
    const rowOffset = y * CANVAS_SIZE * 4;
    for (let x = 0; x < CANVAS_SIZE; x++) {
      if (img[rowOffset + x * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  return {
    centerX: (minX + maxX) / 2,
    minY,
    maxY,
  };
}

function getReferenceIdeographBox(
  fontFamily: string,
  fontWeight: string | number = 400,
  fontStyle = 'normal'
): GlyphBox {
  const key = `${fontFamily}::${fontWeight}::${fontStyle}`;
  const cached = refBoxCache.get(key);
  if (cached) return cached;

  const box = measureGlyphInkBox('中', fontFamily, fontWeight, fontStyle) ||
    measureGlyphInkBox('永', fontFamily, fontWeight, fontStyle) || {
      centerX: CENTER_COORD,
      minY: CENTER_COORD - SAMPLE_FONT_SIZE * 0.45,
      maxY: CENTER_COORD + SAMPLE_FONT_SIZE * 0.45,
    };

  refBoxCache.set(key, box);
  return box;
}

export function clearVerticalPunctMetricsCache(): void {
  metricsCache.clear();
  refBoxCache.clear();
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getVerticalPunctMetrics(params: {
  char: string;
  symbolFontFamily: string;
  symbolFontWeight?: string | number;
  symbolFontStyle?: string;
  bodyFontFamily: string;
  bodyFontWeight?: string | number;
  bodyFontStyle?: string;
}): VerticalPunctMetrics {
  const {
    char,
    symbolFontFamily,
    symbolFontWeight = 400,
    symbolFontStyle = 'normal',
    bodyFontFamily,
    bodyFontWeight = 400,
    bodyFontStyle = 'normal',
  } = params;

  const cacheKey = `${char}|${symbolFontFamily}|${symbolFontWeight}|${symbolFontStyle}|${bodyFontFamily}|${bodyFontWeight}|${bodyFontStyle}`;
  const cached = metricsCache.get(cacheKey);
  if (cached) return cached;

  const refBox = getReferenceIdeographBox(
    bodyFontFamily,
    bodyFontWeight,
    bodyFontStyle
  );
  const glyphBox = measureGlyphInkBox(
    char,
    symbolFontFamily,
    symbolFontWeight,
    symbolFontStyle
  );

  if (!glyphBox) {
    const fallback: VerticalPunctMetrics = {
      shiftXEm: 0,
      marginTopEm: -0.1,
      marginBottomEm: -0.1,
    };
    metricsCache.set(cacheKey, fallback);
    return fallback;
  }

  const shiftXEm = clamp(
    (refBox.centerX - glyphBox.centerX) / SAMPLE_FONT_SIZE,
    -0.46,
    0.46
  );

  const cellTop = refBox.minY;
  const cellBottom = refBox.maxY;
  const emptyTopEm = Math.max(0, (glyphBox.minY - cellTop) / SAMPLE_FONT_SIZE);
  const emptyBottomEm = Math.max(
    0,
    (cellBottom - glyphBox.maxY) / SAMPLE_FONT_SIZE
  );

  // Target breathing room around vertical punctuation: tight & balanced
  const isSmallDot = char === '，' || char === '。' || char === '、';
  const targetPadEm = isSmallDot ? 0.12 : 0.08;

  const marginTopEm = clamp(-(emptyTopEm - targetPadEm), -0.58, 0.04);
  const marginBottomEm = clamp(-(emptyBottomEm - targetPadEm), -0.58, 0.04);

  const result: VerticalPunctMetrics = {
    shiftXEm: Number(shiftXEm.toFixed(3)),
    marginTopEm: Number(marginTopEm.toFixed(3)),
    marginBottomEm: Number(marginBottomEm.toFixed(3)),
  };

  metricsCache.set(cacheKey, result);
  return result;
}
