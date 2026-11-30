# Design Contract · 高项学习网站

## Style Tier & Aesthetic Direction
- **style**: minimal-light
- **aesthetic**: educational / clean / structured
- **tone keywords**: calm / professional / information-dense but organized

## Design Tokens

### Colors
```css
/* Primary palette */
--color-primary: #3b82f6;
--color-primary-hover: #2563eb;
--color-primary-bg: #eff6ff;

/* Neutral palette */
--color-bg: #f7f8fa;
--color-surface: #ffffff;
--color-border: #e5e7eb;
--color-text: #1f2937;
--color-text-secondary: #6b7280;

/* Knowledge area colors (from existing demo.html) */
--c-integration: #8b5cf6;
--c-scope: #3b82f6;
--c-schedule: #06b6d4;
--c-cost: #10b981;
--c-quality: #f59e0b;
--c-resource: #ec4899;
--c-comm: #eab308;
--c-risk: #ef4444;
--c-procurement: #a16207;
--c-stakeholder: #64748b;
```

### Typography
```css
font.display: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif
font.body: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif
font.scale: 12 / 13 / 14 / 16 / 18 / 24 / 32 (px)
```

### Spacing & Layout
```css
radius.sm: 6px
radius.md: 10px
radius.lg: 16px

shadow.sm: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)
shadow.md: 0 4px 10px rgba(0,0,0,0.06)
shadow.lg: 0 10px 30px rgba(0,0,0,0.12)

spacing.unit: 4px base (4/8/12/16/20/24/32/48)

layout.max-width: 1400px
layout.sidebar-width: 240px
```

### Icons
- **library**: Lucide (inline SVG)
- **size**: 16 / 20 / 24
- **stroke**: 1.5~2
- **color**: currentColor

## Component Spec

### Button
- **primary**: bg #3b82f6, text #fff, radius 8px, padding 8px 16px
- **secondary**: bg #f1f3f5, text #1f2937, radius 8px, padding 8px 16px
- **hover**: darken 5%, subtle shadow
- **active**: darken 10%, scale 0.98

### Card
- **default**: bg #fff, border 1px #e5e7eb, radius 10px, shadow sm
- **hover**: border #d1d5db, shadow md, translateY(-1px)

### Nav Sidebar
- **width**: 240px fixed
- **bg**: #fff with border-right
- **item**: padding 10px 16px, radius 8px
- **item hover**: bg #f9fafb
- **item active**: bg #eff6ff, text #3b82f6, font-weight 600

### Badge/Tag
- **size**: font 11px, padding 2px 9px, radius 99px
- **variant**: knowledge area color bg with darker text

## App Shell + Canonical Nav

### Shell Structure
```html
<body data-page="page-name">
  <header class="app-topbar">
    <a class="nav-brand" href="index.html">
      <span class="brand-mark">高</span>
      <strong>高项学习</strong>
    </a>
    <nav class="nav-menu">
      <a href="index.html" data-nav="home" class="nav-item"><svg>...</svg> 首页</a>
      <a href="panorama.html" data-nav="panorama" class="nav-item"><svg>...</svg> 全景流程</a>
      <a href="knowledge.html" data-nav="knowledge" class="nav-item"><svg>...</svg> 知识点详解</a>
    </nav>
    <span class="topbar-tag">十大领域 · 五大过程组 · 49 个过程</span>
  </header>
  <main class="app-content">
    <!-- page-specific content -->
  </main>
</body>
```

### CSS Positioning
```css
.app-topbar {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 28px;
  height: 56px;
  padding: 0 24px;
  background: rgba(255,255,255,0.92);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}

.app-content {
  min-height: calc(100vh - 56px);
  background: var(--bg);
}
```

### Active State Rule
- Single mechanism: `.active` class on `<a data-nav>` matching `body[data-page]`
- Set via JS: `app.js` reads `document.body.dataset.page` and adds `.active`

## Page List

| Page | Responsibility | Key Components | Navigation |
|------|---------------|----------------|------------|
| **index.html** | 首页/总览 + 风格指南 | Hero, Track Cards, Style Guide | → panorama, → knowledge |
| **panorama.html** | 板块一：DAG 流程图 + 30 步播放动画（参考 protocol-explorer 交互模型） | Flow Canvas, PG Indicator, Playback Controls, Left Step Log, Step ITTO Modal | → knowledge-detail |
| **knowledge.html** | 知识点列表 | Knowledge Area Cards | → knowledge-detail |
| **knowledge-detail.html** | 知识点详情 | Area Banner, Process Cards | → panorama, → knowledge |

## Flow Data Schema（flow-data.js，板块一唯一叙事源）

```js
STEPS = [{
  id, pg, title,
  processes: [过程id],   // 引用 data.js；30 步合计覆盖 49 过程（26 单过程步 + 4 复合步）
  actor,                 // 谁执行
  situation,             // 解决什么情况
  outputs | null,        // null = 自动并集过程 outputs
  deps: [步骤id],        // DAG 边（主线简化）
  parallel, optional,    // 并行分支 / 可裁剪
  col, row               // 逻辑网格坐标（LAYOUT 换算像素）
}]
LOOPS = [{ from:'s29', to:'s18', label }]  // 变更回环虚线边
LAYOUT = { nodeW, nodeH, colX[], rowY, rowPitch, band{x,y,w,h}, canvasW, canvasH }
```

- 监控带：s28/s29 定位在 LAYOUT.band 内（与执行并行），非网格坐标
- 播放引擎：setTimeout 递归调度，1× = 2400ms/步；节点三态 locked/done/active；边 flowing dash 动画；详情面板/日志表/过程组指示条同步；键盘 Space/←/→/Home；<900px 降级为纵向步骤卡片流
- 相关文件：flow-data.js（数据）、flow.js（引擎）、flow.css（画布样式）

## Mock Schema

### Process (from demo.html)
```js
{
  id: "4.1",
  name: "制定项目章程",
  area: "integration",
  areaName: "整合管理",
  processGroup: "启动",
  description: "...",
  inputs: [...],
  tools: [...],
  outputs: [...]
}
```

### Knowledge Area
```js
{
  id: "integration",
  name: "整合管理",
  color: "#8b5cf6",
  processCount: 7,
  description: "...",
  processes: [...]
}
```
