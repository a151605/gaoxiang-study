# process-flow.html 页面分区索引（实施步骤 · 并行与串行）

主文件：[process-flow.html](file:///E:/AiSystem/高项/process-flow.html)（结构 + 内联样式 + 内联脚本全在本文件内）
共享文件：[styles.css](file:///E:/AiSystem/高项/styles.css)、[app.js](file:///E:/AiSystem/高项/app.js)

行号基于 2026-12-02 版本（整体美化改版后：页面横幅 + 阶段卡片化 + SideAreas 两列组/两列子过程）；若已漂移，请用「锚点文本」grep 重新定位。

---

## 一、布局分区（按页面视觉区域）

### 1. 顶部导航栏（TopBar）
- **代码位置**：[process-flow.html#L210-L238](file:///E:/AiSystem/高项/process-flow.html#L210-L238)（HTML）
- **样式**：[styles.css#L72-L138](file:///E:/AiSystem/高项/styles.css#L72-L138)
- **锚点文本**：`<header class="app-topbar">` / `十大领域 · 五大过程组 · 49 个过程`
- **说明**：品牌「高项学习」+ 五个页面入口（首页/全景流程/实施步骤/知识点详解/十大管理定义）+ 右侧标签。当前页高亮由 `data-nav="flow"` 与 `<body data-page="flow">` 匹配实现（[app.js#L5-L13](file:///E:/AiSystem/高项/app.js)）。
- **修改指引**：改导航项文字/链接 → 本文件 L210-L238，且**必须同步其余 5 个 HTML 页面的同款 header**；改样式 → styles.css。

### 2. 左侧悬浮列（SideCol）
- **代码位置**：[process-flow.html#L242-L267](file:///E:/AiSystem/高项/process-flow.html#L242-L267)（HTML）
- **样式**：[process-flow.html#L13-L48](file:///E:/AiSystem/高项/process-flow.html#L13-L48)（.side-col/.side-menu/.side-areas/.sm-*/.sa-*）；宽度 `width: 480px`（L15）
- **响应式**：宽屏正文让位 [L61-L63](file:///E:/AiSystem/高项/process-flow.html#L61-L63)（`padding-left: 512px`）；窄屏降级横条 [L65-L71](file:///E:/AiSystem/高项/process-flow.html#L65-L71)
- **锚点文本**：`class="side-col"` / `aria-label="页面导航"`
- **说明**：固定悬浮列，内含下面两个子分区（3、4）。`.side-areas` 自带细滚动条样式（L47-L48）。

### 3. 页面导航菜单（五阶段锚点）
- **代码位置**：[process-flow.html#L244-L252](file:///E:/AiSystem/高项/process-flow.html#L244-L252)
- **样式**：[L22-L34](file:///E:/AiSystem/高项/process-flow.html#L22-L34)（.sm-nav 横向 flex-wrap 胶囊链接，active 为实心蓝底白字）
- **滚动高亮脚本**：[L620-L633](file:///E:/AiSystem/高项/process-flow.html#L620-L633)（IntersectionObserver scroll-spy）
- **锚点文本**：`① 启动`、`href="#s1"` … `href="#s5"`
- **说明**：五个链接锚点 #s1–#s5 分别跳转下方 6–10 号分区；增删阶段需同步改锚点与 scroll-spy 观察目标（自动按 `section.stage` 观察，无需改脚本）。

### 4. 十大领域子过程清单（SideAreas）
- **代码位置**：[process-flow.html#L254-L266](file:///E:/AiSystem/高项/process-flow.html#L254-L266)
- **样式**：[L35-L48](file:///E:/AiSystem/高项/process-flow.html#L35-L48)（.sa-group/.sa-title/.sa-items/.sa-item）；`.side-areas` 本身为两列 grid（L23），组标题 `.sm-title` 跨两列（L24）
- **锚点文本**：`aria-label="十大领域 · 子过程"` / `class="sa-item"`
- **说明**：10 个 `.sa-group`（整合7/范围6/进度6/成本4/质量3/资源6/沟通3/风险7/采购3/干系人4），色块化展示：**一行两个领域组**（.side-areas 两列 grid + align-items:start），每组外层为领域浅色底 + 领域色描边方框（背景 `var(--kcbg)`、边框 `var(--kc)`），内部子过程 `.sa-item` 为 **grid 一行两个** 的白色长条（领域色左边框、11px 字号）。领域色由组上的 `k-int`…`k-stk` 快捷类提供（见 17）。
- **修改指引**：增删子过程 → 在对应 `.sa-items` 内加/删 `<span class="sa-item">…</span>`，并同步 `.cnt` 计数；改每行列数 → L42 的 `repeat(2, 1fr)`；改外观 → L35-L48。

### 5. 正文容器（ContentInner）
- **代码位置**：[process-flow.html#L269](file:///E:/AiSystem/高项/process-flow.html#L269) 起、[L615](file:///E:/AiSystem/高项/process-flow.html#L615) 止
- **样式**：[styles.css#L145-L149](file:///E:/AiSystem/高项/styles.css#L145-L149)
- **锚点文本**：`<div class="content-inner">`
- **说明**：包裹页面横幅（PageHero，L271-L283）与 6–12 号全部阶段区块、页脚。
- **页面横幅（PageHero）**：HTML [L271-L283](file:///E:/AiSystem/高项/process-flow.html#L271-L283)（渐变横幅：徽章 + h1 标题 + 导语 + 5 个统计胶囊）；样式 [L73-L85](file:///E:/AiSystem/高项/process-flow.html#L73-L85)（.page-hero/.hero-badge/.hero-stats，蓝→紫→青 120° 渐变）。锚点文本：`class="page-hero"` / `PMI《PMBOK 指南》第 6 版`。

---

## 二、阶段内容分区（正文各 section）

> 五个阶段与悖论/总览区块均为卡片化 `.stage`（样式 [L87-L91](file:///E:/AiSystem/高项/process-flow.html#L87-L91)：白底 + 边框 + 16px 圆角 + 阴影）。

### 6. 启动阶段区块（Stage-Initiating，id=s1）
- **代码位置**：[process-flow.html#L285-L311](file:///E:/AiSystem/高项/process-flow.html#L285-L311)
- **锚点文本**：`<section class="stage" id="s1">` / `INITIATING · 2 个过程`
- **内部结构**：
  - 阶段头（编号1+标题+说明）：L286-L292
  - 并行带「制定项目章程 ∥ 识别干系人」：L293-L308（两张 pcard：章程 L296-L300、识别干系人 L301-L305）
  - 互为输入注释 para-note：L307
  - 下箭头 flow-down：L309

### 7. 规划阶段区块（Stage-Planning，id=s2）
- **代码位置**：[process-flow.html#L313-L427](file:///E:/AiSystem/高项/process-flow.html#L313-L427)
- **锚点文本**：`id="s2"` / `PLANNING · 24 个过程`
- **内部结构**：
  - 阶段头：L314-L320
  - **2.0 计划初稿卡**（枢纽徽章）：L322-L328
  - **2.1 并行带六泳道**：L330-L412
    - 范围链（规划范围→收集需求→定义范围→创建WBS）：L334-L345
    - 进度链（规划进度→定义活动→排列顺序→估算持续→制定进度）：L347-L360
    - 成本链（规划成本→估算成本→制定预算）：L362-L371
    - 风险链（规划风险→识别→定性→定量(可选)→应对）：L373-L386
    - 资源链（规划资源→估算资源）：L388-L395
    - 质量/沟通/采购/干系人 单点规划：L397-L408
    - 泳道总结 para-note：L411
  - **2.2 汇聚成完整计划**：L414-L420
  - 渐进明细提示条（callout warn）：L422-L425

### 8. 执行阶段区块（Stage-Executing，id=s3）
- **代码位置**：[process-flow.html#L430-L455](file:///E:/AiSystem/高项/process-flow.html#L430-L455)
- **锚点文本**：`id="s3"` / `EXECUTING · 10 个过程`
- **说明**：10 张 pcard 的 grid3（L440-L451），「指导与管理项目工作」带枢纽徽章 L441；内部小串行注释（获取→建设→管理团队）L452。

### 9. 监控过程组区块（Stage-Monitoring，id=s4）
- **代码位置**：[process-flow.html#L458-L489](file:///E:/AiSystem/高项/process-flow.html#L458-L489)
- **锚点文本**：`id="s4"` / `MONITORING &amp; CONTROLLING · 12 个过程`
- **说明**：数据→信息→报告→变更控制串行提示条 L466-L469；12 张监控 pcard L472-L485（「实施整体变更控制」带总闸门徽章 L474）；控制质量→确认范围注释 L486。

### 10. 收尾阶段区块（Stage-Closing，id=s5）
- **代码位置**：[process-flow.html#L492-L505](file:///E:/AiSystem/高项/process-flow.html#L492-L505)
- **锚点文本**：`id="s5"` / `CLOSING · 1 个过程`
- **说明**：单卡「结束项目或阶段」L500-L504。

### 11. 依赖悖论专区（ParadoxZone，id=s6）
- **代码位置**：[process-flow.html#L508-L557](file:///E:/AiSystem/高项/process-flow.html#L508-L557)
- **样式**：[L178-L186](file:///E:/AiSystem/高项/process-flow.html#L178-L186)（.paradox/.px）
- **锚点文本**：`id="s6"` / `先有鸡还是先有蛋`
- **说明**：7 张悖论卡 `.px`（①计划↔子计划 L517-L521、②进度↔资源 L522-L526、③基准↔风险应对 L527-L531、④需求↔范围 L532-L536、⑤采购↔范围 L537-L541、⑥变更控制↔基准 L542-L546、⑦质量↔范围↔交付 L547-L551）+ 共同规律卡 L552-L555。

### 12. 并行/串行总览表（SummaryTable，id=s7）
- **代码位置**：[process-flow.html#L560-L609](file:///E:/AiSystem/高项/process-flow.html#L560-L609)
- **样式**：[L189-L198](file:///E:/AiSystem/高项/process-flow.html#L189-L198)（.table-wrap/table/td .tag，含斑马纹 `tbody tr:nth-child(even)`）
- **锚点文本**：`id="s7"` / `并行 / 串行总览表`
- **说明**：五行表（启动/规划/执行/监控/收尾 × 过程数/结构特征/串行链/并行块）L572-L601；一句话记忆法 callout L605-L608。

### 13. 页脚（PageFoot）
- **代码位置**：[process-flow.html#L611-L613](file:///E:/AiSystem/高项/process-flow.html#L611-L613)
- **样式**：[L200](file:///E:/AiSystem/高项/process-flow.html#L200)
- **锚点文本**：`class="page-foot"` / `依据：PMI《项目管理知识体系指南`

---

## 三、可复用组件分区（跨阶段通用）

### 14. 过程卡片（Pcard）
- **样式**：[process-flow.html#L119-L138](file:///E:/AiSystem/高项/process-flow.html#L119-L138)（.pcard/.pname/.area/.out/.dep/.loopdep/.optional/.badge-opt/.badge-hub）
- **交互态样式**：[L53-L58](file:///E:/AiSystem/高项/process-flow.html#L53-L58)（悬停上浮 `.pcard:hover` + 高亮态 .hl-self/.hl-up/.hl-down/.dim）
- **锚点文本**：`class="pcard k-xxx"`；内部固定结构 `.pname`（名称+领域徽章）→ `.out`（输出）→ `.dep`（琥珀色依赖）/`.loopdep`（紫色回写）
- **修改指引**：改卡片外观 → L119-L138；改某张卡内容 → 到对应阶段分区（6–10）内找该卡行号。

### 15. 并行带（ParaBand）
- **样式**：[process-flow.html#L108-L116](file:///E:/AiSystem/高项/process-flow.html#L108-L116)（虚线琥珀框 + .band-label 悬浮标签 + .para-note 底部注释）
- **锚点文本**：`class="para-band"` / `class="band-label"`

### 16. 串行链与网格（Chain / Grid / Lanes）
- **样式**：[process-flow.html#L141-L152](file:///E:/AiSystem/高项/process-flow.html#L141-L152)（.chain .link ↓箭头、.grid2/.grid3、.lanes/.lane；泳道带领域色渐入底 L149）
- **锚点文本**：`class="chain"` / `class="lanes"`

### 17. 领域色快捷类（AreaColorClasses）
- **快捷类定义**：[process-flow.html#L155-L164](file:///E:/AiSystem/高项/process-flow.html#L155-L164)（.k-int/.k-scope/.k-sch/.k-cost/.k-qual/.k-res/.k-comm/.k-risk/.k-proc/.k-stk）
- **色值源头**：[styles.css#L26-L46](file:///E:/AiSystem/高项/styles.css#L26-L46)（--c-integration 等）
- **修改指引**：全站领域色 → 改 styles.css 变量；只改本页卡片左边框、SideAreas 组框/长条配色、泳道底色等 → 改 L155-L164。

### 18. 阶段区块头与下箭头（StageHead / FlowDown）
- **样式**：[process-flow.html#L92-L105](file:///E:/AiSystem/高项/process-flow.html#L92-L105)（.stage-head/.stage-num 渐变编号块/.pg-tag 过程组徽章/.flow-down）
- **锚点文本**：`class="stage-head"` / `class="stage-num"`

### 19. 提示条（Callout）
- **样式**：[process-flow.html#L167-L175](file:///E:/AiSystem/高项/process-flow.html#L167-L175)（.callout / .warn / .loop / mark.key）
- **实例**：渐进明细 L422-L425、监控串行链 L466-L469、记忆法 L605-L608

---

## 四、交互脚本分区

### 20. 全局波次表（WaveMap）
- **代码位置**：[process-flow.html#L638-L662](file:///E:/AiSystem/高项/process-flow.html#L638-L662)（WAVES 对象：49 过程 → W1–W20）
- **徽章样式**：[L52](file:///E:/AiSystem/高项/process-flow.html#L52)（.wave-badge）
- **锚点文本**：`var WAVES = {` / `'制定项目章程':1`
- **说明**：卡片右上角 W1…W20 徽章由此表生成（匹配逻辑 L699-L719：按 `.pname` 文本去空格匹配键名）。新增过程卡须同时加入 WAVES，否则不显示徽章。

### 21. 依赖边表（EdgeMap）
- **代码位置**：[process-flow.html#L664-L697](file:///E:/AiSystem/高项/process-flow.html#L664-L697)（EDGES 数组：`[前置, 后续]` 约 70 条）
- **锚点文本**：`var EDGES = [`
- **说明**：悬停/点击卡片高亮上下游依赖链（传递闭包 L721-L749，事件绑定 L753-L763）。改依赖关系只动此数组。

### 22. 滚动高亮脚本（ScrollSpy）
- **代码位置**：[process-flow.html#L620-L633](file:///E:/AiSystem/高项/process-flow.html#L620-L633)
- **锚点文本**：`悬浮菜单滚动高亮`

### 23. 悬停高亮引擎（HighlightEngine）
- **代码位置**：[process-flow.html#L699-L764](file:///E:/AiSystem/高项/process-flow.html#L699-L764)
- **锚点文本**：`全局波次 + 悬停高亮上下游依赖链`
