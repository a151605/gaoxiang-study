/* ═══════════════════════════════════════════════════
   全景图流程数据（矩阵布局）
   ───────────────────────────────────────────────────
   布局逻辑：
   · 列（横向）= 十大管理领域，每个领域的子过程归到同一列
   · 横带框（纵向）= 五大过程组，框选该过程组下的全部子过程
   · 每个过程组框内，各领域的子过程按调用顺序自上而下堆叠
   · 节点角标 = 全局调用顺序序号（49 个过程全覆盖）
   连线溯源逻辑：
   · 选中某过程 → 取其全部输入文件 → 找到所有"输出该文件"的过程
     → 同名不同义的文件（见 SENSE_EXTERNAL）不按名称回溯，改按外部输入处理
     → 低频文件每个来源过程连一条领域色线，标注"序号·输入文件名"
     → 高频文件（产出者 > 4，如"变更请求"）不画线，来源虚线标记 + 面板聚合
   文件检索：按输入 / 输出文件名（部分匹配）高亮命中的子过程，不画连线
   ═══════════════════════════════════════════════════ */

const PROCESS_GROUPS_ORDER = ['启动', '规划', '执行', '监控', '收尾'];

/* 全局调用顺序：49 个过程按项目实际推进先后排列（仅用于编号与左侧清单） */
const CALL_ORDER = [
  // ── 启动 ──
  'p1',  'p46',
  // ── 规划：9 个领域规划子过程 ──
  'p8',  'p14', 'p20', 'p24', 'p27', 'p33', 'p36', 'p43', 'p47',
  // ── 规划：范围细化 ──
  'p9',  'p10', 'p11',
  // ── 规划：进度细化 ──
  'p15', 'p16', 'p28', 'p17', 'p18',
  // ── 规划：成本细化 ──
  'p21', 'p22',
  // ── 规划：风险细化 ──
  'p37', 'p38', 'p39', 'p40',
  // ── 规划：整合 ──
  'p2',
  // ── 执行 ──
  'p29', 'p3',  'p30', 'p31', 'p25', 'p34', 'p48', 'p44', 'p41', 'p4',
  // ── 监控 ──
  'p5',  'p13', 'p19', 'p23', 'p26', 'p12', 'p32', 'p35', 'p42', 'p45', 'p49', 'p6',
  // ── 收尾 ──
  'p7'
];

// 过程 id → 调用序号（0 起）
const CALL_RANK = Object.fromEntries(CALL_ORDER.map((pid, i) => [pid, i]));

// 十大领域列顺序（与 data.js DOMAINS 一致）
const DOMAIN_COLS = DOMAINS.map(d => d.id);
const domainColIndex = Object.fromEntries(DOMAIN_COLS.map((d, i) => [d, i]));

/* ───────────────────────────────────────────────────
   布局常量：列 = 领域，横带框 = 过程组
   ─────────────────────────────────────────────────── */
const LAYOUT = (() => {
  const nodeW = 170, nodeH = 42, rowPitch = 70;
  const colX = [30, 270, 510, 750, 990, 1230, 1470, 1710, 1950, 2190];
  const headerY = 14, headerH = 36;
  const bodyY = headerY + headerH + 18;
  const bandPadTop = 46, bandPadBottom = 24, bandGap = 40;

  // 每个过程组框的高度 = 该组内"最多子过程的领域格"决定
  const bands = [];
  let y = bodyY;
  PROCESS_GROUPS_ORDER.forEach(pg => {
    const maxCount = Math.max(1, ...DOMAINS.map(d => cellIndex[`${d.id}__${pg}`].length));
    const h = bandPadTop + maxCount * nodeH + (maxCount - 1) * (rowPitch - nodeH) + bandPadBottom;
    bands.push({ pg, top: y, h });
    y += h + bandGap;
  });

  return {
    nodeW, nodeH, rowPitch, colX, headerY, headerH, bodyY, bands,
    bandPadTop,
    canvasW: 2390,
    canvasH: y - bandGap + 20
  };
})();

/* 节点定位：所在领域列 x；所在过程组框内按调用顺序自上而下堆叠 */
function computePositions() {
  const pos = {};
  LAYOUT.bands.forEach(band => {
    DOMAINS.forEach((d, col) => {
      const cell = cellIndex[`${d.id}__${band.pg}`]
        .slice()
        .sort((a, b) => CALL_RANK[a.id] - CALL_RANK[b.id]);
      cell.forEach((p, i) => {
        pos[p.id] = {
          x: LAYOUT.colX[col],
          y: band.top + LAYOUT.bandPadTop + i * LAYOUT.rowPitch,
          w: LAYOUT.nodeW,
          h: LAYOUT.nodeH,
          col,
          band: band.pg
        };
      });
    });
  });
  return pos;
}

