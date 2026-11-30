export interface VerticalPunctMetrics {
  shiftXEm: number;
  marginTopEm: number;
  marginBottomEm: number;
}

interface GlyphBox {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

const CANVAS_SIZE = 128;
const SAMPLE_FONT_SIZE = 64;
const CENTER_COORD = CANVAS_SIZE / 2;

const metricsCache = new Map<string, VerticalPunctMetrics>();
const rotatedMetricsCache = new Map<string, number>();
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
    centerY: (minY + maxY) / 2,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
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
      centerY: CENTER_COORD,
      width: SAMPLE_FONT_SIZE * 0.85,
      height: SAMPLE_FONT_SIZE * 0.85,
    };

  refBoxCache.set(key, box);
  return box;
}

export function clearVerticalPunctMetricsCache(): void {
  metricsCache.clear();
  rotatedMetricsCache.clear();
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
      marginTopEm: -0.06,
      marginBottomEm: -0.06,
    };
    metricsCache.set(cacheKey, fallback);
    return fallback;
  }

  // Horizontal centering across the vertical column (pure X-axis, immune to vertical baseline differences)
  const shiftXEm = clamp(
    (refBox.centerX - glyphBox.centerX) / SAMPLE_FONT_SIZE,
    -0.42,
    0.42
  );

  // Determine vertical spacing trim gently without `top` shifting (prevents overlapping previous glyph)
  const isSmallDot = char === '，' || char === '。' || char === '、';
  let marginTopEm = -0.06;
  let marginBottomEm = -0.06;

  if (isSmallDot) {
    const isBottomHeavy = glyphBox.centerY > refBox.centerY + SAMPLE_FONT_SIZE * 0.12;
    if (isBottomHeavy) {
      // Simplified Chinese bottom-left punctuation: lots of empty space above, small space below
      marginTopEm = -0.26;
      marginBottomEm = -0.02;
    } else {
      // Already centered punctuation (e.g. Traditional Chinese): equal breathing room above & below
      marginTopEm = -0.14;
      marginBottomEm = -0.14;
    }
  }

  const result: VerticalPunctMetrics = {
    shiftXEm: Number(shiftXEm.toFixed(3)),
    marginTopEm,
    marginBottomEm,
  };

  metricsCache.set(cacheKey, result);
  return result;
}

/**
 * For 90deg clockwise rotated symbols in vertical-rl without native OpenType `vert` alternates,
 * measure offset relative to the glyph's own em-cell center (`CENTER_COORD`) to avoid Latin/CJK baseline skew.
 */
export function getRotatedVerticalSymbolShiftX(params: {
  char: string;
  symbolFontFamily: string;
  symbolFontWeight?: string | number;
  symbolFontStyle?: string;
}): number {
  const {
    char,
    symbolFontFamily,
    symbolFontWeight = 400,
    symbolFontStyle = 'normal',
  } = params;

  const cacheKey = `rot|${char}|${symbolFontFamily}|${symbolFontWeight}|${symbolFontStyle}`;
  const cached = rotatedMetricsCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const glyphBox = measureGlyphInkBox(
    char,
    symbolFontFamily,
    symbolFontWeight,
    symbolFontStyle
  );

  if (!glyphBox) {
    rotatedMetricsCache.set(cacheKey, 0);
    return 0;
  }

  const shiftXEm = Number(
    clamp(
      (glyphBox.centerY - CENTER_COORD) / SAMPLE_FONT_SIZE,
      -0.28,
      0.28
    ).toFixed(3)
  );
  rotatedMetricsCache.set(cacheKey, shiftXEm);
  return shiftXEm;
}
