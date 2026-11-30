import React, { useEffect, useState } from 'react';
import type { MangaEffectConfig, WritingMode } from '../types/font';
import {
  clearVerticalPunctMetricsCache,
  getRotatedVerticalSymbolShiftX,
  getVerticalPunctMetrics,
} from '../utils/verticalPunctMetrics';

// Matches manga punctuation, symbols, brackets, and numbers for dual-font pairing
const SYMBOL_TOKEN_REGEX =
  /([0-9]+|[!?！？…—–\-~～♡♥★☆♪♫「」『』【】（）()《》〈〉、。，；：·•.,:;/+×÷=]+)/g;

// Splits vertical text so each symbol category receives proper centering & vertical rhythm
const VERTICAL_SYMBOL_SPLIT_REGEX =
  /([，。、：；！？]|[!?~‼⁈♡♥★☆♪♫]+|[「『【（《〈]|[」』】）》〉]|[…—–～]+)/g;

const CENTERED_PUNCT_SET = new Set(['，', '。', '、', '：', '；', '！', '？']);
const OPEN_BRACKET_SET = new Set(['「', '『', '【', '（', '《', '〈']);
const CLOSE_BRACKET_SET = new Set(['」', '』', '】', '）', '》', '〉']);
const UPRIGHT_SYMBOL_RE = /^[!?~‼⁈♡♥★☆♪♫]+$/;
const CONTINUOUS_DASH_RE = /^[…—–～]+$/;

interface SpecimenTextRendererProps {
  text: string;
  bodyStyle: React.CSSProperties;
  writingMode: WritingMode;
  verticalUpright: boolean;
  hasVerticalAlternates?: boolean;
  symbolPairing?: {
    enabled: boolean;
    cssFamily?: string;
    weight?: number;
    scalePercent: number;
    offsetEm: number;
  };
  mangaEffects?: MangaEffectConfig;
  className?: string;
}

