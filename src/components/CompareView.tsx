import React, { useState } from 'react';
import { GitCompare, X } from 'lucide-react';
import type {
  FontFamilyItem,
  MangaEffectConfig,
  WritingMode,
} from '../types/font';
import { CATEGORY_LABELS } from '../utils/fontLoader';
import { BubbleWrapper, SpecimenTextRenderer } from './SpecimenTextRenderer';

interface CompareViewProps {
  families: FontFamilyItem[];
  previewText: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  previewHeight: number;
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
  onRemoveFromCompare: (familyId: string) => void;
  onClearCompare: () => void;
  onBackToAll: () => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  families,
  previewText,
  fontSize,
  lineHeight,
  letterSpacing,
  previewHeight,
  writingMode,
  verticalUpright,
  symbolPairing,
  mangaEffects,
  onRemoveFromCompare,
  onClearCompare,
  onBackToAll,
}) => {
  const [variantMap, setVariantMap] = useState<Record<string, string>>({});

  if (families.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-24 px-6 text-center">
        <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 mb-4">
          <GitCompare className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          暂未加入对比字体
        </h3>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 max-w-sm">
          在字体卡片底部点击「+ 对比」，即可在此处以相同字号、行高与横竖排方向并排比较细节差异。
        </p>
        <button
          type="button"
          onClick={onBackToAll}
          className="mt-5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 hover:opacity-90 transition-opacity cursor-pointer"
        >
          返回全部字体
        </button>
      </div>
    );
  }

  const effectiveText =
    previewText.trim() ||
    '傍晚的臺北，騎樓下掛著燈籠，轉角的麵攤飄來陣陣香氣。';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs text-zinc-500 dark:text-zinc-400">
          正在同步对比{' '}
          <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
            {families.length}
          </span>{' '}
          款字体（{writingMode === 'vertical' ? '竖排模式' : '横排模式'}）
        </div>
        <button
          type="button"
          onClick={onClearCompare}
          className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 underline underline-offset-2 cursor-pointer"
        >
          清空对比列表
        </button>
      </div>

      <div
        className={`grid gap-4 ${
          families.length === 1
            ? 'grid-cols-1'
            : families.length === 2
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
        }`}
      >
        {families.map((family) => {
          const activeVariant =
            family.variants.find((v) => v.id === variantMap[family.id]) ||
            family.variants.find((v) => v.weight === 400 && !v.isItalic) ||
            family.variants[0];

          return (
            <div
              key={family.id}
              className="flex flex-col rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5"
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {family.displayName}
                  </h4>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                    {CATEGORY_LABELS[family.category]} · {activeVariant.format}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {family.variants.length > 1 && (
                    <select
                      aria-label="选择字重"
                      value={activeVariant.id}
                      onChange={(e) =>
                        setVariantMap((prev) => ({
                          ...prev,
                          [family.id]: e.target.value,
                        }))
                      }
                      className="text-xs bg-transparent border border-zinc-200 dark:border-zinc-700 rounded px-2 py-1 text-zinc-600 dark:text-zinc-300"
                    >
                      {family.variants.map((v) => (
                        <option
                          key={v.id}
                          value={v.id}
                          className="bg-white dark:bg-zinc-900"
                        >
                          {v.subfamilyName}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveFromCompare(family.id)}
                    aria-label="移出对比"
                    className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-4 flex-1">
                {writingMode === 'vertical' ? (
                  <div
                    style={{ height: `${previewHeight}px` }}
                    className="overflow-x-auto studio-scroll flex justify-end"
                  >
                    <BubbleWrapper
                      bubbleStyle={mangaEffects?.bubbleStyle ?? 'none'}
                      writingMode={writingMode}
                    >
                      <SpecimenTextRenderer
                        text={effectiveText}
                        bodyStyle={{
                          fontFamily: activeVariant.cssFamily,
                          fontWeight:
                            family.source === 'builtin'
                              ? activeVariant.weight
                              : undefined,
                          fontStyle:
                            family.source === 'builtin' &&
                            activeVariant.isItalic
                              ? 'italic'
                              : undefined,
                          fontSize: `${fontSize}px`,
                          lineHeight,
                          letterSpacing: `${letterSpacing}em`,
                        }}
                        writingMode={writingMode}
                        verticalUpright={verticalUpright}
                        symbolPairing={symbolPairing}
                        mangaEffects={mangaEffects}
                        className={`h-full whitespace-pre-wrap ${
                          mangaEffects?.bubbleStyle === 'monologue'
                            ? 'text-zinc-50'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      />
                    </BubbleWrapper>
                  </div>
                ) : (
                  <div
                    style={{ minHeight: `${Math.min(previewHeight, 260)}px` }}
                    className="overflow-y-auto studio-scroll"
                  >
                    <BubbleWrapper
                      bubbleStyle={mangaEffects?.bubbleStyle ?? 'none'}
                      writingMode={writingMode}
                    >
                      <SpecimenTextRenderer
                        text={effectiveText}
                        bodyStyle={{
                          fontFamily: activeVariant.cssFamily,
                          fontWeight:
                            family.source === 'builtin'
                              ? activeVariant.weight
                              : undefined,
                          fontStyle:
                            family.source === 'builtin' &&
                            activeVariant.isItalic
                              ? 'italic'
                              : undefined,
                          fontSize: `${fontSize}px`,
                          lineHeight,
                          letterSpacing: `${letterSpacing}em`,
                        }}
                        writingMode={writingMode}
                        verticalUpright={verticalUpright}
                        symbolPairing={symbolPairing}
                        mangaEffects={mangaEffects}
                        className={`w-full break-words whitespace-pre-wrap ${
                          mangaEffects?.bubbleStyle === 'monologue'
                            ? 'text-zinc-50'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      />
                    </BubbleWrapper>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
