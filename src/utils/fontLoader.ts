import opentype from 'opentype.js';
import type {
  FontFamilyItem,
  FontFormat,
  FontStyleCategory,
  FontStyleVariant,
  MangaRoleTag,
  ParsedFontMetadata,
} from '../types/font';

const SUPPORTED_EXTENSIONS = new Set(['ttf', 'otf', 'woff', 'woff2', 'ttc']);

export interface ExtractedFile {
  file: File;
  relativePath: string;
}

export function isSupportedFontFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return SUPPORTED_EXTENSIONS.has(ext);
}

export function getFontFormat(fileName: string): FontFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'ttf':
      return 'TTF';
    case 'otf':
      return 'OTF';
    case 'woff':
      return 'WOFF';
    case 'woff2':
      return 'WOFF2';
    case 'ttc':
      return 'TTC';
    default:
      return 'TTF';
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Recursively read FileSystemEntry from drag-and-drop DataTransfer
async function readEntryRecursively(
  entry: FileSystemEntry,
  parentPath = ''
): Promise<ExtractedFile[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    return new Promise((resolve) => {
      fileEntry.file(
        (file) => {
          const relativePath = parentPath ? `${parentPath}/${file.name}` : file.name;
          resolve([{ file, relativePath }]);
        },
        () => resolve([])
      );
    });
  }

  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const reader = dirEntry.createReader();
    const allEntries: FileSystemEntry[] = [];

    const readBatch = (): Promise<FileSystemEntry[]> =>
      new Promise((resolve) => {
        reader.readEntries(
          (entries) => resolve(entries),
          () => resolve([])
        );
      });

    // Chrome's readEntries returns up to 100 items per call; loop until empty
    while (true) {
      const batch = await readBatch();
      if (batch.length === 0) break;
      allEntries.push(...batch);
    }

    const nextParent = parentPath ? `${parentPath}/${dirEntry.name}` : dirEntry.name;
    const nested = await Promise.all(
      allEntries.map((child) => readEntryRecursively(child, nextParent))
    );
    return nested.flat();
  }

  return [];
}

export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<ExtractedFile[]> {
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => entry !== null && entry !== undefined);

  if (entries.length > 0) {
    const results = await Promise.all(entries.map((entry) => readEntryRecursively(entry)));
    return results.flat();
  }

  return Array.from(dataTransfer.files || []).map((file) => ({
    file,
    relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
  }));
}

export function extractFilesFromFileList(fileList: FileList): ExtractedFile[] {
  return Array.from(fileList).map((file) => ({
    file,
    relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
  }));
}

// Pick best localized name from OpenType name record
function pickNameRecord(
  record: Record<string, string> | undefined,
  preferChinese = false
): string {
  if (!record) return '';
  const keys = Object.keys(record);
  if (keys.length === 0) return '';

  if (preferChinese) {
    const zhPriority = ['zh-CN', 'zh-Hans', 'zh-TW', 'zh-Hant', 'zh-HK', 'zh'];
    for (const lang of zhPriority) {
      if (record[lang]?.trim()) return record[lang].trim();
    }
    const partialZh = keys.find((k) => k.toLowerCase().startsWith('zh') && record[k]?.trim());
    if (partialZh) return record[partialZh].trim();
  }

  if (record.en?.trim()) return record.en.trim();
  const enKey = keys.find((k) => k.toLowerCase().startsWith('en') && record[k]?.trim());
  if (enKey) return record[enKey].trim();

  const firstValid = keys.find((k) => record[k]?.trim());
  return firstValid ? record[firstValid].trim() : '';
}

function cleanFileBaseName(fileName: string): string {
  return fileName.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').replace(/[_-]+/g, ' ').trim();
}