export const SpecimenTextRenderer: React.FC<SpecimenTextRendererProps> = ({
  text,
  bodyStyle,
  writingMode,
  verticalUpright,
  hasVerticalAlternates = false,
  symbolPairing,
  mangaEffects,
  className = '',
}) => {
  const [, setFontsVersion] = useState(0);

  // Re-measure punctuation once webfonts finish loading
  useEffect(() => {
    if (writingMode !== 'vertical' || typeof document === 'undefined') return;
    let cancelled = false;

    const refresh = () => {
      if (cancelled) return;
      clearVerticalPunctMetricsCache();
      setFontsVersion((v) => v + 1);
    };

    void document.fonts?.ready.then(refresh);
    document.fonts?.addEventListener?.('loadingdone', refresh);
    return () => {
      cancelled = true;
      document.fonts?.removeEventListener?.('loadingdone', refresh);
    };
  }, [writingMode, bodyStyle.fontFamily, symbolPairing?.cssFamily]);

  const strokeWidth = mangaEffects?.strokeWidth ?? 0;
  const strokeColor = mangaEffects?.strokeColor ?? 'white';

  const strokeStyle: React.CSSProperties =
    strokeWidth > 0
      ? {
          WebkitTextStroke: `${strokeWidth * 2}px ${
            strokeColor === 'white' ? '#ffffff' : '#09090b'
          }`,
          paintOrder: 'stroke fill',
        }
      : {};

  const combinedStyle: React.CSSProperties = {
    ...bodyStyle,
    ...strokeStyle,
  };

  const writingClass =
    writingMode === 'vertical'
      ? verticalUpright
        ? 'writing-vertical-upright'
        : 'writing-vertical'
      : 'writing-horizontal';

  const bodyFontFamily = String(bodyStyle.fontFamily || 'sans-serif');
  const bodyFontWeight = bodyStyle.fontWeight ?? 400;
  const bodyFontStyle = String(bodyStyle.fontStyle || 'normal');

  const renderVerticalSegment = (
    segment: string,
    keyPrefix: string,
    isPairedSymbolToken: boolean
  ): React.ReactNode => {
    const manualOffsetEm =
      isPairedSymbolToken && symbolPairing ? symbolPairing.offsetEm : 0;

    const symbolBaseStyle: React.CSSProperties | undefined =
      isPairedSymbolToken && symbolPairing?.cssFamily
        ? {
            fontFamily: symbolPairing.cssFamily,
            fontWeight: symbolPairing.weight,
            fontSize: `${symbolPairing.scalePercent}%`,
          }
        : undefined;

    const symFontFamily =
      isPairedSymbolToken && symbolPairing?.cssFamily
        ? symbolPairing.cssFamily
        : bodyFontFamily;
    const symFontWeight =
      isPairedSymbolToken && symbolPairing?.weight !== undefined
        ? symbolPairing.weight
        : bodyFontWeight;

    const subParts = segment.split(VERTICAL_SYMBOL_SPLIT_REGEX);

    return subParts.map((sub, subIdx) => {
      if (!sub) return null;

      if (CENTERED_PUNCT_SET.has(sub)) {
        const metrics = getVerticalPunctMetrics({
          char: sub,
          symbolFontFamily: symFontFamily,
          symbolFontWeight: symFontWeight,
          symbolFontStyle: bodyFontStyle,
          bodyFontFamily,
          bodyFontWeight,
          bodyFontStyle,
        });
        const totalLeftEm = Number(
          (metrics.shiftXEm + manualOffsetEm).toFixed(3)
        );
        return (
          <span
            key={`${keyPrefix}-${subIdx}`}
            style={{
              ...symbolBaseStyle,
              textOrientation: 'upright',
              fontFeatureSettings: '"vert" 0, "vrt2" 0',
              position: totalLeftEm !== 0 ? 'relative' : undefined,
              left: totalLeftEm !== 0 ? `${totalLeftEm}em` : undefined,
              marginTop: `${metrics.marginTopEm}em`,
              marginBottom: `${metrics.marginBottomEm}em`,
            }}
          >
            {sub}
          </span>
        );
      }

      if (UPRIGHT_SYMBOL_RE.test(sub)) {
        return (
          <span
            key={`${keyPrefix}-${subIdx}`}
            style={{
              ...symbolBaseStyle,
              textOrientation: 'upright',
              position: manualOffsetEm !== 0 ? 'relative' : undefined,
              left: manualOffsetEm !== 0 ? `${manualOffsetEm}em` : undefined,
              marginTop: '-0.06em',
              marginBottom: '-0.06em',
            }}
          >
            {sub}
          </span>
        );
      }

      if (OPEN_BRACKET_SET.has(sub)) {
        return (
          <span
            key={`${keyPrefix}-${subIdx}`}
            style={{
              ...symbolBaseStyle,
              position: manualOffsetEm !== 0 ? 'relative' : undefined,
              left: manualOffsetEm !== 0 ? `${manualOffsetEm}em` : undefined,
              marginTop: '-0.04em',
              marginBottom: '-0.18em',
            }}
          >
            {sub}
          </span>
        );
      }

      if (CLOSE_BRACKET_SET.has(sub)) {
        return (
          <span
            key={`${keyPrefix}-${subIdx}`}
            style={{
              ...symbolBaseStyle,
              position: manualOffsetEm !== 0 ? 'relative' : undefined,
              left: manualOffsetEm !== 0 ? `${manualOffsetEm}em` : undefined,
              marginTop: '-0.18em',
              marginBottom: '-0.04em',
            }}
          >
            {sub}
          </span>
        );
      }

      if (CONTINUOUS_DASH_RE.test(sub)) {
        // Fonts with native OpenType `vert` already center vertical ellipsis/dashes;
        // only apply rotation fallback centering when the font lacks `vert`.
        const useNativeVert = hasVerticalAlternates || isPairedSymbolToken;
        const rotatedShiftX = useNativeVert
          ? 0
          : getRotatedVerticalSymbolShiftX({
              char: sub[0],
              symbolFontFamily: symFontFamily,
              symbolFontWeight: symFontWeight,
              symbolFontStyle: bodyFontStyle,
            });
        const totalLeftEm = Number(
          (rotatedShiftX + manualOffsetEm).toFixed(3)
        );
        return (
          <span
            key={`${keyPrefix}-${subIdx}`}
            style={{
              ...symbolBaseStyle,
              textOrientation: 'mixed',
              fontFeatureSettings: useNativeVert
                ? '"vert" 1, "vrt2" 1'
                : '"vert" 0, "vrt2" 0',
              position: totalLeftEm !== 0 ? 'relative' : undefined,
              left: totalLeftEm !== 0 ? `${totalLeftEm}em` : undefined,
              marginTop: '-0.04em',
              marginBottom: '-0.04em',
            }}
          >
            {sub}
          </span>
        );
      }

      if (symbolBaseStyle || manualOffsetEm !== 0) {
        return (
          <span
            key={`${keyPrefix}-${subIdx}`}
            style={{
              ...symbolBaseStyle,
              position: manualOffsetEm !== 0 ? 'relative' : undefined,
              left: manualOffsetEm !== 0 ? `${manualOffsetEm}em` : undefined,
            }}
          >
            {sub}
          </span>
        );
      }

      return (
        <React.Fragment key={`${keyPrefix}-${subIdx}`}>{sub}</React.Fragment>
      );
    });
  };

  if (!symbolPairing?.enabled || !symbolPairing.cssFamily) {
    return (
      <div style={combinedStyle} className={`${writingClass} ${className}`}>
        {writingMode === 'vertical'
          ? renderVerticalSegment(text, 'plain', false)
          : text}
      </div>
    );
  }

  const parts = text.split(SYMBOL_TOKEN_REGEX);

  return (
    <div style={combinedStyle} className={`${writingClass} ${className}`}>
      {parts.map((part, idx) => {
        if (!part) return null;
        // Odd indices from capturing group split match SYMBOL_TOKEN_REGEX
        const isSymbolToken = idx % 2 === 1;

        if (writingMode === 'vertical') {
          return (
            <React.Fragment key={idx}>
              {renderVerticalSegment(part, `tok-${idx}`, isSymbolToken)}
            </React.Fragment>
          );
        }

        if (!isSymbolToken) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }

        return (
          <span
            key={idx}
            style={{
              fontFamily: symbolPairing.cssFamily,
              fontWeight: symbolPairing.weight,
              fontSize: `${symbolPairing.scalePercent}%`,
              position: symbolPairing.offsetEm !== 0 ? 'relative' : undefined,
              top:
                symbolPairing.offsetEm !== 0
                  ? `${symbolPairing.offsetEm}em`
                  : undefined,
            }}
          >
            {part}
          </span>
        );
      })}
    </div>
  );
};

