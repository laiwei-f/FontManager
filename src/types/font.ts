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

export type ScriptScope = 'all' | 'cjk' | 'latin' | 'numbers';

export type WritingMode = 'horizontal' | 'vertical';

export type ViewMode = 'grid' | 'list';

export type SortOption = 'name-asc' | 'name-desc' | 'styles-desc' | 'recent';

export type CollectionFilter = 'all' | 'local' | 'favorites' | 'recent' | 'compare';

export type FeatureFilter = 'variable' | 'multi-style' | 'monospace';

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
  metadata: ParsedFontMetadata;
  opentypeFont?: opentype.Font;
  objectUrl?: string;
}

export interface FontFamilyItem {
  id: string;
  displayName: string;
  englishName: string;
  category: FontStyleCategory;
  source: 'local' | 'builtin';
  supportsCJK: boolean;
  supportsLatin: boolean;
  isMonospace: boolean;
  isVariable: boolean;
  importedAt: number;
  variants: FontStyleVariant[];
}

export interface ImportSummary {
  addedCount: number;
  skippedCount: number;
  failedCount: number;
  folderName?: string;
}
