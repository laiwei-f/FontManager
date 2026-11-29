import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, GitCompare, Star, Trash2 } from 'lucide-react';
import type {
  FontFamilyItem,
  FontStyleVariant,
  ViewMode,
  WritingMode,
} from '../types/font';
import {
  CATEGORY_LABELS,
  getMissingCharsForVariant,
} from '../utils/fontLoader';

interface FontCardProps {
  family: FontFamilyItem;
  previewText: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  previewHeight: number;
  writingMode: WritingMode;
  verticalUpright: boolean;
  viewMode: ViewMode;
  isSelected: boolean;
  isFavorite: boolean;
  isCompared: boolean;
  showMissingCheck: boolean;
  onSelect: (family: FontFamilyItem, variant: FontStyleVariant) => void;
  onToggleFavorite: (familyId: string) => void;
  onToggleCompare: (familyId: string) => void;
  onRemoveLocal?: (familyId: string) => void;
}

export const FontCard: React.FC<FontCardProps> = ({
  family,
  previewText,
  fontSize,
  lineHeight,
  letterSpacing,
  previewHeight,
  writingMode,
  verticalUpright,
  viewMode,
  isSelected,
  isFavorite,
  isCompared,
  showMissingCheck,
  onSelect,
  onToggleFavorite,
  onToggleCompare,
  onRemoveLocal,
}) => {
  const specimenBoxRef = useRef<HTMLDivElement | null>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    () =>
      (
        family.variants.find((v) => v.weight === 400 && !v.isItalic) ||
        family.variants[0]
      ).id
  );

  const activeVariant = useMemo(
    () =>
      family.variants.find((v) => v.id === selectedVariantId) ||
      family.variants[0],
    [family.variants, selectedVariantId]
  );

  const missingChars = useMemo(() => {
    if (!showMissingCheck || !activeVariant.opentypeFont) return [];
    return getMissingCharsForVariant(activeVariant, previewText);
  }, [activeVariant, previewText, showMissingCheck]);

  const effectiveText =
    previewText.trim() ||
    '傍晚的臺北，騎樓下掛著燈籠，轉角的麵攤飄來陣陣香氣。';

  const metadataParts = [
    CATEGORY_LABELS[family.category],
    activeVariant.format === 'WEB' ? '示例' : activeVariant.format,
    activeVariant.metadata.numGlyphs
      ? `${activeVariant.metadata.numGlyphs.toLocaleString()} 字形`
      : null,
  ].filter(Boolean);

  const specimenStyle: React.CSSProperties = {
    fontFamily: activeVariant.cssFamily,
    fontWeight: family.source === 'builtin' ? activeVariant.weight : undefined,
    fontStyle:
      family.source === 'builtin' && activeVariant.isItalic
        ? 'italic'
        : undefined,
    fontSize: `${fontSize}px`,
    lineHeight,
    letterSpacing: `${letterSpacing}em`,
  };

  useEffect(() => {
    const el = specimenBoxRef.current;
    if (!el) return;

    const checkOverflow = () => {
      if (writingMode === 'vertical') {
        setIsOverflowing(el.scrollWidth > el.clientWidth + 4);
      } else {
        setIsOverflowing(el.scrollHeight > el.clientHeight + 4);
      }
    };

    checkOverflow();
    const ro = new ResizeObserver(checkOverflow);
    ro.observe(el);
    return () => ro.disconnect();
  }, [
    writingMode,
    previewHeight,
    fontSize,
    lineHeight,
    letterSpacing,
    effectiveText,
    activeVariant.id,
    viewMode,
  ]);

  if (viewMode === 'list') {
    return (
      <article
        onClick={() => onSelect(family, activeVariant)}
        className={`group relative flex flex-col gap-3 p-5 rounded-xl bg-white dark:bg-zinc-900 border transition-colors cursor-pointer ${
          isSelected
            ? 'border-zinc-900 dark:border-zinc-100'
            : 'border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
        }`}
      >
        {/* Top Row: Name + Unboxed Metadata + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex items-baseline gap-2.5">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {family.displayName}
            </h3>
            {family.englishName && family.englishName !== family.displayName && (
              <span className="text-xs text-zinc-400 dark:text-zinc-500 truncate max-w-[200px]">
                {family.englishName}
              </span>
            )}
            <span className="hidden sm:inline text-xs text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
              {metadataParts.join(' · ')}
            </span>
          </div>

          <div
            className="flex items-center gap-3 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {family.variants.length > 1 && (
              <select
                aria-label="选择字重样式"
                value={activeVariant.id}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className="text-xs bg-transparent text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 rounded-md px-2 py-1 focus:outline-none"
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

            {showMissingCheck && missingChars.length > 0 && (
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                缺 {missingChars.length} 字
              </span>
            )}

            <button
              type="button"
              onClick={() => onToggleCompare(family.id)}
              className={`flex items-center gap-1 text-xs transition-colors whitespace-nowrap cursor-pointer ${
                isCompared
                  ? 'text-rose-600 dark:text-rose-400 font-medium'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {isCompared ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <GitCompare className="w-3.5 h-3.5" />
              )}
              <span>对比</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(family.id)}
              aria-label={isFavorite ? '取消收藏' : '收藏字体'}
              className={`p-1 rounded transition-colors cursor-pointer ${
                isFavorite
                  ? 'text-amber-500'
                  : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>

            {family.source === 'local' && onRemoveLocal && (
              <button
                type="button"
                onClick={() => onRemoveLocal(family.id)}
                aria-label="移除该本地字体"
                className="p-1 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Specimen Body */}
        {writingMode === 'vertical' ? (
          <div
            ref={specimenBoxRef}
            style={{
              height: `${Math.min(previewHeight, 360)}px`,
              maskImage: isOverflowing
                ? 'linear-gradient(to right, transparent 0%, #000 14%, #000 100%)'
                : undefined,
              WebkitMaskImage: isOverflowing
                ? 'linear-gradient(to right, transparent 0%, #000 14%, #000 100%)'
                : undefined,
            }}
            className="w-full overflow-x-auto overflow-y-hidden studio-scroll flex justify-end pt-1"
          >
            <div
              style={specimenStyle}
              className={`h-full text-zinc-900 dark:text-zinc-100 select-text ${
                verticalUpright ? 'writing-vertical-upright' : 'writing-vertical'
              }`}
            >
              {effectiveText}
            </div>
          </div>
        ) : (
          <div
            ref={specimenBoxRef}
            style={{
              maxHeight: `${previewHeight}px`,
            }}
            className="w-full overflow-y-auto studio-scroll py-1"
          >
            <div
              style={specimenStyle}
              className="w-full text-zinc-900 dark:text-zinc-100 break-words whitespace-pre-wrap"
            >
              {effectiveText}
            </div>
          </div>
        )}
      </article>
    );
  }

  // Grid Card View (Tall portrait proportions with customizable width & height)
  return (
    <article
      onClick={() => onSelect(family, activeVariant)}
      className={`group flex flex-col justify-between px-4 py-3.5 rounded-xl bg-white dark:bg-zinc-900 border transition-colors cursor-pointer ${
        isSelected
          ? 'border-zinc-900 dark:border-zinc-100'
          : 'border-zinc-200/90 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-zinc-100 dark:border-zinc-800/80">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {family.displayName}
          </h3>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate mt-0.5">
            {family.englishName && family.englishName !== family.displayName
              ? `${family.englishName} · ${metadataParts.join(' · ')}`
              : metadataParts.join(' · ')}
          </p>
        </div>

        {family.source === 'local' && onRemoveLocal && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveLocal(family.id);
            }}
            aria-label="移除该本地字体"
            className="p-1 -mr-1 rounded text-zinc-300 hover:text-red-600 dark:text-zinc-600 dark:hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Live Font Specimen Area */}
      <div className="py-3.5 flex-1 flex flex-col">
        {writingMode === 'vertical' ? (
          <div
            ref={specimenBoxRef}
            style={{
              height: `${previewHeight}px`,
              maskImage: isOverflowing
                ? 'linear-gradient(to right, transparent 0%, #000 16%, #000 100%)'
                : undefined,
              WebkitMaskImage: isOverflowing
                ? 'linear-gradient(to right, transparent 0%, #000 16%, #000 100%)'
                : undefined,
            }}
            className="relative w-full overflow-x-auto overflow-y-hidden studio-scroll flex justify-end"
          >
            <div
              style={specimenStyle}
              className={`h-full text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap ${
                verticalUpright ? 'writing-vertical-upright' : 'writing-vertical'
              }`}
            >
              {effectiveText}
            </div>
          </div>
        ) : (
          <div
            ref={specimenBoxRef}
            style={{
              height: `${previewHeight}px`,
              maskImage: isOverflowing
                ? 'linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)'
                : undefined,
              WebkitMaskImage: isOverflowing
                ? 'linear-gradient(to bottom, #000 0%, #000 84%, transparent 100%)'
                : undefined,
            }}
            className="w-full overflow-y-auto studio-scroll flex items-start"
          >
            <div
              style={specimenStyle}
              className="w-full text-zinc-900 dark:text-zinc-100 break-words whitespace-pre-wrap"
            >
              {effectiveText}
            </div>
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div
        className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 min-w-0">
          {family.variants.length > 1 ? (
            <select
              aria-label="切换字重"
              value={activeVariant.id}
              onChange={(e) => setSelectedVariantId(e.target.value)}
              className="text-xs text-zinc-500 dark:text-zinc-400 bg-transparent hover:text-zinc-900 dark:hover:text-zinc-100 focus:outline-none cursor-pointer truncate max-w-[120px]"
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

          {showMissingCheck && missingChars.length > 0 && (
            <span
              title={`缺少字符: ${missingChars.join(' ')}`}
              className="text-[11px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap"
            >
              缺{missingChars.length}字
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleCompare(family.id)}
            className={`flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
              isCompared
                ? 'text-rose-600 dark:text-rose-400 font-medium'
                : 'text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-zinc-100'
            }`}
          >
            <span>{isCompared ? '✓ 对比' : '+ 对比'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavorite(family.id)}
            aria-label={isFavorite ? '取消收藏' : '收藏字体'}
            className={`p-0.5 rounded transition-colors cursor-pointer ${
              isFavorite
                ? 'text-amber-500'
                : 'text-zinc-300 hover:text-zinc-700 dark:text-zinc-600 dark:hover:text-zinc-200'
            }`}
          >
            <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>
    </article>
  );
};
