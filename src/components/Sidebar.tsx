import React, { useState } from 'react';
import {
  BookOpen,
  Clock,
  FolderOpen,
  GitCompare,
  HardDrive,
  Plus,
  RotateCcw,
  Star,
  X,
} from 'lucide-react';
import type {
  CollectionFilter,
  FeatureFilter,
  FontStyleCategory,
  MangaRoleTag,
  ScriptScope,
} from '../types/font';
import { CATEGORY_LABELS, MANGA_ROLE_LABELS } from '../utils/fontLoader';

interface SidebarProps {
  collection: CollectionFilter;
  onSelectCollection: (c: CollectionFilter) => void;
  scriptScope: ScriptScope;
  onSelectScriptScope: (s: ScriptScope) => void;
  selectedCategory: FontStyleCategory | 'all';
  onSelectCategory: (cat: FontStyleCategory | 'all') => void;
  selectedRoleTag: MangaRoleTag | 'all';
  onSelectRoleTag: (tag: MangaRoleTag | 'all') => void;
  activeFeatures: FeatureFilter[];
  onToggleFeature: (f: FeatureFilter) => void;
  counts: {
    all: number;
    local: number;
    favorites: number;
    recent: number;
    compare: number;
    categories: Record<FontStyleCategory, number>;
    roles: Record<MangaRoleTag, number>;
    features: Record<FeatureFilter, number>;
  };
  onTriggerFileImport: () => void;
  onTriggerFolderImport: () => void;
  hasBuiltinFonts: boolean;
  onClearBuiltinFonts: () => void;
  onRestoreBuiltinFonts: () => void;
  onClearAllLocalFonts: () => void;
  onResetAllFilters: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const ORDERED_CATEGORIES: FontStyleCategory[] = [
  'heiti',
  'songti',
  'kaiti',
  'fangsong',
  'yuanti',
  'calligraphy',
  'display',
  'serif',
  'sans',
  'mono',
  'other',
];

const ORDERED_ROLES: MangaRoleTag[] = [
  'dialog',
  'monologue',
  'chibi',
  'sfx',
  'narration',
  'symbols',
];

export const Sidebar: React.FC<SidebarProps> = ({
  collection,
  onSelectCollection,
  scriptScope,
  onSelectScriptScope,
  selectedCategory,
  onSelectCategory,
  selectedRoleTag,
  onSelectRoleTag,
  activeFeatures,
  onToggleFeature,
  counts,
  onTriggerFileImport,
  onTriggerFolderImport,
  hasBuiltinFonts,
  onClearBuiltinFonts,
  onRestoreBuiltinFonts,
  onClearAllLocalFonts,
  onResetAllFilters,
  mobileOpen,
  onCloseMobile,
}) => {
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);

  const navItems: Array<{
    key: CollectionFilter;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    { key: 'all', label: '全部字体', count: counts.all, icon: <BookOpen className="w-4 h-4" /> },
    { key: 'local', label: '本地导入', count: counts.local, icon: <HardDrive className="w-4 h-4" /> },
    { key: 'favorites', label: '我的收藏', count: counts.favorites, icon: <Star className="w-4 h-4" /> },
    { key: 'recent', label: '最近看过', count: counts.recent, icon: <Clock className="w-4 h-4" /> },
    { key: 'compare', label: '字体对比', count: counts.compare, icon: <GitCompare className="w-4 h-4" /> },
  ];

  const scriptTabs: Array<{ key: ScriptScope; label: string }> = [
    { key: 'all', label: '全部' },
    { key: 'cjk', label: '中文' },
    { key: 'latin', label: '西文' },
    { key: 'numbers', label: '数字' },
  ];

  const featureItems: Array<{ key: FeatureFilter; label: string; count: number }> = [
    { key: 'vert', label: '支持竖排标点', count: counts.features.vert },
    { key: 'variable', label: '可变字体', count: counts.features.variable },
    { key: 'multi-style', label: '多样式家族', count: counts.features['multi-style'] },
    { key: 'monospace', label: '等宽字符', count: counts.features.monospace },
  ];

  const hasActiveSubFilters =
    scriptScope !== 'all' ||
    selectedCategory !== 'all' ||
    selectedRoleTag !== 'all' ||
    activeFeatures.length > 0;

