import type opentype from 'opentype.js';

export type FontFormat = 'TTF' | 'OTF' | 'WOFF' | 'WOFF2' | 'TTC' | 'WEB';

export type FontStyleCategory =
  | 'heiti'       // 黑体 / Sans-serif CJK
  | 'songti'      // 宋体 / Ming / Serif CJK
  | 'kaiti'       // 楷体
  | 'fangsong'    // 仿宋
  | 'yuanti'      // 圆体
  | 'calligraphy' // 书法 / 手写
  | 'display'     // 标题 / 艺术体
  | 'serif'       // 西文衬线
  | 'sans'        // 西文无衬线
  | 'mono'        // 等宽
  | 'other';      // 其他

export type MangaRoleTag =
  | 'dialog'     // 日常对话
  | 'monologue'  // 内心独白
  | 'chibi'      // 吐槽卖萌
  | 'sfx'        // 呐喊拟声
  | 'narration'  // 旁白字幕
  | 'symbols';   // 符号专用

export type BubbleStyle = 'none' | 'oval' | 'monologue' | 'shout';

export type ScriptScope = 'all' | 'cjk' | 'latin' | 'numbers';

export type WritingMode = 'horizontal' | 'vertical';

export type ViewMode = 'grid' | 'list';

export type SortOption = 'name-asc' | 'name-desc' | 'styles-desc' | 'recent';

export type CollectionFilter = 'all' | 'local' | 'favorites' | 'recent' | 'compare';

export type FeatureFilter = 'variable' | 'multi-style' | 'monospace' | 'vert';

export type InspectorTab = 'tester' | 'specimens' | 'glyphs' | 'info';

export interface ParsedFontMetadata {
  fullName: string;
  familyName: string;
  localizedFamilyName: string;
  subfamilyName: string;
  postScriptName: string;
  version: string;
  designer: string;
  manufacturer: string;
  copyright: string;
  license: string;
  description: string;
  numGlyphs: number | null;
  unitsPerEm: number | null;
  weightClass: number;
  isItalic: boolean;
  isMonospace: boolean;
  isVariable: boolean;
  hasVerticalAlternates: boolean;
  hasVertEllipsis?: boolean;
  hasVertTwoDot?: boolean;
  supportsCJK: boolean;
  supportsLatin: boolean;
  variableAxes?: Array<{
    tag: string;
    name: string;
    minValue: number;
    defaultValue: number;
    maxValue: number;
  }>;
}

export interface FontStyleVariant {
  id: string;
  cssFamily: string;
  subfamilyName: string;
  weight: number;
  isItalic: boolean;
  format: FontFormat;
  fileName: string;
  relativePath?: string;
  fileSizeBytes: number;
  storageKey?: string;
  diskPath?: string;
  metadata: ParsedFontMetadata;
  opentypeFont?: opentype.Font;
}

export interface FontFamilyItem {
  id: string;
  storageGroupKey: string;
  displayName: string;
  englishName: string;
  category: FontStyleCategory;
  source: 'local' | 'builtin';
  supportsCJK: boolean;
  supportsLatin: boolean;
  isMonospace: boolean;
  isVariable: boolean;
  hasVerticalAlternates: boolean;
  importedAt: number;
  variants: FontStyleVariant[];
}

export interface FontUserMeta {
  tags: MangaRoleTag[];
  note: string;
}

export interface SymbolPairingConfig {
  enabled: boolean;
  symbolFamilyId: string;
  scalePercent: number;
  offsetEm: number;
}

export interface MangaEffectConfig {
  bubbleStyle: BubbleStyle;
  strokeWidth: number;
  strokeColor: 'white' | 'black';
}

export interface ImportSummary {
  addedCount: number;
  skippedCount: number;
  failedCount: number;
  folderName?: string;
}