function inferWeightFromSubfamily(subfamily: string, fileName: string): number {
  const text = `${subfamily} ${fileName}`.toLowerCase();
  if (/\b(thin|hairline|100)\b/.test(text)) return 100;
  if (/\b(extralight|ultralight|200)\b/.test(text)) return 200;
  if (/\b(light|300)\b/.test(text)) return 300;
  if (/\b(medium|500)\b/.test(text)) return 500;
  if (/\b(semibold|demibold|600)\b/.test(text)) return 600;
  if (/\b(extrabold|ultrabold|heavy|800)\b/.test(text)) return 800;
  if (/\b(black|900)\b/.test(text)) return 900;
  if (/\b(bold|700)\b/.test(text)) return 700;
  return 400;
}

export function inferFontCategory(
  nameText: string,
  supportsCJK: boolean,
  isMonospace: boolean
): FontStyleCategory {
  const text = nameText.toLowerCase();

  if (isMonospace || /(mono|courier|consolas|code|jetbrains|fira\s?code|等宽)/i.test(text)) {
    return 'mono';
  }
  if (/(仿宋|fangsong|fs_gb2312)/i.test(text)) {
    return 'fangsong';
  }
  if (/(楷|kai|kaiti|stkaiti|标楷)/i.test(text)) {
    return 'kaiti';
  }
  if (/(圆|yuan|round|maru|幼圆|方正准圆)/i.test(text)) {
    return 'yuanti';
  }
  if (/(行书|草书|隶书|毛笔|书法|手写|brush|script|hand|calligraph|mashanzheng|ma\s?shan)/i.test(text)) {
    return 'calligraphy';
  }
  if (/(宋|明体|明朝|song|ming|mincho|serif\s?sc|serif\s?tc|xiaowei|小薇)/i.test(text)) {
    return 'songti';
  }
  if (/(黑|sans\s?sc|sans\s?tc|heiti|pingfang|yahei|雅黑|兰亭|冬青|hiragino|gothic|kaku)/i.test(text)) {
    return 'heiti';
  }
  if (/(display|poster|headline|标题|海报|美术|pop|pixel|像素)/i.test(text)) {
    return 'display';
  }
  if (supportsCJK) {
    return 'other';
  }
  if (/(serif|garamond|baskerville|georgia|times|playfair|didot|bodoni|caslon)/i.test(text)) {
    return 'serif';
  }
  if (/(sans|grotesk|grotesque|helvetica|inter|jakarta|manrope|roboto|arial|futura|montserrat)/i.test(text)) {
    return 'sans';
  }
  return 'other';
}

export const CATEGORY_LABELS: Record<FontStyleCategory, string> = {
  heiti: '黑体',
  songti: '宋体',
  kaiti: '楷体',
  fangsong: '仿宋',
  yuanti: '圆体',
  calligraphy: '书法手写',
  display: '标题艺术',
  serif: '西文衬线',
  sans: '西文无衬线',
  mono: '等宽体',
  other: '其他风格',
};

function testSampleGlyphs(font: opentype.Font, chars: string): boolean {
  let matched = 0;
  for (const ch of chars) {
    try {
      const idx = font.charToGlyphIndex(ch);
      if (idx > 0) matched++;
    } catch {
      // ignore
    }
  }
  return matched >= Math.ceil(chars.length * 0.4);
}

export const MANGA_ROLE_LABELS: Record<MangaRoleTag, string> = {
  dialog: '日常对话',
  monologue: '内心独白',
  chibi: '吐槽卖萌',
  sfx: '呐喊拟声',
  narration: '旁白字幕',
  symbols: '符号专用',
};

export const MANGA_CRITICAL_SYMBOLS = '…—！？‼⁈「」『』【】♡♥★☆♪～';

export function getMissingMangaSymbols(variant: FontStyleVariant): string[] {
  if (!variant.opentypeFont) return [];
  const missing: string[] = [];
  for (const ch of Array.from(MANGA_CRITICAL_SYMBOLS)) {
    try {
      if (variant.opentypeFont.charToGlyphIndex(ch) === 0) {
        missing.push(ch);
      }
    } catch {
      // ignore
    }
  }
  return missing;
}