interface BubbleWrapperProps {
  bubbleStyle: MangaEffectConfig['bubbleStyle'];
  writingMode: WritingMode;
  children: React.ReactNode;
}

export const BubbleWrapper: React.FC<BubbleWrapperProps> = ({
  bubbleStyle,
  writingMode,
  children,
}) => {
  if (bubbleStyle === 'none') {
    return <>{children}</>;
  }

  if (bubbleStyle === 'monologue') {
    return (
      <div
        className={`relative rounded-xl bg-zinc-950 text-zinc-50 border border-zinc-700/80 shadow-inner flex items-center justify-center p-4 overflow-auto studio-scroll ${
          writingMode === 'vertical'
            ? 'h-full w-full'
            : 'w-full min-h-full'
        }`}
      >
        {children}
      </div>
    );
  }

  if (bubbleStyle === 'shout') {
    return (
      <div
        className={`relative bg-white dark:bg-zinc-900 border-[2.5px] border-zinc-900 dark:border-zinc-100 flex items-center justify-center p-4 shadow-[3px_3px_0_0_rgba(24,24,27,0.9)] dark:shadow-[3px_3px_0_0_rgba(244,244,245,0.85)] overflow-auto studio-scroll ${
          writingMode === 'vertical'
            ? 'h-full w-full rounded-[28px_8px_28px_8px]'
            : 'w-full min-h-full rounded-[24px_6px_24px_6px]'
        }`}
      >
        {children}
      </div>
    );
  }

  // 'oval' classic speech bubble
  return (
    <div
      className={`relative bg-white dark:bg-zinc-950 border-[2px] border-zinc-900 dark:border-zinc-200 flex items-center justify-center px-5 py-4 overflow-auto studio-scroll ${
        writingMode === 'vertical'
          ? 'h-full w-full rounded-[999px/36%]'
          : 'w-full min-h-full rounded-[42%]'
      }`}
    >
      {children}
    </div>
  );
};
