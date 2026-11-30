<div align="center">

<img src="./docs/banner.svg" alt="字览 TypeFolio — 本地字体预览与竖排工作台" width="100%" />

<br />
<br />

# 字览 · TypeFolio

**专为中文排版、竖排书刊与漫画嵌字打造的本地字体预览工作台**

<p>
  <img src="https://img.shields.io/badge/React-19-09090B?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5%2F7-09090B?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-09090B?style=flat-square&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Desktop-Tauri_v2_%2F_Electron-09090B?style=flat-square&logo=tauri&logoColor=FFC131" alt="Tauri & Electron" />
  <img src="https://img.shields.io/badge/OpenType-opentype.js-09090B?style=flat-square" alt="opentype.js" />
</p>

<p>
  <a href="#核心亮点">核心亮点</a> ·
  <a href="#功能全景">功能全景</a> ·
  <a href="#零拷贝本地加载机制">零拷贝加载</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#github-actions-云端打包">云端编译</a> ·
  <a href="#项目结构">项目结构</a>
</p>

</div>

---

**字览（TypeFolio）** 是一款聚焦于 **本地海量字体快速预览**、**东亚竖排（Vertical-RL）精准校对** 与 **漫画嵌字挑选** 的跨端字体工作台。
无需反复安装字体到系统，拖入任意文件夹即可实时预览、筛选缺字、对比字形，并通过记忆本地路径实现零拷贝重载。

---

## 核心亮点

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🎋 专为中文竖排深度打磨</h3>
      <ul>
        <li><strong>原生竖排 &amp; 标点视觉居中</strong>：自动测量 <code>，。、：；！？</code> 等符号字框，列内横向居中并智能收紧上下空隙，避免简体标点偏角或行距空旷。</li>
        <li><strong>省略号与破折号自适应纠偏</strong>：支持检测字体原生 <code>vert / vrt2</code> 竖排替换表；对缺失竖排表的字体自动执行旋转与中心补偿。</li>
        <li><strong>直排 / 混合旋转切换</strong>：一键对比 <code>text-orientation: upright</code> 与 <code>mixed</code> 效果。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>💬 漫画嵌字与双字体混排</h3>
      <ul>
        <li><strong>正文 / 符号分字体配对</strong>：正文用书法/手写体，<code>！？……♡♪「」</code> 等符号自动切换至黑体或专属符号字体，支持独立缩放与偏移微调。</li>
        <li><strong>漫嵌特效模拟</strong>：内置 <strong>经典椭圆 / 呐喊尖刺 / 黑底独白</strong> 三种气泡框与可调黑/白外描边。</li>
        <li><strong>角色归类 &amp; 关键符号体检</strong>：支持按「日常对话 / 内心独白 / 吐槽卖萌 / 呐喊拟声 / 旁白字幕」打标并高亮缺失符号。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ 零拷贝本地字体记忆</h3>
      <ul>
        <li><strong>绝不重复拷贝字库体积</strong>：桌面端（Tauri / Electron）仅保存磁盘路径，浏览器端通过 <code>FileSystemHandle</code> 记忆引用，再次打开自动按原路径读取。</li>
        <li><strong>全格式递归扫描</strong>：支持拖拽整个字体目录，自动识别 <code>.ttf</code> <code>.otf</code> <code>.woff</code> <code>.woff2</code> <code>.ttc</code> 并按家族与字重聚合。</li>
        <li><strong>工作区记忆</strong>：示例文本、字号/行距/字距、视图尺寸、气泡描边及收藏备注均自动本地持久化。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🔍 对比视图与四维检视器</h3>
      <ul>
        <li><strong>并列居中对比模式</strong>：支持多款字体在保持卡片原比例的前提下并列居中展示，直观甄别细微笔画差异。</li>
        <li><strong>四大检视面板</strong>：自由试字台（支持对齐/字重切换）、排版样张海报（刊头/目录/环形卡片）、Unicode 字符集总览、OpenType 完整元数据解析。</li>
        <li><strong>缺字实时警报</strong>：根据当前预览句子即时标记缺失字形，支持「仅看完整支持当前文本」一键过滤。</li>
      </ul>
    </td>
  </tr>
</table>

---

## 功能全景

| 模块 | 主要能力 | 说明 |
| :--- | :--- | :--- |
| **字体导入与归档** | 文件 / 文件夹拖拽、递归扫描、同家族字重折叠 | 支持多字重切换（Regular / Medium / Bold / Italic 等） |
| **多维筛选栏** | 全部 / 本地 / 收藏 / 最近看过 / 对比集合 | 支持中文、西文、数字语种过滤与黑/宋/楷/仿宋/圆/手写等分类 |
| **排版微调工具栏** | 字号、行距、字距、卡片宽高与固定宽度开关 | 内置文学散文、漫画对白、嵌字体检、诗词、西文、数字等快捷语料 |
| **竖排标点引擎** | Canvas 实时墨迹框测算 + OpenType `vert` 检测 | 兼容纯西文字体回退混排场景，消除跨字体基线偏移 |
| **字体检视抽屉** | 试字台 / 排版样张 / 字符集 / 详细元数据 | 支持查看版权、设计师、PostScript 名、Glyph 数量与 UPM |
| **明暗双色主题** | 极简工作室浅色 / 暗夜深邃模式 | 全局适配，支持预览卡片独立反色与漫嵌背景模拟 |

