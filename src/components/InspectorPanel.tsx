import React, { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  Columns2,
  Copy,
  GitCompare,
  Info,
  LayoutGrid,
  RefreshCw,
  Rows2,
  SlidersHorizontal,
  Star,
  SunMoon,
  Type,
  X,
} from 'lucide-react';
import type {
  FontFamilyItem,
  FontStyleVariant,
  FontUserMeta,
  InspectorTab,
  MangaEffectConfig,
  MangaRoleTag,
  WritingMode,
} from '../types/font';
import {
  CATEGORY_LABELS,
  MANGA_CRITICAL_SYMBOLS,
  MANGA_ROLE_LABELS,
  formatFileSize,
  getMissingMangaSymbols,
} from '../utils/fontLoader';
import { BubbleWrapper, SpecimenTextRenderer } from './SpecimenTextRenderer';

interface InspectorPanelProps {
  family: FontFamilyItem | null;
  initialVariantId?: string;
  globalPreviewText: string;
  userMeta?: FontUserMeta;
  symbolPairing?: {
    enabled: boolean;
    cssFamily?: string;
    weight?: number;
    scalePercent: number;
    offsetEm: number;
  };
  mangaEffects?: MangaEffectConfig;
  isFavorite: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleFavorite: (familyId: string) => void;
  onToggleCompare: (familyId: string) => void;
  onToggleRoleTag: (storageGroupKey: string, tag: MangaRoleTag) => void;
  onUpdateNote: (storageGroupKey: string, note: string) => void;
}

const SPECIMEN_SETS = [
  {
    orbitalTitle: '静静\n环行',
    orbitalTime: '04:32',
    orbitalCaption: '每个字\n都有自己的轨道',
    bandText: '字之间字与字之间字与字之间',
    bandCenter: '文字的空隙',
    tocTitle: '日常目录',
    tocItems: [
      '清晨的光',
      '一杯温水',
      '楼下的树',
      '路过的人',
      '还没读完的书',
      '夜里的风',
    ],
    tocFooter: 'NEXT PAGE / 新的一页',
    coverTitle: '午夜漫游',
    coverSubtitle: 'MIDNIGHT EDITION',
  },
  {
    orbitalTitle: '山海\n之间',
    orbitalTime: '19:45',
    orbitalCaption: '笔墨落纸\n自有山河气象',
    bandText: '横竖撇捺点提折钩横竖撇捺',
    bandCenter: '笔画的秩序',
    tocTitle: '建筑年鉴',
    tocItems: [
      '空间与光影',
      '木构的呼吸',
      '庭院的尺度',
      '混凝土诗意',
      '城市天际线',
      '风穿过长廊',
    ],
    tocFooter: 'ARCHIVE VOL. 04',
    coverTitle: '秋日私语',
    coverSubtitle: 'AUTUMN NOTES',
  },
  {
    orbitalTitle: '白昼\n余温',
    orbitalTime: '14:10',
    orbitalCaption: '排印不仅是字\n更是呼吸的节奏',
    bandText: 'Typography & Rhythm & Space',
    bandCenter: 'Form & Void',
    tocTitle: '刊物索引',
    tocItems: [
      'Prologue / 序言',
      'Paper & Ink / 纸与墨',
      'Grid Systems / 网格',
      'Vertical Flow / 竖排',
      'Glyph Craft / 造字',
      'Colophon / 版权页',
    ],
    tocFooter: 'ISSUE NO. 12',
    coverTitle: '星辰轨迹',
    coverSubtitle: 'SOLSTICE TYPE',
  },
];

const GLYPH_CHARSETS = {
  manga: MANGA_CRITICAL_SYMBOLS + '！？～「」『』、。，；：·—…〇々〆ヶ',
  cjk: '永字八法天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏臺裏著嚇懵嘶咻哇唔欸',
  latin: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789.,:;!?@#%&*()[]{}+-=/<>《》「」『』、。，；：？！—…',
};