const POS = computePositions();

/* ───────────────────────────────────────────────────
   过程级输入溯源（按输入文件匹配产出过程，同名不同义除外）
   ─────────────────────────────────────────────────── */
// 输出文件 → 产出该文件的全部过程 id 列表
const OUTPUT_PRODUCERS = {};
PROCESSES.forEach(p => {
  (p.outputs || []).forEach(o => {
    (OUTPUT_PRODUCERS[o] = OUTPUT_PRODUCERS[o] || []).push(p.id);
  });
});

/* 同名不同义：某过程的输入文件虽与其他过程的输出同名，但指的不是同一个东西，
   不应按名称连线，改按"外部输入"处理。
   · 协议：实施采购（p44）输出的是与卖方签订的【采购合同】；
     而启动/规划过程（p1 制定项目章程、p9 收集需求、p18 制定进度计划、
     p22 制定预算、p37 识别风险、p47 规划干系人参与）输入的【协议】
     是项目启动前组织与外部方已存在的合作/意向/招标文件，两者不是同一文件。
     控制采购（p45）、控制资源（p32）、监控项目工作（p5）、收尾（p7）
     输入的协议才是实施采购产出的采购合同，正常连线。 */
const SENSE_EXTERNAL = {
  p1:  ['协议'],
  p9:  ['协议'],
  p18: ['协议'],
  p22: ['协议'],
  p37: ['协议'],
  p47: ['协议']
};

/* 高频文件阈值：某输入文件的产出过程超过该数量（如"变更请求"有 20+ 来源），
   不再逐一画线，避免连线爆炸；来源过程改用虚线弱高亮，并在面板聚合列出 */
const MULTI_SRC_MAX = 4;

/* 输入分析：返回 { groups, multi }
   groups: [{src, items}] 低频文件按来源过程分组（src=null 为外部/通用输入），每个来源一条连线
   multi:  [{file, producers}] 高频文件（来源过多，不画线） */
function inputAnalysis(pid) {
  const bySrc = new Map();
  const multi = [];
  const push = (src, item) => {
    if (!bySrc.has(src)) bySrc.set(src, []);
    bySrc.get(src).push(item);
  };
  (processMap[pid].inputs || []).forEach(inp => {
    const srcs = (SENSE_EXTERNAL[pid] || []).includes(inp)
      ? []
      : (OUTPUT_PRODUCERS[inp] || []).filter(q => q !== pid);
    if (!srcs.length) push(null, inp);
    else if (srcs.length > MULTI_SRC_MAX) multi.push({ file: inp, producers: srcs });
    else srcs.forEach(q => push(q, inp));
  });
  const groups = [...bySrc.entries()].map(([src, items]) => ({ src, items }));
  groups.sort((a, b) =>
    a.src === null ? 1 : b.src === null ? -1 : CALL_RANK[a.src] - CALL_RANK[b.src]);
  multi.sort((a, b) => b.producers.length - a.producers.length);
  return { groups, multi };
}

// 某过程的全部连线来源过程集合（用于高亮 / 置灰）
function sourceProcIds(pid) {
  return new Set(inputAnalysis(pid).groups.filter(g => g.src !== null).map(g => g.src));
}

// 某过程高频输入的候选来源过程集合（虚线弱高亮，不画线）
function multiSrcIds(pid) {
  const s = new Set();
  inputAnalysis(pid).multi.forEach(m => m.producers.forEach(q => s.add(q)));
  return s;
}

/* ───────────────────────────────────────────────────
   文件检索：按文件名（支持部分匹配）查使用 / 产出该文件的过程
   mode: 'in' 输入文件 | 'out' 输出文件
   ─────────────────────────────────────────────────── */
function searchByFile(query, mode) {
  const q = (query || '').trim();
  const hits = new Set();
  const files = new Set();
  if (!q) return { hits, files: [] };
  PROCESSES.forEach(p => {
    const list = mode === 'in' ? (p.inputs || []) : (p.outputs || []);
    list.forEach(f => {
      if (f.includes(q)) { files.add(f); hits.add(p.id); }
    });
  });
  return { hits, files: [...files] };
}

/* 自检：49 过程全覆盖且调用顺序无重复 */
(function selfCheck() {
  const seen = new Set();
  CALL_ORDER.forEach(pid => {
    if (seen.has(pid)) console.warn('[flow-data] 调用顺序重复:', pid);
    seen.add(pid);
  });
  const all = new Set(PROCESSES.map(p => p.id));
  const missing = [...all].filter(p => !seen.has(p));
  if (missing.length) console.warn('[flow-data] 未覆盖过程:', missing);
  if (seen.size !== 49) console.warn('[flow-data] 覆盖数:', seen.size, '期望 49');
})();
