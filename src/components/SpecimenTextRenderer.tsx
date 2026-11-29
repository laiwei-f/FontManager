import React from 'react';
import type { MangaEffectConfig, WritingMode } from '../types/font';

// Matches manga punctuation, symbols, brackets, and numbers for dual-font pairing
const SYMBOL_TOKEN_REGEX =
  /([0-9]+|[!?！？…—–\-~～♡♥★☆♪♫「」『』【】（）()《》〈〉、。，；：·•.,:;/+×÷=]+)/g;

interface SpecimenTextRendererProps {
  text: string;
  bodyStyle: React.CSSProperties;
  writingMode: WritingMode;
  verticalUpright: boolean;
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
  symbolPairing,
  mangaEffects,
  className = '',
}) => {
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

  if (!symbolPairing?.enabled || !symbolPairing.cssFamily) {
    return (
      <div style={combinedStyle} className={`${writingClass} ${className}`}>
        {text}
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
              display: 'inline-block',
              transform:
                symbolPairing.offsetEm !== 0
                  ? writingMode === 'vertical'
                    ? `translateX(${symbolPairing.offsetEm}em)`
                    : `translateY(${symbolPairing.offsetEm}em)`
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
        className={`relative rounded-xl bg-zinc-950 text-zinc-50 border border-zinc-700/80 shadow-inner flex items-center justify-center p-4 ${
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
        className={`relative bg-white dark:bg-zinc-900 border-[2.5px] border-zinc-900 dark:border-zinc-100 flex items-center justify-center p-4 shadow-[3px_3px_0_0_rgba(24,24,27,0.9)] dark:shadow-[3px_3px_0_0_rgba(244,244,245,0.85)] ${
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
      className={`relative bg-white dark:bg-zinc-950 border-[2px] border-zinc-900 dark:border-zinc-200 flex items-center justify-center px-5 py-4 ${
        writingMode === 'vertical'
          ? 'h-full w-full rounded-[999px/36%]'
          : 'w-full min-h-full rounded-[42%]'
      }`}
    >
      {children}
    </div>
  );
};