export async function loadLocalFontFromBuffer(params: {
  buffer: ArrayBuffer;
  fileName: string;
  relativePath: string;
  fileSizeBytes: number;
  storageKey: string;
  diskPath?: string;
  indexSeed: number;
}): Promise<FontStyleVariant> {
  const {
    buffer,
    fileName,
    relativePath,
    fileSizeBytes,
    storageKey,
    diskPath,
    indexSeed,
  } = params;
  const format = getFontFormat(fileName);
  const uniqueCssFamily = `LocalTypeFolio_${Date.now()}_${indexSeed}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;

  // Register native FontFace in document.fonts so TTF, OTF, WOFF, WOFF2 all render reliably
  const fontFace = new FontFace(uniqueCssFamily, buffer);
  const loadedFace = await fontFace.load();
  document.fonts.add(loadedFace);

  let parsedFont: opentype.Font | undefined;
  try {
    parsedFont = opentype.parse(buffer);
  } catch {
    // WOFF2 or TTC may not be directly parsed by opentype.js, which is fine — FontFace still renders!
    parsedFont = undefined;
  }

  const fallbackBase = cleanFileBaseName(fileName);
  let metadata: ParsedFontMetadata;

  if (parsedFont) {
    const names = (parsedFont.names || {}) as unknown as Record<
      string,
      Record<string, string> | undefined
    >;
    const enFamily =
      pickNameRecord(names.preferredFamily, false) ||
      pickNameRecord(names.typographicFamily, false) ||
      pickNameRecord(names.fontFamily, false) ||
      fallbackBase;
    const zhFamily =
      pickNameRecord(names.preferredFamily, true) ||
      pickNameRecord(names.typographicFamily, true) ||
      pickNameRecord(names.fontFamily, true) ||
      enFamily;
    const subfamily =
      pickNameRecord(names.preferredSubfamily, false) ||
      pickNameRecord(names.typographicSubfamily, false) ||
      pickNameRecord(names.fontSubfamily, false) ||
      'Regular';
    const fullName =
      pickNameRecord(names.fullName, true) ||
      pickNameRecord(names.fullName, false) ||
      `${zhFamily} ${subfamily}`.trim();
    const postScriptName = pickNameRecord(names.postScriptName, false) || '';
    const version = pickNameRecord(names.version, false) || '—';
    const designer =
      pickNameRecord(names.designer, true) || pickNameRecord(names.designer, false) || '—';
    const manufacturer =
      pickNameRecord(names.manufacturer, true) ||
      pickNameRecord(names.manufacturer, false) ||
      '—';
    const copyright =
      pickNameRecord(names.copyright, true) || pickNameRecord(names.copyright, false) || '—';
    const license =
      pickNameRecord(names.license, false) || pickNameRecord(names.licenseURL, false) || '—';
    const description =
      pickNameRecord(names.description, true) || pickNameRecord(names.description, false) || '';

    const tables = parsedFont.tables as Record<string, unknown>;
    const os2 = tables?.os2 as
      | { usWeightClass?: number; panose?: number[] }
      | undefined;
    const post = tables?.post as
      | { isFixedPitch?: number }
      | undefined;
    const gsub = tables?.gsub as
      | {
          features?: Array<{
            tag?: string;
            feature?: { lookupListIndexes?: number[] };
          }>;
          lookups?: Array<{
            lookupType?: number;
            subtables?: Array<{
              coverage?: {
                format?: number;
                glyphs?: number[];
                ranges?: Array<{ start: number; end: number }>;
              };
              extension?: {
                coverage?: {
                  format?: number;
                  glyphs?: number[];
                  ranges?: Array<{ start: number; end: number }>;
                };
              };
            }>;
          }>;
        }
      | undefined;
    const fvar = tables?.fvar as
      | {
          axes?: Array<{
            tag: string;
            name?: Record<string, string>;
            minValue: number;
            defaultValue: number;
            maxValue: number;
          }>;
        }
      | undefined;

    const hasVertGlyphForChar = (ch: string): boolean => {
      if (!gsub?.features || !gsub?.lookups) return false;
      let gid = 0;
      try {
        gid = parsedFont!.charToGlyphIndex(ch);
      } catch {
        gid = 0;
      }
      if (!gid) return false;
      const vertLookups = new Set<number>();
      for (const feat of gsub.features) {
        if (feat.tag === 'vert' || feat.tag === 'vrt2') {
          for (const li of feat.feature?.lookupListIndexes || []) {
            vertLookups.add(li);
          }
        }
      }
      for (const li of vertLookups) {
        const lk = gsub.lookups[li];
        if (!lk?.subtables) continue;
        for (const rawSub of lk.subtables) {
          const sub = lk.lookupType === 7 ? rawSub.extension : rawSub;
          const cov = sub?.coverage;
          if (!cov) continue;
          if (cov.format === 1 && cov.glyphs?.includes(gid)) return true;
          if (
            cov.format === 2 &&
            cov.ranges?.some((r) => gid >= r.start && gid <= r.end)
          ) {
            return true;
          }
        }
      }
      return false;
    };

    const weightClass = os2?.usWeightClass || inferWeightFromSubfamily(subfamily, fileName);
    const isItalic = /italic|oblique|斜体/i.test(`${subfamily} ${fileName}`);
    const isMonospace =
      Boolean(post?.isFixedPitch) ||
      (os2?.panose?.[3] === 9) ||
      /mono|code|consolas|courier|等宽/i.test(`${enFamily} ${fileName}`);
    const isVariable = Boolean(fvar?.axes && fvar.axes.length > 0);
    const hasVerticalAlternates = Boolean(
      gsub?.features?.some((feat) => feat.tag === 'vert' || feat.tag === 'vrt2')
    );
    const hasVertEllipsis = hasVerticalAlternates
      ? hasVertGlyphForChar('…')
      : false;
    const hasVertTwoDot = hasVerticalAlternates
      ? hasVertGlyphForChar('‥')
      : false;

    const supportsCJK = testSampleGlyphs(parsedFont, '一永中国字文人天');
    const supportsLatin = testSampleGlyphs(parsedFont, 'AaBbCcEeRrSs');

    metadata = {
      fullName,
      familyName: enFamily,
      localizedFamilyName: zhFamily,
      subfamilyName: subfamily,
      postScriptName,
      version,
      designer,
      manufacturer,
      copyright,
      license,
      description,
      numGlyphs: parsedFont.numGlyphs ?? null,
      unitsPerEm: parsedFont.unitsPerEm ?? null,
      weightClass,
      isItalic,
      isMonospace,
      isVariable,
      hasVerticalAlternates,
      hasVertEllipsis,
      hasVertTwoDot,
      supportsCJK,
      supportsLatin,
      variableAxes: fvar?.axes?.map((ax) => ({
        tag: ax.tag,
        name: pickNameRecord(ax.name, false) || ax.tag,
        minValue: ax.minValue,
        defaultValue: ax.defaultValue,
        maxValue: ax.maxValue,
      })),
    };
  } else {
    const parts = fallbackBase.split(/\s+/);
    const maybeSubfamily =
      parts.length > 1 &&
      /^(thin|extralight|light|regular|normal|medium|semibold|bold|extrabold|black|heavy|italic)$/i.test(
        parts[parts.length - 1]
      )
        ? parts.pop()!
        : 'Regular';
    const guessedFamily = parts.join(' ') || fallbackBase;
    const hasCJKInName = /[\u4e00-\u9fff]/.test(guessedFamily);
    const isMonospace = /mono|code|consolas|courier|等宽/i.test(fileName);

    metadata = {
      fullName: fallbackBase,
      familyName: guessedFamily,
      localizedFamilyName: guessedFamily,
      subfamilyName: maybeSubfamily,
      postScriptName: '',
      version: '—',
      designer: '—',
      manufacturer: '—',
      copyright: '—',
      license: '—',
      description: `${format} 本地字体文件`,
      numGlyphs: null,
      unitsPerEm: null,
      weightClass: inferWeightFromSubfamily(maybeSubfamily, fileName),
      isItalic: /italic|oblique/i.test(fileName),
      isMonospace,
      isVariable: /variable|vf/i.test(fileName),
      hasVerticalAlternates: false,
      supportsCJK: hasCJKInName || /sc|tc|cn|tw|hk|jp|cjk|han|song|hei|kai|fang/i.test(fileName),
      supportsLatin: true,
    };
  }

  return {
    id: uniqueCssFamily,
    cssFamily: `"${uniqueCssFamily}"`,
    subfamilyName: metadata.subfamilyName,
    weight: metadata.weightClass,
    isItalic: metadata.isItalic,
    format,
    fileName,
    relativePath,
    fileSizeBytes,
    storageKey,
    diskPath,
    metadata,
    opentypeFont: parsedFont,
  };
}

export async function loadLocalFontFile(
  extracted: ExtractedFile,
  indexSeed: number
): Promise<{ variant: FontStyleVariant; buffer: ArrayBuffer; storageKey: string }> {
  const { file, relativePath } = extracted;
  const buffer = await file.arrayBuffer();
  const storageKey = `${relativePath || file.name}::${file.size}`;
  const variant = await loadLocalFontFromBuffer({
    buffer,
    fileName: file.name,
    relativePath,
    fileSizeBytes: file.size,
    storageKey,
    indexSeed,
  });
  return { variant, buffer, storageKey };
}

export function groupVariantsIntoFamilies(
  variants: FontStyleVariant[],
  source: 'local' | 'builtin' = 'local'
): FontFamilyItem[] {
  const map = new Map<string, FontStyleVariant[]>();

  for (const variant of variants) {
    const key = (
      variant.metadata.localizedFamilyName ||
      variant.metadata.familyName ||
      variant.fileName
    )
      .trim()
      .toLowerCase();

    const list = map.get(key) ?? [];
    list.push(variant);
    map.set(key, list);
  }

  const families: FontFamilyItem[] = [];
  const now = Date.now();

  for (const [, group] of map.entries()) {
    // Sort styles by weight asc, regular before italic
    const sorted = [...group].sort((a, b) => {
      if (a.weight !== b.weight) return a.weight - b.weight;
      if (a.isItalic !== b.isItalic) return a.isItalic ? 1 : -1;
      return a.subfamilyName.localeCompare(b.subfamilyName);
    });

    const primary =
      sorted.find((v) => v.weight === 400 && !v.isItalic) || sorted[0];

    const displayName =
      primary.metadata.localizedFamilyName || primary.metadata.familyName;
    const englishName = primary.metadata.familyName;
    const supportsCJK = sorted.some((v) => v.metadata.supportsCJK);
    const supportsLatin = sorted.some((v) => v.metadata.supportsLatin);
    const isMonospace = sorted.some((v) => v.metadata.isMonospace);
    const isVariable = sorted.some((v) => v.metadata.isVariable);
    const hasVerticalAlternates = sorted.some(
      (v) => v.metadata.hasVerticalAlternates
    );

    const category = inferFontCategory(
      `${displayName} ${englishName} ${primary.fileName}`,
      supportsCJK,
      isMonospace
    );

    const storageGroupKey = `${source}::${displayName.trim().toLowerCase()}::${englishName
      .trim()
      .toLowerCase()}`;

    families.push({
      id: `${source}_${primary.id}`,
      storageGroupKey,
      displayName,
      englishName,
      category,
      source,
      supportsCJK,
      supportsLatin,
      isMonospace,
      isVariable,
      hasVerticalAlternates,
      importedAt: now,
      variants: sorted,
    });
  }

  return families;
}

// Check missing characters in a preview string for a given variant
export function getMissingCharsForVariant(
  variant: FontStyleVariant,
  text: string
): string[] {
  const uniqueChars = Array.from(new Set(text.replace(/\s+/g, '').split('')));
  if (uniqueChars.length === 0) return [];

  if (variant.opentypeFont) {
    const missing: string[] = [];
    for (const ch of uniqueChars) {
      try {
        if (variant.opentypeFont.charToGlyphIndex(ch) === 0) {
          missing.push(ch);
        }
      } catch {
        // ignore
      }
    }
    return missing;
  }

  return [];
}

// Curated real live-rendered starter fonts (with system fallbacks for instant offline reliability)
export function createBuiltinStarterFonts(): FontFamilyItem[] {
  const isMac =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

  const defs: Array<{
    id: string;
    displayName: string;
    englishName: string;
    cssFamily: string;
    category: FontStyleCategory;
    supportsCJK: boolean;
    supportsLatin: boolean;
    isMonospace: boolean;
    subfamilyName: string;
    weight: number;
    hasVerticalAlternates?: boolean;
    description: string;
    designer: string;
    styles?: Array<{ label: string; weight: number; italic?: boolean }>;
  }> = [
    {
      id: 'builtin_noto_serif',
      displayName: '思源宋体',
      englishName: 'Noto Serif SC / Source Han Serif',
      cssFamily: '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif',
      category: 'songti',
      supportsCJK: true,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: true,
      subfamilyName: 'Regular',
      weight: 400,
      designer: 'Adobe & Google',
      description: '典雅均衡的现代中文宋体，适合长篇阅读、书刊版式与竖排文学排版。',
      styles: [
        { label: 'Regular', weight: 400 },
        { label: 'SemiBold', weight: 600 },
        { label: 'Bold', weight: 700 },
      ],
    },
    {
      id: 'builtin_noto_sans',
      displayName: '思源黑体',
      englishName: 'Noto Sans SC / Source Han Sans',
      cssFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
      category: 'heiti',
      supportsCJK: true,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: true,
      subfamilyName: 'Regular',
      weight: 400,
      designer: 'Adobe & Google',
      description: '几何结构清晰、屏显可读性极佳的泛东亚无衬线黑体家族。',
      styles: [
        { label: 'Regular', weight: 400 },
        { label: 'Medium', weight: 500 },
        { label: 'Bold', weight: 700 },
      ],
    },
    {
      id: 'builtin_zcool_xiaowei',
      displayName: '站酷小薇 LOGO 体',
      englishName: 'ZCOOL XiaoWei',
      cssFamily: '"ZCOOL XiaoWei", "STSong", "Songti SC", serif',
      category: 'songti',
      supportsCJK: true,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: false,
      subfamilyName: 'Regular',
      weight: 400,
      designer: '李小薇 / ZCOOL',
      description: '融合衬线韵味与精致收笔的中文展示宋体，适合品牌标题与诗意短句。',
    },
    {
      id: 'builtin_ma_shan_zheng',
      displayName: '马善政毛笔楷书',
      englishName: 'Ma Shan Zheng',
      cssFamily: '"Ma Shan Zheng", "STKaiti", "KaiTi", cursive',
      category: 'calligraphy',
      supportsCJK: true,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: false,
      subfamilyName: 'Regular',
      weight: 400,
      designer: '马善政',
      description: '兼具行云流水笔意与现代排版节奏的中文毛笔楷书字体。',
    },
    {
      id: 'builtin_stfangsong',
      displayName: '华文仿宋',
      englishName: 'STFangsong',
      cssFamily: '"STFangsong", "FangSong", "FangSong_GB2312", "Noto Serif SC", serif',
      category: 'fangsong',
      supportsCJK: true,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: isMac,
      subfamilyName: 'Regular',
      weight: 400,
      designer: '常州华文',
      description: '秀美清朗的经典仿宋体，横向与竖向排印均呈现传统印刷质感。',
    },
    {
      id: 'builtin_stkaiti',
      displayName: '华文楷体',
      englishName: 'STKaiti',
      cssFamily: '"STKaiti", "KaiTi", "KaiTi_GB2312", "ZCOOL XiaoWei", serif',
      category: 'kaiti',
      supportsCJK: true,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: isMac,
      subfamilyName: 'Regular',
      weight: 400,
      designer: '常州华文',
      description: '传统手写楷书比例，常用于散文引文、古籍注释与文艺版式。',
    },
    {
      id: 'builtin_playfair',
      displayName: 'Playfair Display',
      englishName: 'Playfair Display',
      cssFamily: '"Playfair Display", Georgia, "Times New Roman", serif',
      category: 'serif',
      supportsCJK: false,
      supportsLatin: true,
      isMonospace: false,
      hasVerticalAlternates: false,
      subfamilyName: 'Medium',
      weight: 500,
      designer: 'Claus Eggers Sørensen',
      description: '高对比度的现代过渡衬线体，适合杂志刊头、画册标题与英文排版。',
      styles: [
        { label: 'Medium', weight: 500 },
        { label: 'Bold', weight: 700 },
        { label: 'Italic', weight: 500, italic: true },
      ],
    },
    {
      id: 'builtin_jetbrains_mono',
      displayName: 'JetBrains Mono',
      englishName: 'JetBrains Mono',
      cssFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
      category: 'mono',
      supportsCJK: false,
      supportsLatin: true,
      isMonospace: true,
      hasVerticalAlternates: false,
      subfamilyName: 'Regular',
      weight: 400,
      designer: 'JetBrains',
      description: '高 x-height 开源等宽字体，专为代码与等距数据排版优化。',
      styles: [
        { label: 'Regular', weight: 400 },
        { label: 'Medium', weight: 500 },
      ],
    },
  ];

  return defs.map((d) => {
    const styles = d.styles ?? [{ label: d.subfamilyName, weight: d.weight }];
    const hasVert = Boolean(d.hasVerticalAlternates);
    const variants: FontStyleVariant[] = styles.map((st, idx) => ({
      id: `${d.id}_v${idx}`,
      cssFamily: d.cssFamily,
      subfamilyName: st.label,
      weight: st.weight,
      isItalic: Boolean(st.italic),
      format: 'WEB',
      fileName: `${d.englishName} (${st.label})`,
      fileSizeBytes: 0,
      metadata: {
        fullName: `${d.displayName} ${st.label}`,
        familyName: d.englishName,
        localizedFamilyName: d.displayName,
        subfamilyName: st.label,
        postScriptName: d.englishName.replace(/\s+/g, '-'),
        version: '内置示例字库',
        designer: d.designer,
        manufacturer: 'Web / System Specimen',
        copyright: '开放示例预览',
        license: 'OFL / 系统示例',
        description: d.description,
        numGlyphs: null,
        unitsPerEm: 1000,
        weightClass: st.weight,
        isItalic: Boolean(st.italic),
        isMonospace: d.isMonospace,
        isVariable: false,
        hasVerticalAlternates: hasVert,
        supportsCJK: d.supportsCJK,
        supportsLatin: d.supportsLatin,
      },
    }));

    return {
      id: d.id,
      storageGroupKey: `builtin::${d.id}`,
      displayName: d.displayName,
      englishName: d.englishName,
      category: d.category,
      source: 'builtin',
      supportsCJK: d.supportsCJK,
      supportsLatin: d.supportsLatin,
      isMonospace: d.isMonospace,
      isVariable: false,
      hasVerticalAlternates: hasVert,
      importedAt: 0,
      variants,
    };
  });
}