  const content = (
    <aside className="flex flex-col h-full w-[248px] shrink-0 bg-[#FBFBF9] dark:bg-zinc-900 border-r border-zinc-200/80 dark:border-zinc-800 select-none">
      {/* Wordmark Header */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <div className="flex items-baseline gap-2 whitespace-nowrap">
          <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            字览
          </span>
          <span className="text-xs font-medium tracking-wide text-zinc-400 dark:text-zinc-500">
            TypeFolio
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="关闭侧边栏"
          className="lg:hidden p-1.5 rounded-md text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Import Actions */}
      <div className="px-4 pb-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onTriggerFileImport}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>导入文件</span>
        </button>
        <button
          type="button"
          onClick={onTriggerFolderImport}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700 dark:hover:bg-zinc-700/80 transition-colors whitespace-nowrap cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
          <span>导入文件夹</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-3 pb-6 space-y-6">
        {/* Collections */}
        <nav aria-label="字体集合" className="space-y-0.5">
          {navItems.map((item) => {
            const active = collection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelectCollection(item.key);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-900/6 dark:bg-zinc-100/10 text-zinc-900 dark:text-zinc-50 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <span className={active ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400 dark:text-zinc-500'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </span>
                <span className="text-xs font-mono tabular-nums text-zinc-400 dark:text-zinc-500">
                  {item.count}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-zinc-200/70 dark:border-zinc-800/80" />

        {/* Script Scope */}
        <div className="px-1 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              文字范围
            </span>
            {hasActiveSubFilters && (
              <button
                type="button"
                onClick={onResetAllFilters}
                className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>重置</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-200/60 dark:bg-zinc-800/80">
            {scriptTabs.map((tab) => {
              const active = scriptScope === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onSelectScriptScope(tab.key)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-50 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Style Categories */}
        <div className="px-1 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              字体风格
            </span>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectCategory('all')}
                className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
              >
                全部
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {ORDERED_CATEGORIES.map((cat) => {
              const count = counts.categories[cat] || 0;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onSelectCategory(active ? 'all' : cat)}
                  disabled={count === 0 && !active}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors text-left cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <span className="truncate">{CATEGORY_LABELS[cat]}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ml-1 shrink-0 ${
                      active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Manga Role Tags */}
        <div className="px-1 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              嵌字用途
            </span>
            {selectedRoleTag !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectRoleTag('all')}
                className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
              >
                全部
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {ORDERED_ROLES.map((role) => {
              const count = counts.roles[role] || 0;
              const active = selectedRoleTag === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => onSelectRoleTag(active ? 'all' : role)}
                  disabled={count === 0 && !active}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors text-left cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <span className="truncate">{MANGA_ROLE_LABELS[role]}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ml-1 shrink-0 ${
                      active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Features */}
        <div className="px-1 space-y-2">
          <span className="block px-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
            字体特征
          </span>
          <div className="space-y-1">
            {featureItems.map((feat) => {
              const active = activeFeatures.includes(feat.key);
              return (
                <button
                  key={feat.key}
                  type="button"
                  onClick={() => onToggleFeature(feat.key)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-900/8 dark:bg-zinc-100/12 text-zinc-900 dark:text-zinc-100 font-medium'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <span>{feat.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-zinc-400 dark:text-zinc-500">
                    {feat.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Builtin Toggle & Local Cache Clear */}
      <div className="px-4 py-3 border-t border-zinc-200/80 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between gap-2">
        {counts.local > 0 ? (
          confirmClearLocal ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllLocalFonts();
                  setConfirmClearLocal(false);
                }}
                className="text-red-600 dark:text-red-400 font-medium underline underline-offset-2 cursor-pointer"
              >
                确认清除路径
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearLocal(false)}
                className="hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearLocal(true)}
              className="hover:text-red-600 dark:hover:text-red-400 underline underline-offset-2 cursor-pointer"
            >
              清除路径记录
            </button>
          )
        ) : (
          <span>支持拖放文件/文件夹</span>
        )}
        {hasBuiltinFonts ? (
          <button
            type="button"
            onClick={onClearBuiltinFonts}
            className="hover:text-zinc-900 dark:hover:text-zinc-200 underline underline-offset-2 cursor-pointer shrink-0"
          >
            隐藏示例
          </button>
        ) : (
          <button
            type="button"
            onClick={onRestoreBuiltinFonts}
            className="hover:text-zinc-900 dark:hover:text-zinc-200 underline underline-offset-2 cursor-pointer shrink-0"
          >
            恢复示例
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full">{content}</div>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
};
