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
  advanceWidth: number;
  fontAscent: number | null;
  fontDescent: number | null;
}

const CANVAS_SIZE = 160;
const SAMPLE_FONT_SIZE = 64;
const DRAW_X = CANVAS_SIZE / 2;
const BASELINE_Y = 104;

const metricsCache = new Map<string, VerticalPunctMetrics>();
const rotatedMetricsCache = new Map<string, number>();
const refBoxCache = new Map<string, GlyphBox>();
const dashTrackingCache = new Map<string, number>();
const ellipsisTrackingCache = new Map<string, number>();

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
  ctx.textBaseline = 'alphabetic';

  const tm = ctx.measureText(char);
  const fontAscent =
    typeof tm.fontBoundingBoxAscent === 'number' &&
    Number.isFinite(tm.fontBoundingBoxAscent)
      ? tm.fontBoundingBoxAscent
      : null;
  const fontDescent =
    typeof tm.fontBoundingBoxDescent === 'number' &&
    Number.isFinite(tm.fontBoundingBoxDescent)
      ? tm.fontBoundingBoxDescent
      : null;

  ctx.fillText(char, DRAW_X, BASELINE_Y);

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
    advanceWidth: tm.width || 0,
    fontAscent,
    fontDescent,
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
      centerX: DRAW_X,
      centerY: BASELINE_Y - SAMPLE_FONT_SIZE * 0.38,
      width: SAMPLE_FONT_SIZE * 0.85,
      height: SAMPLE_FONT_SIZE * 0.85,
      advanceWidth: SAMPLE_FONT_SIZE,
      fontAscent: SAMPLE_FONT_SIZE * 0.88,
      fontDescent: SAMPLE_FONT_SIZE * 0.12,
    };

  refBoxCache.set(key, box);
  return box;
}

export function clearVerticalPunctMetricsCache(): void {
  metricsCache.clear();
  rotatedMetricsCache.clear();
  refBoxCache.clear();
  dashTrackingCache.clear();
  ellipsisTrackingCache.clear();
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
  const isSmallDot =
    char === '，' || char === '。' || char === '、' || char === '．';
  const isMiddleDot = char === '・' || char === '·';
  let marginTopEm = -0.06;
  let marginBottomEm = -0.06;

  if (isSmallDot) {
    const isBottomHeavy =
      glyphBox.centerY > refBox.centerY + SAMPLE_FONT_SIZE * 0.12;
    const isTopHeavy =
      glyphBox.centerY < refBox.centerY - SAMPLE_FONT_SIZE * 0.12;
    if (isBottomHeavy) {
      // Bottom-left punctuation: trim extra empty space above
      marginTopEm = -0.24;
      marginBottomEm = -0.02;
    } else if (isTopHeavy) {
      // Top-right Japanese punctuation: trim extra empty space below
      marginTopEm = -0.02;
      marginBottomEm = -0.24;
    } else {
      // Vertically centered punctuation: equal breathing room above & below
      marginTopEm = -0.14;
      marginBottomEm = -0.14;
    }
  } else if (isMiddleDot) {
    marginTopEm = -0.08;
    marginBottomEm = -0.08;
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
 * compute horizontal shift relative to the font's CSS central baseline `(fontAscent - fontDescent) / 2`
 * so baseline-aligned glyphs (`…`, `—`, `‥`, `〜`) center accurately across CJK & Latin fonts.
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

  const cssCentralY =
    glyphBox.fontAscent !== null && glyphBox.fontDescent !== null
      ? BASELINE_Y - (glyphBox.fontAscent - glyphBox.fontDescent) / 2
      : BASELINE_Y - SAMPLE_FONT_SIZE * 0.38;

  const shiftXEm = Number(
    clamp(
      (glyphBox.centerY - cssCentralY) / SAMPLE_FONT_SIZE,
      -0.48,
      0.48
    ).toFixed(3)
  );
  rotatedMetricsCache.set(cacheKey, shiftXEm);
  return shiftXEm;
}

/**
 * Measure ink span vs advance width of horizontal dashes (`—`, `―`, `─`, `–`)
 * so consecutive vertical dashes (`——`, `――`) join seamlessly without gaps.
 */
export function getVerticalDashTrackingEm(params: {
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

  const cacheKey = `dash|${char}|${symbolFontFamily}|${symbolFontWeight}|${symbolFontStyle}`;
  const cached = dashTrackingCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const glyphBox = measureGlyphInkBox(
    char,
    symbolFontFamily,
    symbolFontWeight,
    symbolFontStyle
  );

  if (!glyphBox || glyphBox.advanceWidth <= 0) {
    dashTrackingCache.set(cacheKey, 0);
    return 0;
  }

  const gapPx = glyphBox.advanceWidth - glyphBox.width;
  if (gapPx <= SAMPLE_FONT_SIZE * 0.03) {
    dashTrackingCache.set(cacheKey, 0);
    return 0;
  }

  const trackingEm = Number(
    clamp(-(gapPx / SAMPLE_FONT_SIZE + 0.03), -0.36, 0).toFixed(3)
  );
  dashTrackingCache.set(cacheKey, trackingEm);
  return trackingEm;
}

/**
 * Balance dot spacing across consecutive ellipsis glyphs (`……`, `‥‥`) when
 * rotated without native `vert` alternates, preventing narrow/Latin ellipsis cramping.
 */
export function getVerticalEllipsisTrackingEm(params: {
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

  const cacheKey = `ell|${char}|${symbolFontFamily}|${symbolFontWeight}|${symbolFontStyle}`;
  const cached = ellipsisTrackingCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const glyphBox = measureGlyphInkBox(
    char,
    symbolFontFamily,
    symbolFontWeight,
    symbolFontStyle
  );

  if (!glyphBox || glyphBox.advanceWidth <= 0) {
    ellipsisTrackingCache.set(cacheKey, 0);
    return 0;
  }

  const dotCount = char === '‥' ? 2 : 3;
  const dotSize = clamp(
    glyphBox.height,
    SAMPLE_FONT_SIZE * 0.08,
    SAMPLE_FONT_SIZE * 0.22
  );
  const intraGap = Math.max(
    0,
    (glyphBox.width - dotCount * dotSize) / Math.max(1, dotCount - 1)
  );
  const outerGap = Math.max(0, glyphBox.advanceWidth - glyphBox.width);

  let trackingEm = 0;
  if (glyphBox.advanceWidth < SAMPLE_FONT_SIZE * 0.62) {
    const targetGap = Math.max(intraGap, SAMPLE_FONT_SIZE * 0.12);
    trackingEm = clamp((targetGap - outerGap) / SAMPLE_FONT_SIZE, 0, 0.12);
  } else if (intraGap - outerGap > SAMPLE_FONT_SIZE * 0.03) {
    trackingEm = clamp((intraGap - outerGap) / SAMPLE_FONT_SIZE, 0, 0.12);
  }

  const rounded = Number(trackingEm.toFixed(3));
  ellipsisTrackingCache.set(cacheKey, rounded);
  return rounded;
}
