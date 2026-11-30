import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CheckCircle2,
  Columns2,
  FolderOpen,
  LayoutGrid,
  List,
  Maximize2,
  Menu,
  MessageSquare,
  Plus,
  Rows2,
  Search,
  SlidersHorizontal,
  Sparkles,
  SunMoon,
  Upload,
  X,
} from 'lucide-react';
import { CompareView } from './components/CompareView';
import { FontCard } from './components/FontCard';
import { InspectorPanel } from './components/InspectorPanel';
import { Sidebar } from './components/Sidebar';
import type {
  BubbleStyle,
  CollectionFilter,
  FeatureFilter,
  FontFamilyItem,
  FontStyleCategory,
  FontStyleVariant,
  FontUserMeta,
  ImportSummary,
  MangaEffectConfig,
  MangaRoleTag,
  ScriptScope,
  SortOption,
  SymbolPairingConfig,
  ViewMode,
  WritingMode,
} from './types/font';
import {
  createBuiltinStarterFonts,
  extractFilesFromDataTransfer,
  extractFilesFromFileList,
  getMissingCharsForVariant,
  groupVariantsIntoFamilies,
  isSupportedFontFile,
  loadLocalFontFile,
  loadLocalFontFromBuffer,
  type ExtractedFile,
} from './utils/fontLoader';
import {
  addSavedNativePaths,
  cleanupLegacyBufferDB,
  clearBrowserHandles,
  clearSavedNativePaths,
  excludeNativePaths,
  loadBrowserHandles,
  loadSavedNativePaths,
  saveBrowserHandles,
  type StoredBrowserHandle,
} from './utils/fontStorage';
import {
  extractFilesFromBrowserHandles,
  extractHandlesFromDataTransfer,
  getElectronDroppedPaths,
  isDesktopRuntime,
  isElectronRuntime,
  isTauriRuntime,
  pickNativeFiles,
  pickNativeFolders,
  queryBrowserHandlePermission,
  readNativeFontFile,
  requestBrowserHandlePermission,
  scanNativeFontPaths,
  subscribeTauriDragDrop,
} from './utils/nativeBridge';

const PRESET_TEXTS = {
  prose:
    '傍晚的臺北，騎樓下掛著燈籠，轉角的麵攤飄來陣陣香氣。老闆端上熱騰騰的餛飩麵，笑著說：「趁熱吃，湯頭剛熬好。」',
  mangaDialog:
    '「唔……那个……」「别开玩笑了——！！」「真的吗！？太好了♡♪」',
  mangaCheck:
    '…… —— ！？ ‼ ⁈ ⁉ 「」 『』 【】 ♡ ♥ ★ ☆ ♪ ～ 〜 ー ‥ ・ 臺 裏 著 嚇 懵 嘶',
  japanese:
    '「ちょっと待って〜！」えっ、本当ですか？『すごい…‥！』うそーっ！！・〝確認〟',
  poetry:
    '山中何事？松花釀酒，春水煎茶。清風徐來，水波不興，舉酒屬客，誦明月之詩。',
  latin:
    'Typography is the craft of endowing human language with a durable visual form.',
  numbers:
    '2026年11月29日 · 04:32:18 · ¥1,280.50 · № 01–99',
};

const STORAGE_FAVORITES = 'typefolio_favorites_v1';
const STORAGE_THEME = 'typefolio_theme_v1';
const STORAGE_WRITING_MODE = 'typefolio_writing_mode_v1';
const STORAGE_CARD_SIZE = 'typefolio_card_size_v1';
const STORAGE_USER_META = 'typefolio_user_meta_v1';
const STORAGE_PREVIEW_TEXT = 'typefolio_preview_text_v1';
const STORAGE_TYPOGRAPHY = 'typefolio_typography_v1';
const STORAGE_SYMBOL_PAIRING = 'typefolio_symbol_pairing_v1';
const STORAGE_MANGA_EFFECTS = 'typefolio_manga_effects_v1';

