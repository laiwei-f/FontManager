import React, { useState } from 'react';
import { Check, Copy, GitCompare, X } from 'lucide-react';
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
  cardWidth: number;
  previewHeight: number;
  writingMode: WritingMode;
  verticalUpright: boolean;
  symbolPairing?: {
    enabled: boolean;
    cssFamily?: string;
    weight?: number;
    hasVerticalAlternates?: boolean;
    hasVertEllipsis?: boolean;
    hasVertTwoDot?: boolean;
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
  cardWidth,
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
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const bubbleStyle = mangaEffects?.bubbleStyle ?? 'none';
  const isBubbleActive = bubbleStyle !== 'none';

  const handleCopyName = async (family: FontFamilyItem) => {
    try {
      await navigator.clipboard.writeText(family.displayName);
      setCopiedId(family.id);
      window.setTimeout(
        () => setCopiedId((prev) => (prev === family.id ? null : prev)),
        1500
      );
    } catch {
      // ignore
    }
  };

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

      <div className="flex flex-wrap justify-center items-start gap-4 pb-4">
        {families.map((family) => {
          const activeVariant =
            family.variants.find((v) => v.id === variantMap[family.id]) ||
            family.variants.find((v) => v.weight === 400 && !v.isItalic) ||
            family.variants[0];

          return (
            <article
              key={family.id}
              style={{ width: `min(100%, ${cardWidth}px)` }}
              className="group flex flex-col justify-between px-4 py-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors shrink-0"
            >
              {/* Card Header matching main grid FontCard */}
              <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-zinc-100 dark:border-zinc-800/80">
                <div className="min-w-0">
                  <h4 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {family.displayName}
                  </h4>
                  <p className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate mt-0.5">
                    {family.englishName && family.englishName !== family.displayName
                      ? `${family.englishName} · ${CATEGORY_LABELS[family.category]}`
                      : `${CATEGORY_LABELS[family.category]} · ${
                          activeVariant.format === 'WEB' ? '示例' : activeVariant.format
                        }`}
                  </p>
                </div>

                <div className="flex items-center gap-0.5 shrink-0 -mr-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyName(family)}
                    title="复制字体名称"
                    aria-label="复制字体名称"
                    className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {copiedId === family.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromCompare(family.id)}
                    aria-label="移出对比"
                    title="移出对比"
                    className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Specimen Body matching main grid card proportions */}
              <div className="py-3.5 flex-1 flex flex-col">
                {writingMode === 'vertical' ? (
                  <div
                    style={{ height: `${previewHeight}px` }}
                    className="relative w-full overflow-x-auto overflow-y-hidden studio-scroll flex justify-end"
                  >
                    <BubbleWrapper
                      bubbleStyle={bubbleStyle}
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
                        hasVerticalAlternates={activeVariant.metadata.hasVerticalAlternates}
                        hasVertEllipsis={activeVariant.metadata.hasVertEllipsis}
                        hasVertTwoDot={activeVariant.metadata.hasVertTwoDot}
                        symbolPairing={symbolPairing}
                        mangaEffects={mangaEffects}
                        className={`whitespace-pre-wrap ${
                          isBubbleActive ? 'max-h-full text-center' : 'h-full'
                        } ${
                          bubbleStyle === 'monologue'
                            ? 'text-zinc-50'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      />
                    </BubbleWrapper>
                  </div>
                ) : (
                  <div
                    style={{ height: `${previewHeight}px` }}
                    className="w-full overflow-y-auto studio-scroll flex items-start"
                  >
                    <BubbleWrapper
                      bubbleStyle={bubbleStyle}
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
                          bubbleStyle === 'monologue'
                            ? 'text-zinc-50'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      />
                    </BubbleWrapper>
                  </div>
                )}
              </div>

              {/* Card Footer matching main grid FontCard */}
              <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs">
                {family.variants.length > 1 ? (
                  <select
                    aria-label="选择字重"
                    value={activeVariant.id}
                    onChange={(e) =>
                      setVariantMap((prev) => ({
                        ...prev,
                        [family.id]: e.target.value,
                      }))
                    }
                    className="text-xs text-zinc-500 dark:text-zinc-400 bg-transparent hover:text-zinc-900 dark:hover:text-zinc-100 focus:outline-none cursor-pointer truncate max-w-full"
                  >
                    {family.variants.map((v) => (
                      <option
                        key={v.id}
                        value={v.id}
                        className="bg-white dark:bg-zinc-900"
                      >
                        {family.variants.length} 个样式 · {v.subfamilyName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-zinc-400 dark:text-zinc-500 tabular-nums truncate">
                    1 个样式 · {activeVariant.subfamilyName}
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