const ALL_ROLE_TAGS: MangaRoleTag[] = [
  'dialog',
  'monologue',
  'chibi',
  'sfx',
  'narration',
  'symbols',
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  family,
  initialVariantId,
  globalPreviewText,
  userMeta,
  symbolPairing,
  mangaEffects,
  isFavorite,
  isCompared,
  onClose,
  onToggleFavorite,
  onToggleCompare,
  onToggleRoleTag,
  onUpdateNote,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('specimens');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [specimenIndex, setSpecimenIndex] = useState<number>(0);
  const [copiedName, setCopiedName] = useState<boolean>(false);

  // Type Tester state
  const [testerText, setTesterText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('typefolio_tester_text_v1');
      return saved !== null
        ? saved
        : '傍晚的臺北，騎樓下掛著燈籠，轉角的麵攤飄來陣陣香氣。老闆端上熱騰騰的餛飩麵，笑著說：「趁熱吃，湯頭剛熬好。」';
    } catch {
      return '傍晚的臺北，騎樓下掛著燈籠，轉角的麵攤飄來陣陣香氣。老闆端上熱騰騰的餛飩麵，笑著說：「趁熱吃，湯頭剛熬好。」';
    }
  });
  const [testerSize, setTesterSize] = useState<number>(32);
  const [testerLeading, setTesterLeading] = useState<number>(1.65);
  const [testerTracking, setTesterTracking] = useState<number>(0.02);
  const [testerWritingMode, setTesterWritingMode] =
    useState<WritingMode>('horizontal');
  const [testerUpright, setTesterUpright] = useState<boolean>(false);
  const [testerAlign, setTesterAlign] = useState<'left' | 'center' | 'right'>(
    'left'
  );
  const [testerInverted, setTesterInverted] = useState<boolean>(false);

  // Glyph inspector state
  const [glyphGroup, setGlyphGroup] =
    useState<keyof typeof GLYPH_CHARSETS>('cjk');
  const [selectedGlyphChar, setSelectedGlyphChar] = useState<string>('永');

  useEffect(() => {
    try {
      localStorage.setItem('typefolio_tester_text_v1', testerText);
    } catch {
      // ignore
    }
  }, [testerText]);

  useEffect(() => {
    if (!family) return;
    if (
      initialVariantId &&
      family.variants.some((v) => v.id === initialVariantId)
    ) {
      setSelectedVariantId(initialVariantId);
    } else {
      const def =
        family.variants.find((v) => v.weight === 400 && !v.isItalic) ||
        family.variants[0];
      setSelectedVariantId(def.id);
    }
  }, [family, initialVariantId]);

  const activeVariant: FontStyleVariant | undefined = useMemo(() => {
    if (!family) return undefined;
    return (
      family.variants.find((v) => v.id === selectedVariantId) ||
      family.variants[0]
    );
  }, [family, selectedVariantId]);

  if (!family || !activeVariant) {
    return null;
  }

  const specimen = SPECIMEN_SETS[specimenIndex % SPECIMEN_SETS.length];

  const fontStyleProps: React.CSSProperties = {
    fontFamily: activeVariant.cssFamily,
    fontWeight: family.source === 'builtin' ? activeVariant.weight : undefined,
    fontStyle:
      family.source === 'builtin' && activeVariant.isItalic
        ? 'italic'
        : undefined,
  };

  const selectedGlyphCode = selectedGlyphChar.codePointAt(0)
    ? `U+${selectedGlyphChar.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`
    : '';
  const selectedGlyphIndex = activeVariant.opentypeFont
    ? activeVariant.opentypeFont.charToGlyphIndex(selectedGlyphChar)
    : null;

  const tabs: Array<{ key: InspectorTab; label: string; icon: React.ReactNode }> =
    [
      { key: 'tester', label: '试字', icon: <Type className="w-3.5 h-3.5" /> },
      {
        key: 'specimens',
        label: '样张',
        icon: <LayoutGrid className="w-3.5 h-3.5" />,
      },
      {
        key: 'glyphs',
        label: '字形',
        icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
      },
      { key: 'info', label: '信息', icon: <Info className="w-3.5 h-3.5" /> },
    ];

  const missingMangaSymbols = useMemo(
    () => getMissingMangaSymbols(activeVariant),
    [activeVariant]
  );

  const handleCopyFontName = async () => {
    try {
      await navigator.clipboard.writeText(family.displayName);
      setCopiedName(true);
      window.setTimeout(() => setCopiedName(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <aside className="w-full md:w-[396px] xl:w-[424px] shrink-0 h-full bg-white dark:bg-zinc-900 border-l border-zinc-200/80 dark:border-zinc-800 flex flex-col">
      {/* Header */}
      <div className="px-5 pt-5 pb-3.5 border-b border-zinc-200/70 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {family.displayName}
              </h2>
              <button
                type="button"
                onClick={handleCopyFontName}
                title="复制字体名称到剪贴板"
                className="p-1 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer shrink-0"
              >
                {copiedName ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <p className="text-xs text-zinc-400 dark:text-zinc-500 truncate mt-0.5">
              {family.englishName} · {CATEGORY_LABELS[family.category]}
              {userMeta?.tags && userMeta.tags.length > 0
                ? ` · ${userMeta.tags.map((t) => MANGA_ROLE_LABELS[t]).join(' / ')}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleCompare(family.id)}
              title="加入对比"
              className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                isCompared
                  ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <GitCompare className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(family.id)}
              title="收藏字体"
              className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                isFavorite
                  ? 'border-amber-200 bg-amber-50 text-amber-500 dark:border-amber-900/50 dark:bg-amber-950/40'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭详情面板"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Style selector + Tabs */}
        <div className="mt-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800/80 p-1 rounded-lg">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <select
            aria-label="当前预览字重"
            value={activeVariant.id}
            onChange={(e) => setSelectedVariantId(e.target.value)}
            className="text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-700 dark:text-zinc-200 focus:outline-none max-w-[125px] truncate"
          >
            {family.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.subfamilyName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div className="flex-1 overflow-y-auto studio-scroll p-5">
        {activeTab === 'specimens' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-zinc-400 dark:text-zinc-500">
              <span>实时排版样张 · 非厂商官方图</span>
              <button
                type="button"
                onClick={() => setSpecimenIndex((i) => i + 1)}
                className="flex items-center gap-1 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>换一组</span>
              </button>
            </div>

            {/* 2x2 Curated Specimen Poster Grid */}
            <div className="grid grid-cols-2 gap-3">
              {/* Poster 1: Dark Orbital */}
              <div className="aspect-square rounded-lg bg-[#121215] text-white p-4 relative overflow-hidden flex flex-col justify-between border border-zinc-800">
                <svg
                  viewBox="0 0 200 200"
                  className="absolute inset-0 w-full h-full opacity-30 pointer-events-none"
                  aria-hidden="true"
                >
                  <ellipse
                    cx="100"
                    cy="100"
                    rx="78"
                    ry="46"
                    transform="rotate(-28 100 100)"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.7"
                  />
                  <ellipse
                    cx="100"
                    cy="100"
                    rx="72"
                    ry="38"
                    transform="rotate(24 100 100)"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.7"
                  />
                  <circle cx="48" cy="142" r="2.5" fill="currentColor" />
                  <circle cx="152" cy="56" r="2" fill="currentColor" />
                </svg>

                <div className="flex justify-end text-[10px] font-mono tabular-nums text-zinc-400">
                  {specimen.orbitalTime}
                </div>

                <div
                  style={fontStyleProps}
                  className="text-center text-2xl leading-tight whitespace-pre-line tracking-wider my-auto z-10"
                >
                  {specimen.orbitalTitle}
                </div>

                <div
                  style={fontStyleProps}
                  className="text-[9px] text-zinc-400 leading-snug whitespace-pre-line z-10"
                >
                  {specimen.orbitalCaption}
                </div>
              </div>

              {/* Poster 2: Kinetic Spacing Contrast */}
              <div className="aspect-square rounded-lg bg-[#161618] text-white overflow-hidden flex flex-col justify-between border border-zinc-800 select-none">
                <div
                  style={fontStyleProps}
                  className="text-xs text-zinc-400/75 leading-relaxed tracking-widest -rotate-6 scale-110 px-1 pt-1 truncate"
                >
                  {specimen.bandText}
                </div>
                <div
                  style={fontStyleProps}
                  className="bg-[#F4F4F1] text-zinc-900 py-3 px-2 text-center text-base font-medium tracking-wider shadow-sm"
                >
                  {specimen.bandCenter}
                </div>
                <div
                  style={fontStyleProps}
                  className="text-xs text-zinc-400/75 leading-relaxed tracking-widest -rotate-6 scale-110 px-1 pb-1 truncate"
                >
                  {specimen.bandText}
                </div>
              </div>

              {/* Poster 3: Editorial Table of Contents */}
              <div className="aspect-square rounded-lg bg-[#F9F9F7] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-3.5 flex flex-col justify-between border border-zinc-200/80 dark:border-zinc-800">
                <div
                  style={fontStyleProps}
                  className="text-sm font-semibold tracking-wide border-b border-zinc-900/80 dark:border-zinc-300/60 pb-1.5"
                >
                  {specimen.tocTitle}
                </div>

                <ul className="space-y-1 my-auto py-1">
                  {specimen.tocItems.map((item, idx) => (
                    <li
                      key={item}
                      className="flex items-baseline justify-between gap-2 text-[9px] border-b border-zinc-200/70 dark:border-zinc-800 pb-0.5"
                    >
                      <span className="font-mono tabular-nums text-zinc-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        style={fontStyleProps}
                        className="truncate text-zinc-800 dark:text-zinc-200"
                      >
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="text-[7px] font-mono tracking-widest text-zinc-400 text-right">
                  {specimen.tocFooter}
                </div>
              </div>

              {/* Poster 4: Minimalist Vinyl / Book Sleeve */}
              <div className="aspect-square rounded-lg bg-[#EAEAE4] dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 p-3 relative overflow-hidden flex flex-col justify-between border border-zinc-200 dark:border-zinc-700">
                <div className="flex items-center justify-between text-[8px] font-mono text-zinc-500 dark:text-zinc-400">
                  <span>SIDE A</span>
                  <span>33⅓ RPM</span>
                </div>

                {/* Geometric Light & Disc Graphic */}
                <div className="relative flex-1 flex items-center justify-center my-1">
                  <div className="w-20 h-20 rounded-full bg-zinc-900 flex items-center justify-center shadow-md">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-sky-400 to-amber-200 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-zinc-900" />
                    </div>
                  </div>
                  <div className="absolute left-1 bottom-1 bg-zinc-950/85 text-white px-2 py-1.5 rounded-xs backdrop-blur-xs">
                    <div
                      style={fontStyleProps}
                      className="text-xs tracking-wider leading-none"
                    >
                      {specimen.coverTitle}
                    </div>
                  </div>
                </div>

                <div className="text-[8px] font-mono tracking-widest text-zinc-500 dark:text-zinc-400">
                  {specimen.coverSubtitle}
                </div>
              </div>
            </div>

            {/* Vertical Rhythm Showcase Strip */}
            <div className="pt-2">
              <div className="text-xs text-zinc-400 dark:text-zinc-500 mb-2">
                竖排韵律示例
              </div>
              <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-950 p-4 h-[196px] overflow-x-auto studio-scroll flex justify-end">
                <SpecimenTextRenderer
                  text={
                    globalPreviewText.trim() ||
                    '山中何事？松花釀酒，春水煎茶。字句落紙，横豎皆成風景。'
                  }
                  bodyStyle={{ ...fontStyleProps, fontSize: '20px', lineHeight: 1.7 }}
                  writingMode="vertical"
                  verticalUpright={false}
                  hasVerticalAlternates={activeVariant.metadata.hasVerticalAlternates}
                  symbolPairing={symbolPairing}
                  className="h-full text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tester' && (
          <div className="space-y-4">
            {/* Tester Controls */}
            <div className="space-y-3 p-3.5 rounded-lg bg-[#F7F7F5] dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Horizontal / Vertical Toggle */}
                <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-0.5 rounded-md border border-zinc-200 dark:border-zinc-700">
                  <button
                    type="button"
                    onClick={() => setTesterWritingMode('horizontal')}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      testerWritingMode === 'horizontal'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Rows2 className="w-3.5 h-3.5" />
                    <span>横排</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTesterWritingMode('vertical')}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      testerWritingMode === 'vertical'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>竖排</span>
                  </button>
                </div>

                {testerWritingMode === 'vertical' ? (
                  <button
                    type="button"
                    onClick={() => setTesterUpright((v) => !v)}
                    className="px-2 py-1 rounded text-xs border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                  >
                    {testerUpright ? '直立混排：开' : '直立混排：关'}
                  </button>
                ) : (
                  <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-0.5 rounded-md border border-zinc-200 dark:border-zinc-700">
                    {(
                      [
                        ['left', AlignLeft],
                        ['center', AlignCenter],
                        ['right', AlignRight],
                      ] as const
                    ).map(([align, IconComp]) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => setTesterAlign(align)}
                        aria-label={`对齐方式 ${align}`}
                        className={`p-1 rounded transition-colors cursor-pointer ${
                          testerAlign === align
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                            : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                        }`}
                      >
                        <IconComp className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setTesterInverted((v) => !v)}
                  title="切换黑底/白底试字板"
                  className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 cursor-pointer"
                >
                  <SunMoon className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Sliders */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-10 text-zinc-500 dark:text-zinc-400 shrink-0">
                    字号
                  </span>
                  <input
                    type="range"
                    min={14}
                    max={96}
                    value={testerSize}
                    onChange={(e) => setTesterSize(Number(e.target.value))}
                    className="studio-slider flex-1 bg-zinc-300 dark:bg-zinc-700"
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                    {testerSize}px
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-10 text-zinc-500 dark:text-zinc-400 shrink-0">
                    行高
                  </span>
                  <input
                    type="range"
                    min={1.0}
                    max={2.4}
                    step={0.05}
                    value={testerLeading}
                    onChange={(e) => setTesterLeading(Number(e.target.value))}
                    className="studio-slider flex-1 bg-zinc-300 dark:bg-zinc-700"
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                    {testerLeading.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-10 text-zinc-500 dark:text-zinc-400 shrink-0">
                    字距
                  </span>
                  <input
                    type="range"
                    min={-0.06}
                    max={0.3}
                    step={0.01}
                    value={testerTracking}
                    onChange={(e) => setTesterTracking(Number(e.target.value))}
                    className="studio-slider flex-1 bg-zinc-300 dark:bg-zinc-700"
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                    {testerTracking.toFixed(2)}em
                  </span>
                </div>
              </div>
            </div>

            {/* Editable Specimen Canvas */}
            <div
              className={`rounded-xl border p-4 transition-colors ${
                testerInverted
                  ? 'bg-zinc-950 text-zinc-50 border-zinc-800'
                  : 'bg-[#FAFAF8] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              {testerWritingMode === 'vertical' ? (
                <div className="h-[260px] overflow-x-auto studio-scroll flex justify-end">
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onInput={(e) =>
                      setTesterText(e.currentTarget.textContent || '')
                    }
                    style={{
                      ...fontStyleProps,
                      fontSize: `${testerSize}px`,
                      lineHeight: testerLeading,
                      letterSpacing: `${testerTracking}em`,
                    }}
                    className={`h-full outline-none min-w-full ${
                      testerUpright
                        ? 'writing-vertical-upright'
                        : 'writing-vertical'
                    }`}
                  >
                    {testerText}
                  </div>
                </div>
              ) : (
                <textarea
                  value={testerText}
                  onChange={(e) => setTesterText(e.target.value)}
                  rows={6}
                  style={{
                    ...fontStyleProps,
                    fontSize: `${testerSize}px`,
                    lineHeight: testerLeading,
                    letterSpacing: `${testerTracking}em`,
                    textAlign: testerAlign,
                  }}
                  className="w-full min-h-[210px] bg-transparent resize-y outline-none"
                  placeholder="在此输入任意文字进行实时测试..."
                />
              )}
            </div>

            {(symbolPairing?.enabled || (mangaEffects && mangaEffects.bubbleStyle !== 'none')) && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  混搭 / 气泡实时渲染效果预览
                </div>
                <div
                  className={`p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#F7F7F5] dark:bg-zinc-950 ${
                    testerWritingMode === 'vertical'
                      ? 'h-[236px] flex justify-end overflow-x-auto studio-scroll'
                      : ''
                  }`}
                >
                  <BubbleWrapper
                    bubbleStyle={mangaEffects?.bubbleStyle ?? 'none'}
                    writingMode={testerWritingMode}
                  >
                    <SpecimenTextRenderer
                      text={testerText}
                      bodyStyle={{
                        ...fontStyleProps,
                        fontSize: `${Math.min(testerSize, 32)}px`,
                        lineHeight: testerLeading,
                        letterSpacing: `${testerTracking}em`,
                      }}
                      writingMode={testerWritingMode}
                      verticalUpright={testerUpright}
                      hasVerticalAlternates={activeVariant.metadata.hasVerticalAlternates}
                      symbolPairing={symbolPairing}
                      mangaEffects={mangaEffects}
                      className={`whitespace-pre-wrap ${
                        testerWritingMode === 'vertical'
                          ? mangaEffects?.bubbleStyle &&
                            mangaEffects.bubbleStyle !== 'none'
                            ? 'max-h-full text-center'
                            : 'h-full'
                          : 'max-h-[220px] overflow-auto w-full'
                      } ${
                        mangaEffects?.bubbleStyle === 'monologue'
                          ? 'text-zinc-50'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    />
                  </BubbleWrapper>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'glyphs' && (
          <div className="space-y-6">
            {/* Manga Symbol Health Banner */}
            <div className="p-3.5 rounded-lg bg-[#FAFAF8] dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  漫画高频符号与竖排体检
                </span>
                <span className="font-mono text-[11px] text-zinc-500">
                  {activeVariant.metadata.hasVerticalAlternates
                    ? '竖排标点特性 (vert): 支持'
                    : '竖排标点特性: 未检测到'}
                </span>
              </div>
              {activeVariant.opentypeFont ? (
                missingMangaSymbols.length === 0 ? (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    常用漫画符号（… — ！？ 「」 ♡ ♪ ～）全部包含。
                  </p>
                ) : (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    缺少 {missingMangaSymbols.length} 个常用符号：{missingMangaSymbols.join(' ')}（建议配合「符号混搭」补全）
                  </p>
                )
              ) : (
                <p className="text-[11px] text-zinc-400">
                  当前格式为系统/WOFF2，请在下方网格中目视检查符号与竖排对齐效果。
                </p>
              )}
            </div>

            {/* Waterfall */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                字号瀑布流
              </div>
              <div className="space-y-3 p-3.5 rounded-lg bg-[#FAFAF8] dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800">
                {[14, 20, 28, 40].map((sz) => (
                  <div
                    key={sz}
                    className="border-b last:border-b-0 border-zinc-200/60 dark:border-zinc-800 pb-2.5 last:pb-0"
                  >
                    <div className="text-[10px] font-mono tabular-nums text-zinc-400 mb-1">
                      {sz}px
                    </div>
                    <div
                      style={{ ...fontStyleProps, fontSize: `${sz}px`, lineHeight: 1.35 }}
                      className="text-zinc-900 dark:text-zinc-100 truncate"
                    >
                      {family.supportsCJK
                        ? '「唔……真的吗——！？」♡♪ 臺裏著嚇'
                        : 'The quick brown fox jumps 0123456789'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Glyph Table */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 shrink-0">
                  字符检视
                </span>
                <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-md text-[11px]">
                  {(
                    [
                      ['manga', '漫画符号'],
                      ['cjk', '汉字'],
                      ['latin', '字母'],
                      ['numbers', '数字标点'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setGlyphGroup(key)}
                      className={`px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                        glyphGroup === key
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected Glyph Spotlight */}
              <div className="flex items-center gap-4 p-3 rounded-lg bg-[#FAFAF8] dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <div
                  style={fontStyleProps}
                  className="w-16 h-16 shrink-0 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-4xl text-zinc-900 dark:text-zinc-100"
                >
                  {selectedGlyphChar}
                </div>
                <div className="text-xs space-y-1 min-w-0">
                  <div className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100 font-medium">
                    {selectedGlyphCode}
                  </div>
                  <div className="text-zinc-500 dark:text-zinc-400">
                    {selectedGlyphIndex !== null ? (
                      selectedGlyphIndex > 0 ? (
                        <span className="font-mono tabular-nums">
                          Glyph ID #{selectedGlyphIndex} · 已包含
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          当前字体缺失该字符 (ID 0)
                        </span>
                      )
                    ) : (
                      <span>点击下方任意字符查看编码</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Character Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from(GLYPH_CHARSETS[glyphGroup]).map((ch, idx) => {
                  const isMissing =
                    activeVariant.opentypeFont &&
                    activeVariant.opentypeFont.charToGlyphIndex(ch) === 0;
                  const active = selectedGlyphChar === ch;
                  return (
                    <button
                      key={`${ch}-${idx}`}
                      type="button"
                      onClick={() => setSelectedGlyphChar(ch)}
                      style={fontStyleProps}
                      className={`aspect-square rounded-md border text-lg flex items-center justify-center transition-colors cursor-pointer ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : isMissing
                          ? 'border-amber-200/70 bg-amber-50/40 text-zinc-400 dark:border-amber-900/40 dark:bg-amber-950/20'
                          : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-zinc-600'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'info' && (
          <div className="space-y-5">
            {/* Manga Role Tagging & Notes */}
            <div className="space-y-3 p-3.5 rounded-lg bg-[#F7F7F5] dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800">
              <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                漫画嵌字用途标签
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ALL_ROLE_TAGS.map((tag) => {
                  const active = userMeta?.tags?.includes(tag) ?? false;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        onToggleRoleTag(family.storageGroupKey, tag)
                      }
                      className={`py-1.5 px-2 rounded-md text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                          : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {MANGA_ROLE_LABELS[tag]}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                  嵌字备注（自动保存）
                </label>
                <textarea
                  rows={2}
                  value={userMeta?.note ?? ''}
                  onChange={(e) =>
                    onUpdateNote(family.storageGroupKey, e.target.value)
                  }
                  placeholder="例如：适合Q版吐槽、缺部分繁体、需要搭配黑体符号..."
                  className="w-full text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-2 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
                />
              </div>
            </div>

            {activeVariant.metadata.description && (
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 bg-[#F7F7F5] dark:bg-zinc-800/60 p-3.5 rounded-lg">
                {activeVariant.metadata.description}
              </p>
            )}

            <dl className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
              {[
                ['家族名称', activeVariant.metadata.localizedFamilyName],
                ['英文家族名', activeVariant.metadata.familyName],
                ['样式字重', `${activeVariant.subfamilyName} (${activeVariant.weight})`],
                [
                  '竖排标点特性',
                  activeVariant.metadata.hasVerticalAlternates
                    ? '支持 vert / vrt2'
                    : '未检测到 vert 表',
                ],
                ['PostScript 名', activeVariant.metadata.postScriptName || '—'],
                ['文件格式', activeVariant.format],
                ['文件名称', activeVariant.fileName],
                activeVariant.relativePath
                  ? ['导入路径', activeVariant.relativePath]
                  : null,
                [
                  '文件大小',
                  formatFileSize(activeVariant.fileSizeBytes),
                ],
                [
                  '字形总数',
                  activeVariant.metadata.numGlyphs
                    ? activeVariant.metadata.numGlyphs.toLocaleString()
                    : '—',
                ],
                [
                  'UPM 设计网格',
                  activeVariant.metadata.unitsPerEm
                    ? `${activeVariant.metadata.unitsPerEm}`
                    : '—',
                ],
                ['版本号', activeVariant.metadata.version],
                ['设计师', activeVariant.metadata.designer],
                ['制作厂商', activeVariant.metadata.manufacturer],
                ['授权与许可', activeVariant.metadata.license],
                ['版权声明', activeVariant.metadata.copyright],
              ]
                .filter((row): row is [string, string] => Boolean(row))
                .map(([label, value]) => (
                  <div
                    key={label}
                    className="py-2.5 flex items-start justify-between gap-4"
                  >
                    <dt className="text-zinc-400 dark:text-zinc-500 shrink-0">
                      {label}
                    </dt>
                    <dd className="text-right text-zinc-800 dark:text-zinc-200 font-mono tabular-nums break-all">
                      {value}
                    </dd>
                  </div>
                ))}
            </dl>

            {activeVariant.metadata.variableAxes &&
              activeVariant.metadata.variableAxes.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    可变字体轴 (Variable Axes)
                  </div>
                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3">
                    {activeVariant.metadata.variableAxes.map((ax) => (
                      <div
                        key={ax.tag}
                        className="py-2 flex items-center justify-between text-xs"
                      >
                        <span className="text-zinc-700 dark:text-zinc-300">
                          {ax.name} ({ax.tag})
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500">
                          {ax.minValue} – {ax.maxValue} (默认 {ax.defaultValue})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </div>
    </aside>
  );
};