---

## 零拷贝本地加载机制

> 动辄数 GB 的字体库无需重复写入应用缓存目录：

| 运行环境 | 路径 / 引用存储方式 | 再次启动行为 |
| :--- | :--- | :--- |
| **Tauri v2 桌面端** | 本地存储记录磁盘路径列表（`localStorage`） | 启动后通过 Rust 原生命令直接按原路径流式读取，零弹窗秒加载 |
| **Electron 桌面端** | 本地存储记录磁盘路径列表 | 启动后通过 IPC 主进程按原路径读取文件缓冲 |
| **现代浏览器 (Chromium)** | IndexedDB 仅存储 `FileSystemFileHandle` / `DirectoryHandle` 句柄 | 保留文件目录引用，重启后按需授权即可恢复预览（兼容单文件拖拽会话） |

---

## 快速开始

### 环境要求

- **Node.js** `22+`
- **Rust 工具链**（仅本地编译 Tauri `.exe` 时需要）

### 本地运行与构建

```bash
# 1. 安装依赖
npm install --legacy-peer-deps

# 2. 启动开发服务器 (默认端口 3000)
npm run dev

# 3. 类型检查与生产构建 (生成单文件 dist/index.html)
npm run lint
npm run build
```

---

## GitHub Actions 云端打包

仓库已预置三条自动化工作流，推送代码至 `main` / `master`、推送 `v*` 版本标签（自动生成 GitHub Release），或在 GitHub **Actions** 页面点击 **Run workflow** 即可免配置云端编译并下载成品：

| 工作流 | 配置文件 | 产物名称 | 特点 |
| :--- | :--- | :--- | :--- |
| **Tauri 轻量桌面版** | `.github/workflows/build-tauri.yml` | `TypeFolio-Tauri-Windows` | 基于系统 WebView2 + Rust，体积小巧、启动快，原生路径零拷贝读取 |
| **Electron 绿色版** | `.github/workflows/build-exe.yml` | `TypeFolio-Windows-EXE` | 内置 Chromium 渲染内核，绿色单文件 `.exe` 免安装即开即用 |
| **单文件离线网页版** | `.github/workflows/build.yml` | `TypeFolio-Standalone-HTML` | 打包为单一 `dist/index.html`，双击即可在任意浏览器离线使用 |

---

## 项目结构

```text
.
├── .github/workflows/          # 云端编译工作流 (Tauri / Electron / Standalone HTML)
├── docs/                       # README 展示图形资源
├── src/
│   ├── components/
│   │   ├── Sidebar.tsx         # 左侧收藏集、风格分类、漫嵌角色与特性筛选栏
│   │   ├── FontCard.tsx        # 字体预览卡片（横/竖排切换、缺字徽标、字重切换）
│   │   ├── CompareView.tsx     # 并列居中字体对比视图
│   │   ├── InspectorPanel.tsx  # 右侧四维检视抽屉（试字/样张/字符集/元数据）
│   │   └── SpecimenTextRenderer.tsx # 竖排标点居中、双字体配对与漫嵌气泡渲染器
│   ├── utils/
│   │   ├── fontLoader.ts       # opentype.js 解析、家族归并、内置示例库与缺失字形检测
│   │   ├── fontStorage.ts      # 零拷贝路径/句柄持久化管理
│   │   ├── nativeBridge.ts     # Tauri / Electron / 浏览器文件系统统一桥接层
│   │   └── verticalPunctMetrics.ts  # 竖排标点字框测算与旋转居中偏移算法
│   ├── types/font.ts           # 核心类型定义
│   ├── App.tsx                 # 主工作台状态与工具栏调度
│   └── index.css               # Tailwind v4 样式与竖排排版工具类
├── src-tauri/                  # Tauri v2 Rust 原生工程（目录拾取、递归扫描与读取）
├── electron-main.cjs           # Electron 主进程与 IPC 文件读取桥
├── electron-preload.cjs        # Electron 安全预加载桥接脚本
├── electron-builder.json       # Windows 绿色便携版打包配置
└── vite.config.ts              # Vite + vite-plugin-singlefile 构建配置
```

---

<div align="center">
  <sub>Made with precision typography in mind · <strong>字览 TypeFolio</strong></sub>
</div>