export default function App() {
  // Font State
  const [builtinFonts, setBuiltinFonts] = useState<FontFamilyItem[]>(() =>
    createBuiltinStarterFonts()
  );
  const [localFonts, setLocalFonts] = useState<FontFamilyItem[]>([]);

  // Selection & Collections
  const [collection, setCollection] = useState<CollectionFilter>('all');
  const [scriptScope, setScriptScope] = useState<ScriptScope>('all');
  const [selectedCategory, setSelectedCategory] = useState<
    FontStyleCategory | 'all'
  >('all');
  const [selectedRoleTag, setSelectedRoleTag] = useState<MangaRoleTag | 'all'>(
    'all'
  );
  const [activeFeatures, setActiveFeatures] = useState<FeatureFilter[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('name-asc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Preview Controls
  const [previewText, setPreviewText] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PREVIEW_TEXT);
      return saved !== null ? saved : PRESET_TEXTS.prose;
    } catch {
      return PRESET_TEXTS.prose;
    }
  });
  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_TYPOGRAPHY) || '{}');
      return typeof saved.fontSize === 'number' ? saved.fontSize : 36;
    } catch {
      return 36;
    }
  });
  const [lineHeight, setLineHeight] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_TYPOGRAPHY) || '{}');
      return typeof saved.lineHeight === 'number' ? saved.lineHeight : 1.6;
    } catch {
      return 1.6;
    }
  });
  const [letterSpacing, setLetterSpacing] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_TYPOGRAPHY) || '{}');
      return typeof saved.letterSpacing === 'number' ? saved.letterSpacing : 0.02;
    } catch {
      return 0.02;
    }
  });
  const [cardWidth, setCardWidth] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_CARD_SIZE) || '{}');
      return typeof saved.width === 'number' ? saved.width : 210;
    } catch {
      return 210;
    }
  });
  const [cardHeight, setCardHeight] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_CARD_SIZE) || '{}');
      return typeof saved.height === 'number' ? saved.height : 420;
    } catch {
      return 420;
    }
  });
  const [cardFixedWidth, setCardFixedWidth] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_CARD_SIZE) || '{}');
      return Boolean(saved.fixed);
    } catch {
      return false;
    }
  });
  const [writingMode, setWritingMode] = useState<WritingMode>(() => {
    const saved = localStorage.getItem(STORAGE_WRITING_MODE);
    return saved === 'horizontal' || saved === 'vertical' ? saved : 'vertical';
  });
  const [verticalUpright, setVerticalUpright] = useState<boolean>(false);
  const [showMissingCheck, setShowMissingCheck] = useState<boolean>(false);
  const [onlyCompleteSupport, setOnlyCompleteSupport] =
    useState<boolean>(false);
  const [showSpacingPopover, setShowSpacingPopover] = useState<boolean>(false);
  const [showSymbolPopover, setShowSymbolPopover] = useState<boolean>(false);
  const [showBubblePopover, setShowBubblePopover] = useState<boolean>(false);

  // Manga Symbol Pairing & Bubble/Stroke Effects
  const [symbolPairing, setSymbolPairing] = useState<SymbolPairingConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SYMBOL_PAIRING);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SymbolPairingConfig>;
        return {
          enabled: Boolean(parsed.enabled),
          symbolFamilyId:
            typeof parsed.symbolFamilyId === 'string'
              ? parsed.symbolFamilyId
              : 'builtin_noto_sans',
          scalePercent:
            typeof parsed.scalePercent === 'number' ? parsed.scalePercent : 100,
          offsetEm: typeof parsed.offsetEm === 'number' ? parsed.offsetEm : 0,
        };
      }
    } catch {
      // ignore
    }
    return {
      enabled: false,
      symbolFamilyId: 'builtin_noto_sans',
      scalePercent: 100,
      offsetEm: 0,
    };
  });
  const [mangaEffects, setMangaEffects] = useState<MangaEffectConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MANGA_EFFECTS);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<MangaEffectConfig>;
        return {
          bubbleStyle: parsed.bubbleStyle || 'none',
          strokeWidth:
            typeof parsed.strokeWidth === 'number' ? parsed.strokeWidth : 0,
          strokeColor: parsed.strokeColor === 'black' ? 'black' : 'white',
        };
      }
    } catch {
      // ignore
    }
    return {
      bubbleStyle: 'none',
      strokeWidth: 0,
      strokeColor: 'white',
    };
  });

  // User Tags & Notes per Font Family
  const [userMetaMap, setUserMetaMap] = useState<Record<string, FontUserMeta>>(
    () => {
      try {
        const raw = localStorage.getItem(STORAGE_USER_META);
        return raw ? (JSON.parse(raw) as Record<string, FontUserMeta>) : {};
      } catch {
        return {};
      }
    }
  );

  // Dark Mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem(STORAGE_THEME) === 'dark';
  });

  // Favorites, Recent, Compare, Inspector
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITES);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [inspectorTarget, setInspectorTarget] = useState<{
    familyId: string;
    variantId?: string;
  } | null>(() => {
    // Open first starter font by default on desktop so layout matches studio view
    return { familyId: 'builtin_noto_serif' };
  });

  // Mobile sidebar
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  // Drag & Drop + Import Status + Browser Handle Permission Prompt
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importNotice, setImportNotice] = useState<ImportSummary | null>(null);
  const [pendingBrowserHandles, setPendingBrowserHandles] = useState<
    StoredBrowserHandle[]
  >([]);
  const dragDepthRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(STORAGE_THEME, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(STORAGE_THEME, 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_FAVORITES, JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem(STORAGE_WRITING_MODE, writingMode);
  }, [writingMode]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_CARD_SIZE,
      JSON.stringify({
        width: cardWidth,
        height: cardHeight,
        fixed: cardFixedWidth,
      })
    );
  }, [cardWidth, cardHeight, cardFixedWidth]);

  useEffect(() => {
    localStorage.setItem(STORAGE_USER_META, JSON.stringify(userMetaMap));
  }, [userMetaMap]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREVIEW_TEXT, previewText);
    } catch {
      // ignore
    }
  }, [previewText]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_TYPOGRAPHY,
        JSON.stringify({ fontSize, lineHeight, letterSpacing })
      );
    } catch {
      // ignore
    }
  }, [fontSize, lineHeight, letterSpacing]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_SYMBOL_PAIRING,
        JSON.stringify(symbolPairing)
      );
    } catch {
      // ignore
    }
  }, [symbolPairing]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MANGA_EFFECTS, JSON.stringify(mangaEffects));
    } catch {
      // ignore
    }
  }, [mangaEffects]);

  const mergeVariantsIntoLocalFonts = useCallback(
    (loadedVariants: FontStyleVariant[], focusFirst = true) => {
      if (loadedVariants.length === 0) return;
      const newFamilies = groupVariantsIntoFamilies(loadedVariants, 'local');

      setLocalFonts((prev) => {
        const next = [...prev];
        for (const incoming of newFamilies) {
          const existingIdx = next.findIndex(
            (f) =>
              f.displayName.toLowerCase() ===
                incoming.displayName.toLowerCase() &&
              f.englishName.toLowerCase() ===
                incoming.englishName.toLowerCase()
          );
          if (existingIdx >= 0) {
            const existingKeys = new Set(
              next[existingIdx].variants.map(
                (v) => v.diskPath?.toLowerCase() || v.storageKey
              )
            );
            const freshVariants = incoming.variants.filter((v) => {
              const k = v.diskPath?.toLowerCase() || v.storageKey;
              return !k || !existingKeys.has(k);
            });
            const mergedVariants = [
              ...next[existingIdx].variants,
              ...freshVariants,
            ].sort((a, b) => a.weight - b.weight);
            next[existingIdx] = {
              ...next[existingIdx],
              variants: mergedVariants,
              importedAt: incoming.importedAt,
              isVariable:
                next[existingIdx].isVariable || incoming.isVariable,
              hasVerticalAlternates:
                next[existingIdx].hasVerticalAlternates ||
                incoming.hasVerticalAlternates,
            };
          } else {
            next.unshift(incoming);
          }
        }
        return next;
      });

      if (focusFirst && newFamilies.length > 0) {
        setInspectorTarget({
          familyId: newFamilies[0].id,
          variantId: newFamilies[0].variants[0].id,
        });
      }
    },
    []
  );

  // Process browser-provided ExtractedFile items (in-memory only, zero disk copy)
  const processImportedFiles = useCallback(
    async (extractedList: ExtractedFile[], showNotice = true) => {
      if (extractedList.length === 0) return;

      const fontFiles = extractedList.filter((item) =>
        isSupportedFontFile(item.file.name)
      );
      const skippedCount = extractedList.length - fontFiles.length;

      if (fontFiles.length === 0) {
        if (showNotice) {
          setImportNotice({
            addedCount: 0,
            skippedCount,
            failedCount: 0,
          });
        }
        return;
      }

      setIsImporting(true);

      const loadedVariants: FontStyleVariant[] = [];
      let failedCount = 0;

      for (let i = 0; i < fontFiles.length; i++) {
        try {
          const { variant } = await loadLocalFontFile(fontFiles[i], i);
          loadedVariants.push(variant);
        } catch {
          failedCount++;
        }
      }

      mergeVariantsIntoLocalFonts(loadedVariants, showNotice);

      setIsImporting(false);
      if (showNotice) {
        setImportNotice({
          addedCount: loadedVariants.length,
          skippedCount,
          failedCount,
        });
      }
    },
    [mergeVariantsIntoLocalFonts]
  );

  // Load fonts directly from original OS disk paths (Tauri / Electron, zero copy)
  const loadFromNativePaths = useCallback(
    async (
      paths: string[],
      excludedPaths: string[] = [],
      showNotice = false
    ) => {
      if (paths.length === 0) return;
      setIsImporting(true);
      try {
        const scanned = await scanNativeFontPaths(paths);
        const excludedSet = new Set(
          excludedPaths.map((p) => p.trim().toLowerCase())
        );
        const targetFiles = scanned.filter(
          (item) => !excludedSet.has(item.path.trim().toLowerCase())
        );

        if (targetFiles.length === 0) {
          setIsImporting(false);
          if (showNotice) {
            setImportNotice({ addedCount: 0, skippedCount: 0, failedCount: 0 });
          }
          return;
        }

        const loadedVariants: FontStyleVariant[] = [];
        let failedCount = 0;
        const BATCH_SIZE = 6;

        for (let start = 0; start < targetFiles.length; start += BATCH_SIZE) {
          const batch = targetFiles.slice(start, start + BATCH_SIZE);
          const results = await Promise.all(
            batch.map(async (item, offset) => {
              try {
                const buffer = await readNativeFontFile(item.path);
                return await loadLocalFontFromBuffer({
                  buffer,
                  fileName: item.fileName,
                  relativePath: item.relativePath,
                  fileSizeBytes: item.fileSizeBytes,
                  storageKey: `${item.relativePath}::${item.fileSizeBytes}`,
                  diskPath: item.path,
                  indexSeed: start + offset,
                });
              } catch {
                return null;
              }
            })
          );
          for (const res of results) {
            if (res) loadedVariants.push(res);
            else failedCount++;
          }
        }

        mergeVariantsIntoLocalFonts(loadedVariants, showNotice);

        if (showNotice) {
          setImportNotice({
            addedCount: loadedVariants.length,
            skippedCount: 0,
            failedCount,
          });
        }
      } finally {
        setIsImporting(false);
      }
    },
    [mergeVariantsIntoLocalFonts]
  );

  // Clean up any legacy copied buffers & restore remembered paths/handles on startup
  useEffect(() => {
    cleanupLegacyBufferDB();
    let cancelled = false;

    if (isDesktopRuntime()) {
      const { savedPaths, excludedPaths } = loadSavedNativePaths();
      if (savedPaths.length > 0) {
        void loadFromNativePaths(savedPaths, excludedPaths, false);
      }
    } else {
      loadBrowserHandles().then(async (records) => {
        if (cancelled || records.length === 0) return;
        const granted: FileSystemHandle[] = [];
        const needPrompt: StoredBrowserHandle[] = [];

        for (const rec of records) {
          const perm = await queryBrowserHandlePermission(rec.handle);
          if (perm === 'granted') {
            granted.push(rec.handle);
          } else if (perm === 'prompt') {
            needPrompt.push(rec);
          }
        }

        if (!cancelled && granted.length > 0) {
          const files = await extractFilesFromBrowserHandles(granted);
          if (!cancelled && files.length > 0) {
            await processImportedFiles(files, false);
          }
        }
        if (!cancelled && needPrompt.length > 0) {
          setPendingBrowserHandles(needPrompt);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [loadFromNativePaths, processImportedFiles]);

  // Ensure folder input gets webkitdirectory attribute cleanly
  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
  }, []);

  const allFonts = useMemo(
    () => [...localFonts, ...builtinFonts],
    [localFonts, builtinFonts]
  );

  // Resolved symbol pairing props
  const resolvedSymbolPairing = useMemo(() => {
    if (!symbolPairing.enabled) return undefined;
    const symFamily =
      allFonts.find((f) => f.id === symbolPairing.symbolFamilyId) ||
      allFonts[0];
    const symVariant =
      symFamily?.variants.find((v) => v.weight === 400 && !v.isItalic) ||
      symFamily?.variants[0];
    if (!symVariant) return undefined;
    return {
      enabled: true,
      cssFamily: symVariant.cssFamily,
      weight: symFamily.source === 'builtin' ? symVariant.weight : undefined,
      hasVerticalAlternates: symVariant.metadata.hasVerticalAlternates,
      hasVertEllipsis: symVariant.metadata.hasVertEllipsis,
      hasVertTwoDot: symVariant.metadata.hasVertTwoDot,
      scalePercent: symbolPairing.scalePercent,
      offsetEm: symbolPairing.offsetEm,
    };
  }, [symbolPairing, allFonts]);

  // Global drag & drop handlers (Tauri native path drop + Electron + Browser)
  useEffect(() => {
    if (isTauriRuntime()) {
      let unlisten = () => {};
      let active = true;
      void subscribeTauriDragDrop({
        onEnter: () => setIsDragging(true),
        onLeave: () => setIsDragging(false),
        onDrop: (paths) => {
          const nextState = addSavedNativePaths(paths);
          void loadFromNativePaths(paths, nextState.excludedPaths, true);
        },
      }).then((fn) => {
        if (active) unlisten = fn;
        else fn();
      });
      return () => {
        active = false;
        unlisten();
      };
    }

    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types?.includes('Files')) {
        dragDepthRef.current += 1;
        setIsDragging(true);
      }
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDragging(false);
      }
    };

    const handleDrop = async (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);

      if (!e.dataTransfer) return;

      if (isElectronRuntime()) {
        const droppedPaths = getElectronDroppedPaths(e.dataTransfer);
        if (droppedPaths.length > 0) {
          const nextState = addSavedNativePaths(droppedPaths);
          await loadFromNativePaths(droppedPaths, nextState.excludedPaths, true);
          return;
        }
      }

      const handles = await extractHandlesFromDataTransfer(e.dataTransfer);
      if (handles.length > 0) {
        void saveBrowserHandles(handles);
        const files = await extractFilesFromBrowserHandles(handles);
        await processImportedFiles(files, true);
        return;
      }

      const files = await extractFilesFromDataTransfer(e.dataTransfer);
      await processImportedFiles(files, true);
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [loadFromNativePaths, processImportedFiles]);

  // Dismiss import banner automatically after 5 seconds
  useEffect(() => {
    if (!importNotice) return;
    const timer = window.setTimeout(() => setImportNotice(null), 5500);
    return () => window.clearTimeout(timer);
  }, [importNotice]);

  // Counts for Sidebar
  const counts = useMemo(() => {
    const categories: Record<FontStyleCategory, number> = {
      heiti: 0,
      songti: 0,
      kaiti: 0,
      fangsong: 0,
      yuanti: 0,
      calligraphy: 0,
      display: 0,
      serif: 0,
      sans: 0,
      mono: 0,
      other: 0,
    };

    const roles: Record<MangaRoleTag, number> = {
      dialog: 0,
      monologue: 0,
      chibi: 0,
      sfx: 0,
      narration: 0,
      symbols: 0,
    };

    const features: Record<FeatureFilter, number> = {
      vert: 0,
      variable: 0,
      'multi-style': 0,
      monospace: 0,
    };

    for (const f of allFonts) {
      categories[f.category] = (categories[f.category] || 0) + 1;
      const meta = userMetaMap[f.storageGroupKey];
      if (meta?.tags) {
        for (const t of meta.tags) {
          roles[t] = (roles[t] || 0) + 1;
        }
      }
      if (f.hasVerticalAlternates) features.vert++;
      if (f.isVariable) features.variable++;
      if (f.variants.length > 1) features['multi-style']++;
      if (f.isMonospace) features.monospace++;
    }

    return {
      all: allFonts.length,
      local: localFonts.length,
      favorites: favorites.filter((id) => allFonts.some((f) => f.id === id))
        .length,
      recent: recentIds.filter((id) => allFonts.some((f) => f.id === id))
        .length,
      compare: compareIds.filter((id) => allFonts.some((f) => f.id === id))
        .length,
      categories,
      roles,
      features,
    };
  }, [allFonts, localFonts, favorites, recentIds, compareIds, userMetaMap]);

  // Filtered & Sorted Fonts
  const filteredFonts = useMemo(() => {
    let list = [...allFonts];

    // 1. Collection
    if (collection === 'local') {
      list = list.filter((f) => f.source === 'local');
    } else if (collection === 'favorites') {
      list = list.filter((f) => favorites.includes(f.id));
    } else if (collection === 'recent') {
      list = recentIds
        .map((id) => list.find((f) => f.id === id))
        .filter((f): f is FontFamilyItem => Boolean(f));
    } else if (collection === 'compare') {
      list = list.filter((f) => compareIds.includes(f.id));
    }

    // 2. Script Scope
    if (scriptScope === 'cjk') {
      list = list.filter((f) => f.supportsCJK);
    } else if (scriptScope === 'latin') {
      list = list.filter((f) => f.supportsLatin);
    } else if (scriptScope === 'numbers') {
      list = list.filter((f) => {
        const primary = f.variants[0];
        if (!primary?.opentypeFont) return true;
        return getMissingCharsForVariant(primary, '0123456789').length === 0;
      });
    }

    // 3. Category
    if (selectedCategory !== 'all') {
      list = list.filter((f) => f.category === selectedCategory);
    }

    // 4. Manga Role Tag
    if (selectedRoleTag !== 'all') {
      list = list.filter((f) =>
        userMetaMap[f.storageGroupKey]?.tags?.includes(selectedRoleTag)
      );
    }

    // 5. Features
    if (activeFeatures.includes('vert')) {
      list = list.filter((f) => f.hasVerticalAlternates);
    }
    if (activeFeatures.includes('variable')) {
      list = list.filter((f) => f.isVariable);
    }
    if (activeFeatures.includes('multi-style')) {
      list = list.filter((f) => f.variants.length > 1);
    }
    if (activeFeatures.includes('monospace')) {
      list = list.filter((f) => f.isMonospace);
    }

    // 6. Missing glyph filter
    if (onlyCompleteSupport) {
      list = list.filter((f) => {
        const primary = f.variants[0];
        if (!primary?.opentypeFont) return true;
        return getMissingCharsForVariant(primary, previewText).length === 0;
      });
    }

    // 7. Search Query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (f) =>
          f.displayName.toLowerCase().includes(q) ||
          f.englishName.toLowerCase().includes(q) ||
          (userMetaMap[f.storageGroupKey]?.note || '')
            .toLowerCase()
            .includes(q) ||
          f.variants.some(
            (v) =>
              v.fileName.toLowerCase().includes(q) ||
              v.metadata.designer.toLowerCase().includes(q)
          )
      );
    }

    // 8. Sort
    if (collection !== 'recent') {
      list.sort((a, b) => {
        if (sortBy === 'name-asc') {
          return a.displayName.localeCompare(b.displayName, 'zh-CN');
        }
        if (sortBy === 'name-desc') {
          return b.displayName.localeCompare(a.displayName, 'zh-CN');
        }
        if (sortBy === 'styles-desc') {
          return b.variants.length - a.variants.length;
        }
        if (sortBy === 'recent') {
          return b.importedAt - a.importedAt;
        }
        return 0;
      });
    }

    return list;
  }, [
    allFonts,
    collection,
    favorites,
    recentIds,
    compareIds,
    scriptScope,
    selectedCategory,
    selectedRoleTag,
    activeFeatures,
    onlyCompleteSupport,
    previewText,
    searchQuery,
    sortBy,
    userMetaMap,
  ]);

  const activeInspectorFamily = useMemo(() => {
    if (!inspectorTarget) return null;
    return allFonts.find((f) => f.id === inspectorTarget.familyId) || null;
  }, [allFonts, inspectorTarget]);

  const comparedFamilies = useMemo(
    () => allFonts.filter((f) => compareIds.includes(f.id)),
    [allFonts, compareIds]
  );

  // Handlers
  const handleSelectFont = (
    family: FontFamilyItem,
    variant: FontStyleVariant
  ) => {
    setInspectorTarget({ familyId: family.id, variantId: variant.id });
    setRecentIds((prev) => [
      family.id,
      ...prev.filter((id) => id !== family.id),
    ].slice(0, 30));
  };

  const handleToggleFavorite = (familyId: string) => {
    setFavorites((prev) =>
      prev.includes(familyId)
        ? prev.filter((id) => id !== familyId)
        : [...prev, familyId]
    );
  };

  const handleToggleCompare = (familyId: string) => {
    setCompareIds((prev) =>
      prev.includes(familyId)
        ? prev.filter((id) => id !== familyId)
        : [...prev, familyId]
    );
  };

  const handleRemoveLocal = (familyId: string) => {
    const target = localFonts.find((f) => f.id === familyId);
    if (target && isDesktopRuntime()) {
      const diskPaths = target.variants
        .map((v) => v.diskPath)
        .filter((p): p is string => Boolean(p));
      if (diskPaths.length > 0) {
        excludeNativePaths(diskPaths);
      }
    }
    setLocalFonts((prev) => prev.filter((f) => f.id !== familyId));
    setCompareIds((prev) => prev.filter((id) => id !== familyId));
    setRecentIds((prev) => prev.filter((id) => id !== familyId));
    if (inspectorTarget?.familyId === familyId) {
      setInspectorTarget(null);
    }
  };

  const handleClearAllLocalFonts = () => {
    clearSavedNativePaths();
    void clearBrowserHandles();
    setPendingBrowserHandles([]);
    setLocalFonts([]);
    if (
      inspectorTarget &&
      !builtinFonts.some((f) => f.id === inspectorTarget.familyId)
    ) {
      setInspectorTarget(null);
    }
  };

  const handleTriggerFileImport = async () => {
    if (isDesktopRuntime()) {
      const paths = await pickNativeFiles();
      if (paths.length > 0) {
        const nextState = addSavedNativePaths(paths);
        await loadFromNativePaths(paths, nextState.excludedPaths, true);
      }
      return;
    }

    const winWithPicker = window as unknown as {
      showOpenFilePicker?: (opts: {
        multiple?: boolean;
        types?: Array<{
          description?: string;
          accept: Record<string, string[]>;
        }>;
      }) => Promise<FileSystemFileHandle[]>;
    };

    if (typeof winWithPicker.showOpenFilePicker === 'function') {
      try {
        const handles = await winWithPicker.showOpenFilePicker({
          multiple: true,
          types: [
            {
              description: '字体文件',
              accept: {
                'font/*': ['.ttf', '.otf', '.woff', '.woff2', '.ttc'],
              },
            },
          ],
        });
        if (handles.length > 0) {
          void saveBrowserHandles(handles);
          const files = await extractFilesFromBrowserHandles(handles);
          await processImportedFiles(files, true);
        }
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    fileInputRef.current?.click();
  };

  const handleTriggerFolderImport = async () => {
    if (isDesktopRuntime()) {
      const paths = await pickNativeFolders();
      if (paths.length > 0) {
        const nextState = addSavedNativePaths(paths);
        await loadFromNativePaths(paths, nextState.excludedPaths, true);
      }
      return;
    }

    const winWithPicker = window as unknown as {
      showDirectoryPicker?: (opts: {
        mode?: 'read' | 'readwrite';
      }) => Promise<FileSystemDirectoryHandle>;
    };

    if (typeof winWithPicker.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await winWithPicker.showDirectoryPicker({
          mode: 'read',
        });
        void saveBrowserHandles([dirHandle]);
        const files = await extractFilesFromBrowserHandles([dirHandle]);
        await processImportedFiles(files, true);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    folderInputRef.current?.click();
  };

  const handleRestoreBrowserHandles = async () => {
    if (pendingBrowserHandles.length === 0) return;
    const granted: FileSystemHandle[] = [];
    for (const item of pendingBrowserHandles) {
      const state = await requestBrowserHandlePermission(item.handle);
      if (state === 'granted') {
        granted.push(item.handle);
      }
    }
    setPendingBrowserHandles([]);
    if (granted.length > 0) {
      const files = await extractFilesFromBrowserHandles(granted);
      await processImportedFiles(files, false);
    }
  };

  const handleToggleRoleTag = (storageGroupKey: string, tag: MangaRoleTag) => {
    setUserMetaMap((prev) => {
      const curr = prev[storageGroupKey] || { tags: [], note: '' };
      const exists = curr.tags.includes(tag);
      const nextTags = exists
        ? curr.tags.filter((t) => t !== tag)
        : [...curr.tags, tag];
      return {
        ...prev,
        [storageGroupKey]: { ...curr, tags: nextTags },
      };
    });
  };

  const handleUpdateNote = (storageGroupKey: string, note: string) => {
    setUserMetaMap((prev) => {
      const curr = prev[storageGroupKey] || { tags: [], note: '' };
      return {
        ...prev,
        [storageGroupKey]: { ...curr, note },
      };
    });
  };

  const handleToggleFeature = (feature: FeatureFilter) => {
    setActiveFeatures((prev) =>
      prev.includes(feature)
        ? prev.filter((item) => item !== feature)
        : [...prev, feature]
    );
  };

  const handleResetFilters = () => {
    setScriptScope('all');
    setSelectedCategory('all');
    setSelectedRoleTag('all');
    setActiveFeatures([]);
    setSearchQuery('');
    setOnlyCompleteSupport(false);
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = extractFilesFromFileList(e.target.files);
      await processImportedFiles(files);
      e.target.value = '';
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F7F7F5] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Hidden File & Folder Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".ttf,.otf,.woff,.woff2,.ttc"
        className="hidden"
        onChange={handleFileInputChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Left Sidebar */}
      <Sidebar
        collection={collection}
        onSelectCollection={setCollection}
        scriptScope={scriptScope}
        onSelectScriptScope={setScriptScope}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        selectedRoleTag={selectedRoleTag}
        onSelectRoleTag={setSelectedRoleTag}
        activeFeatures={activeFeatures}
        onToggleFeature={handleToggleFeature}
        counts={counts}
        onTriggerFileImport={() => void handleTriggerFileImport()}
        onTriggerFolderImport={() => void handleTriggerFolderImport()}
        hasBuiltinFonts={builtinFonts.length > 0}
        onClearBuiltinFonts={() => setBuiltinFonts([])}
        onRestoreBuiltinFonts={() =>
          setBuiltinFonts(createBuiltinStarterFonts())
        }
        onClearAllLocalFonts={handleClearAllLocalFonts}
        onResetAllFilters={handleResetFilters}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Center Main Workspace */}
      <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Top Studio Control Bar */}
        <header className="shrink-0 bg-[#F7F7F5] dark:bg-zinc-950 border-b border-zinc-200/80 dark:border-zinc-800 px-4 sm:px-6 py-3.5">
          <div className="flex flex-col xl:flex-row xl:items-stretch gap-3.5">
            {/* Left Column: Search + View/Sort Controls */}
            <div className="flex flex-col justify-between gap-2.5 xl:w-[300px] shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="打开侧边栏"
                  className="lg:hidden p-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
                >
                  <Menu className="w-4 h-4" />
                </button>

                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索字体名称、家族或文件名"
                    className="w-full pl-9 pr-8 py-2 text-xs rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="清空搜索"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-0.5 rounded-lg border border-zinc-200/90 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    title="网格视图"
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    title="列表视图"
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                        : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                <select
                  aria-label="排序方式"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="text-xs bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-lg px-2.5 py-1.5 text-zinc-600 dark:text-zinc-300 focus:outline-none cursor-pointer"
                >
                  <option value="name-asc">名称 A–Z</option>
                  <option value="name-desc">名称 Z–A</option>
                  <option value="styles-desc">样式数从多到少</option>
                  <option value="recent">最近导入优先</option>
                </select>
              </div>
            </div>

            {/* Right Column: Live Specimen Text Input + Direction & Size Controls */}
            <div className="flex-1 bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 flex flex-col justify-between gap-2">
              <div className="flex items-start gap-2">
                <textarea
                  rows={2}
                  value={previewText}
                  onChange={(e) => setPreviewText(e.target.value)}
                  placeholder="输入任意预览文字，支持中文、西文、数字与标点..."
                  className="w-full text-xs leading-relaxed bg-transparent text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 resize-none focus:outline-none"
                />
                {previewText !== PRESET_TEXTS.prose && (
                  <button
                    type="button"
                    onClick={() => setPreviewText(PRESET_TEXTS.prose)}
                    className="text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    重置文本
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-1.5 border-t border-zinc-100 dark:border-zinc-800/80 text-xs">
                {/* Text Presets & Missing Glyph Check */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        ['prose', '散文'],
                        ['mangaDialog', '漫画对白'],
                        ['mangaCheck', '符号体检'],
                        ['japanese', '日文标点'],
                        ['poetry', '诗词'],
                        ['latin', '英文'],
                        ['numbers', '数字'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPreviewText(PRESET_TEXTS[key])}
                        className={`px-2 py-0.5 rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          previewText === PRESET_TEXTS[key]
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                            : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <span className="text-zinc-200 dark:text-zinc-700">|</span>

                  <label className="flex items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer select-none whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={showMissingCheck}
                      onChange={(e) => {
                        setShowMissingCheck(e.target.checked);
                        if (!e.target.checked) setOnlyCompleteSupport(false);
                      }}
                      className="rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-100"
                    />
                    <span>检测缺字</span>
                  </label>

                  {showMissingCheck && (
                    <label className="flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 cursor-pointer select-none whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={onlyCompleteSupport}
                        onChange={(e) =>
                          setOnlyCompleteSupport(e.target.checked)
                        }
                        className="rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-100"
                      />
                      <span>隐藏缺字字体</span>
                    </label>
                  )}
                </div>

                {/* Writing Mode (Horizontal/Vertical), Symbol Pairing, Bubble/Stroke, Size Slider, Spacing, Theme */}
                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  {/* Horizontal vs Vertical Segmented Switch */}
                  <div className="flex items-center gap-0.5 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setWritingMode('horizontal')}
                      className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        writingMode === 'horizontal'
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <Rows2 className="w-3.5 h-3.5" />
                      <span>横排</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWritingMode('vertical')}
                      className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        writingMode === 'vertical'
                          ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      <span>竖排</span>
                    </button>
                  </div>

                  {writingMode === 'vertical' && (
                    <button
                      type="button"
                      onClick={() => setVerticalUpright((v) => !v)}
                      title="切换西文/数字在竖排时是否直立显示"
                      className={`px-2 py-1 rounded-md text-[11px] border transition-colors whitespace-nowrap cursor-pointer ${
                        verticalUpright
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900'
                      }`}
                    >
                      数字直立
                    </button>
                  )}

                  {/* Dual-Font Symbol Pairing Popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSymbolPopover((v) => !v);
                        setShowBubblePopover(false);
                        setShowSpacingPopover(false);
                      }}
                      className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                        symbolPairing.enabled
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100'
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>符号混搭</span>
                    </button>

                    {showSymbolPopover && (
                      <div className="absolute right-0 mt-2 w-72 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-xl z-30 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                            正文 + 符号双字体混搭
                          </span>
                          <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={symbolPairing.enabled}
                              onChange={(e) =>
                                setSymbolPairing((p) => ({
                                  ...p,
                                  enabled: e.target.checked,
                                }))
                              }
                              className="rounded accent-zinc-900 dark:accent-zinc-100"
                            />
                            <span>启用</span>
                          </label>
                        </div>

                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          启用后，标点、感叹号、数字与 ♡♪ 等符号将使用下方指定字体渲染，方便筛选配对组合。
                        </p>

                        <div className="space-y-1.5">
                          <label className="block text-[11px] text-zinc-500">
                            符号/数字专用字体
                          </label>
                          <select
                            value={symbolPairing.symbolFamilyId}
                            onChange={(e) =>
                              setSymbolPairing((p) => ({
                                ...p,
                                enabled: true,
                                symbolFamilyId: e.target.value,
                              }))
                            }
                            className="w-full text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-zinc-800 dark:text-zinc-200"
                          >
                            {allFonts.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.displayName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-zinc-500">
                            <span>符号字号比例</span>
                            <span className="font-mono tabular-nums">
                              {symbolPairing.scalePercent}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={70}
                            max={150}
                            step={5}
                            value={symbolPairing.scalePercent}
                            onChange={(e) =>
                              setSymbolPairing((p) => ({
                                ...p,
                                scalePercent: Number(e.target.value),
                              }))
                            }
                            className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-zinc-500">
                            <span>符号位置微调</span>
                            <span className="font-mono tabular-nums">
                              {symbolPairing.offsetEm.toFixed(2)}em
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-0.25}
                            max={0.25}
                            step={0.02}
                            value={symbolPairing.offsetEm}
                            onChange={(e) =>
                              setSymbolPairing((p) => ({
                                ...p,
                                offsetEm: Number(e.target.value),
                              }))
                            }
                            className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Speech Bubble & Stroke Popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowBubblePopover((v) => !v);
                        setShowSymbolPopover(false);
                        setShowSpacingPopover(false);
                      }}
                      className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                        mangaEffects.bubbleStyle !== 'none' ||
                        mangaEffects.strokeWidth > 0
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100'
                      }`}
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>气泡描边</span>
                    </button>

                    {showBubblePopover && (
                      <div className="absolute right-0 mt-2 w-68 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-xl z-30 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                            漫画气泡与描边模拟
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setMangaEffects({
                                bubbleStyle: 'none',
                                strokeWidth: 0,
                                strokeColor: 'white',
                              })
                            }
                            className="text-[11px] text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            关闭特效
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-[11px] text-zinc-500">
                            对白气泡框样式
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(
                              [
                                ['none', '普通卡片'],
                                ['oval', '椭圆对话'],
                                ['monologue', '黑底独白'],
                                ['shout', '呐喊爆框'],
                              ] as Array<[BubbleStyle, string]>
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() =>
                                  setMangaEffects((m) => ({
                                    ...m,
                                    bubbleStyle: key,
                                  }))
                                }
                                className={`py-1.5 px-2 rounded-md text-[11px] border transition-colors cursor-pointer ${
                                  mangaEffects.bubbleStyle === key
                                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex justify-between text-[11px] text-zinc-500">
                            <span>外轮廓描边（拟声词/压图）</span>
                            <span className="font-mono tabular-nums">
                              {mangaEffects.strokeWidth} px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={6}
                            step={0.5}
                            value={mangaEffects.strokeWidth}
                            onChange={(e) =>
                              setMangaEffects((m) => ({
                                ...m,
                                strokeWidth: Number(e.target.value),
                              }))
                            }
                            className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                          />
                        </div>

                        {mangaEffects.strokeWidth > 0 && (
                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="text-[11px] text-zinc-500">
                              描边颜色：
                            </span>
                            {(['white', 'black'] as const).map((clr) => (
                              <button
                                key={clr}
                                type="button"
                                onClick={() =>
                                  setMangaEffects((m) => ({
                                    ...m,
                                    strokeColor: clr,
                                  }))
                                }
                                className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                                  mangaEffects.strokeColor === clr
                                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                                }`}
                              >
                                {clr === 'white' ? '白描边' : '黑描边'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Font Size Slider */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-zinc-400 font-medium">
                      Aa
                    </span>
                    <input
                      type="range"
                      aria-label="预览字号"
                      min={16}
                      max={72}
                      value={fontSize}
                      onChange={(e) => setFontSize(Number(e.target.value))}
                      className="studio-slider w-20 sm:w-24 bg-zinc-200 dark:bg-zinc-700"
                    />
                    <span className="text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-300 w-9 text-right">
                      {fontSize} px
                    </span>
                  </div>

                  {/* Card Size & Spacing Popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSpacingPopover((v) => !v);
                        setShowSymbolPopover(false);
                        setShowBubblePopover(false);
                      }}
                      title="自定义卡片宽高、行高与字距"
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                        showSpacingPopover
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100'
                      }`}
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span className="font-mono tabular-nums">
                        {cardWidth}×{cardHeight}
                      </span>
                      <SlidersHorizontal className="w-3 h-3 opacity-70" />
                    </button>

                    {showSpacingPopover && (
                      <div className="absolute right-0 mt-2 w-72 p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-xl z-30 space-y-3.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                            预览框尺寸与排版
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setCardWidth(210);
                              setCardHeight(420);
                              setCardFixedWidth(false);
                              setLineHeight(1.6);
                              setLetterSpacing(0.02);
                            }}
                            className="text-[11px] text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            恢复默认
                          </button>
                        </div>

                        {/* Quick Aspect Ratio Presets */}
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { label: '修长竖版', w: 210, h: 420 },
                            { label: '均衡方卡', w: 270, h: 280 },
                            { label: '宽幅横版', w: 380, h: 220 },
                          ].map((preset) => {
                            const active =
                              cardWidth === preset.w && cardHeight === preset.h;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setCardWidth(preset.w);
                                  setCardHeight(preset.h);
                                }}
                                className={`py-1.5 px-2 rounded-md text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center text-[11px] text-zinc-500">
                            <span>卡片宽度</span>
                            <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                              {cardWidth} px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={160}
                            max={520}
                            step={10}
                            value={cardWidth}
                            onChange={(e) =>
                              setCardWidth(Number(e.target.value))
                            }
                            className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                          />
                          <label className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 cursor-pointer pt-0.5">
                            <input
                              type="checkbox"
                              checked={cardFixedWidth}
                              onChange={(e) =>
                                setCardFixedWidth(e.target.checked)
                              }
                              className="rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-100"
                            />
                            <span>锁定精确宽度（不随窗口拉伸）</span>
                          </label>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px] text-zinc-500">
                            <span>预览区高度</span>
                            <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                              {cardHeight} px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={180}
                            max={680}
                            step={10}
                            value={cardHeight}
                            onChange={(e) =>
                              setCardHeight(Number(e.target.value))
                            }
                            className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                          />
                        </div>

                        <div className="border-t border-zinc-100 dark:border-zinc-800 pt-2.5 space-y-2.5">
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-[11px] text-zinc-500">
                              <span>行高 (Line Height)</span>
                              <span className="font-mono tabular-nums">
                                {lineHeight.toFixed(2)}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={1.1}
                              max={2.4}
                              step={0.05}
                              value={lineHeight}
                              onChange={(e) =>
                                setLineHeight(Number(e.target.value))
                              }
                              className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex justify-between text-[11px] text-zinc-500">
                              <span>字距 (Letter Spacing)</span>
                              <span className="font-mono tabular-nums">
                                {letterSpacing.toFixed(2)}em
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-0.05}
                              max={0.25}
                              step={0.01}
                              value={letterSpacing}
                              onChange={(e) =>
                                setLetterSpacing(Number(e.target.value))
                              }
                              className="studio-slider w-full bg-zinc-200 dark:bg-zinc-700"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Theme Mode Toggle */}
                  <button
                    type="button"
                    onClick={() => setDarkMode((v) => !v)}
                    aria-label="切换明暗主题"
                    title="切换明暗主题"
                    className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <SunMoon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Scrollable Font Viewport */}
        <div className="flex-1 overflow-y-auto studio-scroll px-4 sm:px-6 py-5">
          {/* Import Status Banner */}
          {importNotice && (
            <div className="mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {importNotice.addedCount > 0 ? (
                    <>
                      已导入{' '}
                      <strong className="font-mono tabular-nums">
                        {importNotice.addedCount}
                      </strong>{' '}
                      个字体文件
                      {importNotice.skippedCount > 0 &&
                        `，忽略 ${importNotice.skippedCount} 个非字体文件`}
                      {importNotice.failedCount > 0 &&
                        `，${importNotice.failedCount} 个解析失败`}
                    </>
                  ) : (
                    `未在所选内容中发现支持的字体文件（支持 TTF / OTF / WOFF / WOFF2）`
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setImportNotice(null)}
                aria-label="关闭提示"
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Importing Loading Indicator */}
          {isImporting && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300">
              正在解析并加载本地字体文件...
            </div>
          )}

          {/* Browser Pending Path Restore Prompt */}
          {pendingBrowserHandles.length > 0 && (
            <div className="mb-4 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200 min-w-0">
                <FolderOpen className="w-4 h-4 text-zinc-500 shrink-0" />
                <span className="truncate">
                  已记住上次导入的{' '}
                  <strong className="font-mono tabular-nums">
                    {pendingBrowserHandles.length}
                  </strong>{' '}
                  个本地路径（未复制文件），点击即可从原位置重新读取
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRestoreBrowserHandles()}
                  className="px-2.5 py-1 rounded-md bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium cursor-pointer"
                >
                  恢复读取
                </button>
                <button
                  type="button"
                  onClick={() => setPendingBrowserHandles([])}
                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  忽略
                </button>
              </div>
            </div>
          )}

          {/* Compact Drop Prompt Strip when no local fonts have been added yet */}
          {localFonts.length === 0 && collection !== 'compare' && (
            <div className="mb-5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white/60 dark:bg-zinc-900/40 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    将字体文件或整个字体文件夹拖放到页面任意位置
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    支持 TTF、OTF、WOFF、WOFF2，仅记住原路径不复制文件，自动递归扫描并按家族归组
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTriggerFileImport()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>选择文件</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleTriggerFolderImport()}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>选择文件夹</span>
                </button>
              </div>
            </div>
          )}

          {/* Compare View or Font Grid/List */}
          {collection === 'compare' ? (
            <CompareView
              families={comparedFamilies}
              previewText={previewText}
              fontSize={fontSize}
              lineHeight={lineHeight}
              letterSpacing={letterSpacing}
              cardWidth={cardWidth}
              previewHeight={cardHeight}
              writingMode={writingMode}
              verticalUpright={verticalUpright}
              symbolPairing={resolvedSymbolPairing}
              mangaEffects={mangaEffects}
              onRemoveFromCompare={handleToggleCompare}
              onClearCompare={() => setCompareIds([])}
              onBackToAll={() => setCollection('all')}
            />
          ) : filteredFonts.length === 0 ? (
            <div className="py-20 px-6 text-center flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center text-zinc-500 mb-4">
                <FolderOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {collection === 'local' && localFonts.length === 0
                  ? '尚未导入本地字体'
                  : '没有符合当前筛选条件的字体'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 max-w-sm leading-relaxed">
                {collection === 'local' && localFonts.length === 0
                  ? '直接将磁盘上的字体文件或文件夹拖入窗口，或点击下方按钮导入。'
                  : '可以尝试清空搜索关键字或重置左侧的风格、文字范围筛选。'}
              </p>
              <div className="mt-5 flex items-center gap-2.5">
                {collection === 'local' && localFonts.length === 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleTriggerFileImport()}
                      className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                    >
                      导入字体文件
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTriggerFolderImport()}
                      className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                    >
                      导入文件夹
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      handleResetFilters();
                      setCollection('all');
                    }}
                    className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 cursor-pointer"
                  >
                    显示全部字体
                  </button>
                )}
              </div>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-3.5">
              {filteredFonts.map((family) => (
                <FontCard
                  key={family.id}
                  family={family}
                  previewText={previewText}
                  fontSize={fontSize}
                  lineHeight={lineHeight}
                  letterSpacing={letterSpacing}
                  previewHeight={cardHeight}
                  writingMode={writingMode}
                  verticalUpright={verticalUpright}
                  viewMode="list"
                  symbolPairing={resolvedSymbolPairing}
                  mangaEffects={mangaEffects}
                  userMeta={userMetaMap[family.storageGroupKey]}
                  isSelected={activeInspectorFamily?.id === family.id}
                  isFavorite={favorites.includes(family.id)}
                  isCompared={compareIds.includes(family.id)}
                  showMissingCheck={showMissingCheck}
                  onSelect={handleSelectFont}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleCompare={handleToggleCompare}
                  onRemoveLocal={handleRemoveLocal}
                />
              ))}
            </div>
          ) : (
            <div
              style={{
                gridTemplateColumns: cardFixedWidth
                  ? `repeat(auto-fill, minmax(min(100%, ${cardWidth}px), ${cardWidth}px))`
                  : `repeat(auto-fill, minmax(min(100%, ${cardWidth}px), 1fr))`,
              }}
              className="grid gap-3.5"
            >
              {filteredFonts.map((family) => (
                <FontCard
                  key={family.id}
                  family={family}
                  previewText={previewText}
                  fontSize={fontSize}
                  lineHeight={lineHeight}
                  letterSpacing={letterSpacing}
                  previewHeight={cardHeight}
                  writingMode={writingMode}
                  verticalUpright={verticalUpright}
                  viewMode="grid"
                  symbolPairing={resolvedSymbolPairing}
                  mangaEffects={mangaEffects}
                  userMeta={userMetaMap[family.storageGroupKey]}
                  isSelected={activeInspectorFamily?.id === family.id}
                  isFavorite={favorites.includes(family.id)}
                  isCompared={compareIds.includes(family.id)}
                  showMissingCheck={showMissingCheck}
                  onSelect={handleSelectFont}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleCompare={handleToggleCompare}
                  onRemoveLocal={handleRemoveLocal}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Right Inspector Drawer */}
      {activeInspectorFamily && (
        <div className="fixed inset-0 z-30 md:static md:inset-auto flex justify-end bg-black/25 md:bg-transparent">
          <div
            className="flex-1 md:hidden"
            onClick={() => setInspectorTarget(null)}
          />
          <InspectorPanel
            family={activeInspectorFamily}
            initialVariantId={inspectorTarget?.variantId}
            globalPreviewText={previewText}
            userMeta={userMetaMap[activeInspectorFamily.storageGroupKey]}
            symbolPairing={resolvedSymbolPairing}
            mangaEffects={mangaEffects}
            isFavorite={favorites.includes(activeInspectorFamily.id)}
            isCompared={compareIds.includes(activeInspectorFamily.id)}
            onClose={() => setInspectorTarget(null)}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onToggleRoleTag={handleToggleRoleTag}
            onUpdateNote={handleUpdateNote}
          />
        </div>
      )}

      {/* Full-Viewport Drag & Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-none">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border-2 border-dashed border-zinc-400 dark:border-zinc-500 p-10 text-center shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-900 dark:text-zinc-100 mb-4">
              <Upload className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              松开即可导入字体
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">
              支持单个或多个字体文件（TTF / OTF / WOFF / WOFF2），也支持直接拖入整个文件夹并自动扫描子目录
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
