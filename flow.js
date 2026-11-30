/* ═══════════════════════════════════════════════════
   全景图流程引擎：顺序步进 + 子过程输入溯源
   - tour: 顺序执行指针（点"下一步"沿主线 1→30 推进，无门控）
   - selected: 当前选中的子过程索引
     · 选中时：高亮该子过程 + 其直接前置（输入来源），
       前置连线上标注所需输入文件名，其余全部置灰
     · 点"下一步"：恢复正常显示并执行下一步
   ═══════════════════════════════════════════════════ */

const state = {
  tour: 0,
  selected: null,
  scale: 1
};

const DOMAIN_HEX = {
  integration: '#8b5cf6', scope: '#3b82f6', schedule: '#06b6d4',
  cost: '#10b981', quality: '#f59e0b', resource: '#ec4899',
  comm: '#eab308', risk: '#ef4444', procurement: '#a16207', stakeholder: '#64748b'
};
const DOMAIN_HEX_BG = {
  integration: '#ede9fe', scope: '#dbeafe', schedule: '#cffafe',
  cost: '#d1fae5', quality: '#fef3c7', resource: '#fce7f3',
  comm: '#fef9c3', risk: '#fee2e2', procurement: '#fef3c7', stakeholder: '#f1f5f9'
};
const PG_COLOR = { '启动': '#3b82f6', '规划': '#06b6d4', '执行': '#10b981', '监控': '#8b5cf6', '收尾': '#f59e0b' };

/* ───────────────────────────────────────────────────
   布局换算
   ─────────────────────────────────────────────────── */
function computePositions() {
  const pos = {};
  STEPS.forEach(s => {
    if (s.pg === '监控') return;
    pos[s.id] = {
      x: LAYOUT.colX[s.col] + (s.dx || 0),
      y: LAYOUT.rowY + s.row * LAYOUT.rowPitch + (s.dy || 0),
      w: LAYOUT.nodeW,
      h: LAYOUT.nodeH
    };
  });
  const b = LAYOUT.band;
  pos.s28 = { x: b.x + b.w - 686, y: b.y + 12, w: 400, h: 60 };
  pos.s29 = { x: b.x + b.w - 272, y: b.y + 12, w: 246, h: 60 };
  return pos;
}

const POS = computePositions();

function nodeColor(step) {
  if (step.processes.length === 1) return DOMAIN_HEX[processMap[step.processes[0]].domain];
  return PG_COLOR[step.pg];
}

function domainChipsHtml(step) {
  const domains = [...new Set(step.processes.map(pid => processMap[pid].domain))];
  const shown = domains.slice(0, 2).map(did =>
    `<span class="dom-chip" style="background:${DOMAIN_HEX_BG[did]};color:${DOMAIN_HEX[did]};">${domainMap[did].short}</span>`
  ).join('');
  const more = domains.length > 2 ? `<span class="dom-more">等${domains.length}个领域</span>` : '';
  return shown + more;
}

/* ───────────────────────────────────────────────────
   边锚点与路径
   ─────────────────────────────────────────────────── */
function anchors(from, to) {
  const f = POS[from], t = POS[to];
  const fBand = from === 's28' || from === 's29';
  const tBand = to === 's28' || to === 's29';

  if (tBand && !fBand) return { fx: f.x + f.w / 2, fy: f.y, tx: t.x + t.w / 2, ty: t.y + t.h, dir: 'up' };
  if (fBand && !tBand && t.y > f.y + f.h + 200) return { fx: f.x + f.w / 2, fy: f.y + f.h, tx: t.x + t.w / 2, ty: t.y, dir: 'down' };
  if (Math.abs(f.x - t.x) < 40 && t.y > f.y) return { fx: f.x + f.w / 2, fy: f.y + f.h, tx: t.x + t.w / 2, ty: t.y, dir: 'down' };
  return { fx: f.x + f.w, fy: f.y + f.h / 2, tx: t.x, ty: t.y + t.h / 2, dir: 'right' };
}

function edgePath(a) {
  if (a.dir === 'right') {
    const dx = Math.max(60, (a.tx - a.fx) / 2);
    return `M ${a.fx},${a.fy} C ${a.fx + dx},${a.fy} ${a.tx - dx},${a.ty} ${a.tx},${a.ty}`;
  }
  if (a.dir === 'down') {
    const dy = Math.max(40, (a.ty - a.fy) / 2);
    return `M ${a.fx},${a.fy} C ${a.fx},${a.fy + dy} ${a.tx},${a.ty - dy} ${a.tx},${a.ty}`;
  }
  const dy = Math.max(40, (a.fy - a.ty) / 2);
  return `M ${a.fx},${a.fy} C ${a.fx},${a.fy - dy} ${a.tx},${a.ty + dy} ${a.tx},${a.ty}`;
}

/* ───────────────────────────────────────────────────
   渲染：节点 + 边（含隐藏的输入文件标签）
   ─────────────────────────────────────────────────── */
const INFO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';

function nodeInnerHtml(s, i) {
  return `
    <div class="node-head"><span class="node-num">${i + 1}</span><span class="node-title">${s.title}</span></div>
    <div class="node-domains">${domainChipsHtml(s)}</div>
    <button class="node-info" data-info="${s.id}" aria-label="查看输入输出">${INFO_ICON}</button>`;
}

function renderCanvas() {
  const canvas = document.getElementById('flowCanvas');
  canvas.style.width = LAYOUT.canvasW + 'px';
  canvas.style.height = LAYOUT.canvasH + 'px';

  const lanes = [
    { pg: '启动', cols: [0] },
    { pg: '规划', cols: [1, 2, 3, 4] },
    { pg: '执行', cols: [5, 6] },
    { pg: '收尾', cols: [8] }
  ];
  const LANE_CLASS = { '启动': 'lane-启动', '规划': 'lane-规划', '执行': 'lane-执行', '收尾': 'lane-收尾' };
  lanes.forEach(l => {
    const x1 = LAYOUT.colX[l.cols[0]] - 14;
    const x2 = LAYOUT.colX[l.cols[l.cols.length - 1]] + LAYOUT.nodeW + 14;
    const div = document.createElement('div');
    div.className = 'flow-lane ' + LANE_CLASS[l.pg];
    div.style.cssText = `left:${x1}px;width:${x2 - x1}px;`;
    div.innerHTML = `<span class="lane-label">${l.pg}</span>`;
    canvas.appendChild(div);
  });

  // 监控横贯带：贯穿画布顶部
  const b = LAYOUT.band;
  const band = document.createElement('div');
  band.className = 'flow-band';
  band.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;`;
  band.innerHTML = `
    <span class="band-label">监控带 · 与执行全程并行（贯穿项目始终）</span>
    <span class="band-hint">采集工作绩效数据 → 分析偏差 → 输出报告与变更请求 → 必要时更新基准重规划</span>`;
  ['s28', 's29'].forEach(id => {
    const s = stepMap[id], p = POS[id];
    const node = document.createElement('div');
    node.className = 'band-node';
    node.dataset.step = id;
    node.style.cssText = `position:absolute;left:${p.x - b.x}px;top:${p.y - b.y}px;width:${p.w}px;height:${p.h}px;`;
    node.innerHTML = nodeInnerHtml(s, STEPS.indexOf(s));
    band.appendChild(node);
  });
  canvas.appendChild(band);

  // 普通节点
  const nodesLayer = document.createElement('div');
  nodesLayer.className = 'flow-nodes';
  STEPS.forEach((s, i) => {
    if (s.pg === '监控') return;
    const p = POS[s.id];
    const color = nodeColor(s);
    const node = document.createElement('div');
    node.className = 'flow-node' + (s.parallel ? ' parallel' : '');
    node.dataset.step = s.id;
    node.style.cssText = `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px;--node-color:${color};`;
    node.innerHTML = nodeInnerHtml(s, i);
    nodesLayer.appendChild(node);
  });
  canvas.appendChild(nodesLayer);

  // 信息按钮：点击弹窗（不触发节点选中）
  canvas.querySelectorAll('.node-info').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openModal(stepIndex[btn.dataset.info]);
    });
  });

  // SVG 边
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('flowEdges');
  svg.setAttribute('width', LAYOUT.canvasW);
  svg.setAttribute('height', LAYOUT.canvasH);
  svg.innerHTML = `
    <defs>
      <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="#cbd5e1"/>
      </marker>
      <marker id="arrow-input" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="#2563eb"/>
      </marker>
      <marker id="arrow-loop" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="#7c3aed"/>
      </marker>
    </defs>`;

  STEPS.forEach(s => {
    s.deps.forEach(d => {
      const a = anchors(d, s.id);
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', edgePath(a));
      path.setAttribute('class', 'flow-edge ' + (s.parallel ? 'dashed' : ''));
      path.dataset.from = d;
      path.dataset.to = s.id;
      path.style.setProperty('--edge-color', nodeColor(s));
      svg.appendChild(path);

      // 输入文件标签：默认隐藏，选中目标子过程时显示
      const label = document.createElementNS(svgNS, 'text');
      label.setAttribute('x', (a.fx + a.tx) / 2);
      label.setAttribute('y', (a.fy + a.ty) / 2 - 7);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('class', 'edge-input-label');
      label.dataset.from = d;
      label.dataset.to = s.id;
      label.textContent = (KEY_OUTPUTS[d] || []).join('、');
      svg.appendChild(label);
    });
  });

  LOOPS.forEach(l => {
    const f = POS[l.from], t = POS[l.to];
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', `M ${f.x},${f.y + f.h / 2} C ${f.x - 300},${f.y + f.h / 2 + 40} ${t.x + t.w / 2 - 180},${t.y - 140} ${t.x + t.w / 2},${t.y}`);
    path.setAttribute('class', 'flow-edge loop');
    path.dataset.from = l.from;
    path.dataset.to = l.to;
    svg.appendChild(path);
    const label = document.createElementNS(svgNS, 'text');
    label.setAttribute('x', (f.x + t.x) / 2 - 60);
    label.setAttribute('y', (f.y + t.y) / 2 - 20);
    label.setAttribute('class', 'flow-edge-label');
    label.textContent = l.label;
    svg.appendChild(label);
  });
}

/* ───────────────────────────────────────────────────
   过程组指示条
   ─────────────────────────────────────────────────── */
function renderPgIndicator() {
  const el = document.getElementById('pgIndicator');
  el.innerHTML = PROCESS_GROUPS_ORDER.map(pg =>
    `<span class="pg-seg" data-pg="${pg}"><span class="pg-dot"></span>${pg}</span>`
  ).join('');
}

function updatePgIndicator() {
  const focus = state.selected !== null
    ? STEPS[state.selected].pg
    : (state.tour > 0 ? STEPS[state.tour - 1].pg : '');
  document.querySelectorAll('.pg-seg').forEach(seg => {
    seg.classList.toggle('active', seg.dataset.pg === focus);
  });
}

/* ───────────────────────────────────────────────────
   左侧步骤清单
   ─────────────────────────────────────────────────── */
function renderLogList() {
  const el = document.getElementById('flowLogList');
  el.innerHTML = STEPS.map((s, i) => `
    <div class="log-item" data-step="${i}">
      <span class="log-num">${i + 1}</span>
      <span class="log-main">
        <div class="log-title">${s.title}</div>
        <div class="log-pg">${s.pg}过程组${s.processes.length > 1 ? ` · ${s.processes.length} 个过程` : ''}</div>
      </span>
      <span class="log-state"></span>
    </div>`).join('');
  el.querySelectorAll('.log-item').forEach(item => {
    item.addEventListener('click', () => selectStep(parseInt(item.dataset.step)));
  });
}

/* ───────────────────────────────────────────────────
   移动端步骤列表
   ─────────────────────────────────────────────────── */
function renderList() {
  const el = document.getElementById('flowList');
  el.innerHTML = STEPS.map((s, i) => `
    <div class="flow-list-card" data-step="${i}">
      <div class="card-head"><span class="card-num">${i + 1}</span><span class="card-title">${s.title}</span></div>
      <div class="card-desc">${s.situation}</div>
    </div>`).join('');
  el.querySelectorAll('.flow-list-card').forEach(card => {
    card.addEventListener('click', () => selectStep(parseInt(card.dataset.step)));
  });
}

/* ───────────────────────────────────────────────────
   右侧详情面板
   ─────────────────────────────────────────────────── */
function renderPanel() {
  const el = document.getElementById('flowPanel');

  if (state.tour >= STEPS.length && state.selected === null) {
    el.innerHTML = `
      <div class="panel-done">
        <div class="done-icon">✓</div>
        <h3>30 步主线全部走完</h3>
        <p>你已经过完一次完整的项目生命周期：从章程签发到最终移交。点击任意子过程方框，可查看它的输入来自哪些前置子过程的输出。</p>
        <button class="btn btn-secondary" id="btnRestart">重新开始</button>
      </div>`;
    document.getElementById('btnRestart').addEventListener('click', reset);
    return;
  }

  const i = state.selected !== null ? state.selected : state.tour - 1;
  if (i < 0) {
    el.innerHTML = `
      <div class="panel-intro">
        <h3>怎么用这一页</h3>
        <ul>
          <li><b>点击任意子过程方框</b>：查看它的输入来自哪几个前置子过程的输出，相关连线上会标注所需输入文件名称，其余子过程置灰。</li>
          <li><b>点击「下一步」</b>：沿主线顺序执行一个步骤，同时恢复正常显示。</li>
          <li><b>方框右上角 ⓘ</b>：查看该步骤全部过程的完整输入输出（ITTO）。</li>
        </ul>
      </div>`;
    return;
  }

  const s = STEPS[i];
  const color = nodeColor(s);
  const isSel = state.selected === i;

  // 输入来源：按直接前置分组，标注所需输入文件
  const reqItems = s.deps.length ? s.deps.map(d => {
    const di = stepIndex[d];
    return `<div class="req-item src">
      <span class="req-check">→</span>
      <div class="req-main">
        <div class="req-outs">${(KEY_OUTPUTS[d] || []).join('、')}</div>
        <div class="req-src">来自 第${di + 1}步 ${stepMap[d].title}</div>
      </div>
    </div>`;
  }).join('') : '<div class="req-item src"><span class="req-check">○</span><div class="req-main"><div class="req-outs">无前置输入 —— 项目起点</div></div></div>';

  const outChips = (KEY_OUTPUTS[s.id] || []).map(o =>
    `<span class="out-chip">${o}</span>`).join('');

  const domainBadges = [...new Set(s.processes.map(pid => processMap[pid].domain))].map(did =>
    `<span class="badge" style="background:${DOMAIN_HEX_BG[did]};color:${DOMAIN_HEX[did]};">${domainMap[did].name}</span>`).join('');

  el.innerHTML = `
    <div class="panel-step" style="color:${color};">${isSel ? '已选中 · 输入溯源' : '已执行'} · 第 ${i + 1} 步 / 共 ${STEPS.length} 步 · ${s.pg}过程组${s.parallel ? ' · 并行分支' : ''}${s.optional ? ' · 可裁剪' : ''}</div>
    <div class="panel-title">${s.title}</div>
    <div class="panel-meta">${domainBadges}</div>
    <div class="panel-situation">${s.situation}</div>
    <div class="panel-section">
      <h4>输入来自哪些前置子过程</h4>
      <div class="req-list">${reqItems}</div>
    </div>
    <div class="panel-section">
      <h4>本步产出（供后续子过程使用）</h4>
      <div class="panel-outputs">${outChips}</div>
    </div>
    <div class="panel-actions">
      <button class="btn btn-secondary" id="btnItto">查看完整输入输出</button>
    </div>`;

  document.getElementById('btnItto').addEventListener('click', () => openModal(i));
}

/* ───────────────────────────────────────────────────
   步骤详情弹窗（ITTO）
   ─────────────────────────────────────────────────── */
function openModal(i) {
  const s = STEPS[i];
  const color = nodeColor(s);

  document.getElementById('modalStepNum').textContent = `第 ${i + 1} 步 / 共 ${STEPS.length} 步 · ${s.pg}过程组`;
  document.getElementById('modalStepNum').style.color = color;
  document.getElementById('modalTitle').textContent = s.title;

  const domainBadges = [...new Set(s.processes.map(pid => processMap[pid].domain))].map(did =>
    `<span class="badge" style="background:${DOMAIN_HEX_BG[did]};color:${DOMAIN_HEX[did]};">${domainMap[did].name}</span>`).join('');
  const pgBadge = `<span class="badge" style="background:#f1f3f5;color:#4b5563;">${s.pg}过程组</span>`;
  const flags = (s.parallel ? '<span class="badge" style="background:#cffafe;color:#0e7490;">并行分支</span>' : '')
              + (s.optional ? '<span class="badge" style="background:#fef3c7;color:#92400e;">可裁剪</span>' : '');

  const ITTO_ICONS = {
    in:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>',
    tool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    out:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>'
  };

  const ittoCards = s.processes.map(pid => {
    const p = processMap[pid];
    const d = domainMap[p.domain];
    const block = (cls, icon, label, list) => `
      <div class="itto-block ${cls}">
        <div class="label">${icon}${label}</div>
        <ul>${(list || []).map(x => `<li>${x}</li>`).join('')}</ul>
      </div>`;
    return `<div class="itto-card">
      <div class="itto-head">
        <span class="itto-name">${p.name}</span>
        <span class="badge" style="background:${DOMAIN_HEX_BG[p.domain]};color:${DOMAIN_HEX[p.domain]};">属于${d.name}</span>
      </div>
      <div class="itto-grid">
        ${block('ib-in', ITTO_ICONS.in, '输入', p.inputs)}
        ${block('ib-tool', ITTO_ICONS.tool, '工具与技术', p.tools)}
        ${block('ib-out', ITTO_ICONS.out, '输出', p.outputs)}
      </div>
    </div>`;
  }).join('');

  const depsHtml = s.deps.length
    ? '输入来自：' + s.deps.map(d => `<span class="dep-link" data-goto="${stepIndex[d]}">${stepIndex[d] + 1}. ${stepMap[d].title}</span>`).join('、')
    : '无前置 —— 这是项目起点';

  document.getElementById('modalBody').innerHTML = `
    <div class="modal-meta">${pgBadge}${flags}${domainBadges}</div>
    <div class="modal-intro"><b>谁来做：</b>${s.actor}<br><b>解决什么情况：</b>${s.situation}</div>
    ${s.processes.length > 1 ? `<div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;">本步包含 ${s.processes.length} 个过程，逐一列出：</div>` : ''}
    ${ittoCards}
    <div class="modal-deps">${depsHtml}</div>`;

  document.getElementById('modalBody').querySelectorAll('.dep-link').forEach(el => {
    el.addEventListener('click', () => { closeModal(); selectStep(parseInt(el.dataset.goto)); });
  });

  document.getElementById('modalOverlay').classList.add('open');
  document.getElementById('stepModal').classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.getElementById('stepModal').classList.remove('open');
}

/* ───────────────────────────────────────────────────
   状态应用：选中时进入"输入溯源"，否则全部正常显示
   ─────────────────────────────────────────────────── */
function applyStates() {
  const sel = state.selected;
  const selStep = sel !== null ? STEPS[sel] : null;
  const depIds = selStep ? new Set(selStep.deps) : null;

  document.querySelectorAll('.flow-node, .band-node').forEach(n => {
    const id = n.dataset.step;
    n.classList.remove('selected', 'dep', 'dim');
    if (sel === null) return;
    if (id === selStep.id) n.classList.add('selected');
    else if (depIds.has(id)) n.classList.add('dep');
    else n.classList.add('dim');
  });

  document.querySelectorAll('.flow-edge').forEach(e => {
    const from = e.dataset.from, to = e.dataset.to;
    if (!from || !to) return;
    e.classList.remove('dim', 'input');
    const lbl = svgLabelFor(from, to);
    if (lbl) lbl.classList.remove('show');
    if (sel === null) return;
    if (to === selStep.id && depIds.has(from)) {
      e.classList.add('input');
      if (lbl) lbl.classList.add('show');
    } else {
      e.classList.add('dim');
    }
  });

  updatePgIndicator();

  document.querySelectorAll('.log-item').forEach(item => {
    const i = parseInt(item.dataset.step);
    item.classList.toggle('current', i === sel);
    item.classList.toggle('dim', sel !== null && i !== sel && !depIds.has(STEPS[i].id));
    const st = item.querySelector('.log-state');
    if (st) st.textContent = sel !== null && depIds.has(STEPS[i].id) ? '输入来源' : '';
  });

  document.querySelectorAll('.flow-list-card').forEach(card => {
    const i = parseInt(card.dataset.step);
    card.classList.toggle('active', i === sel);
    card.classList.toggle('dim', sel !== null && i !== sel && !depIds.has(STEPS[i].id));
  });

  document.getElementById('stepCounter').textContent = `第 ${state.tour} / ${STEPS.length} 步`;
  document.getElementById('btnPrev').disabled = state.tour === 0;
  const nextBtn = document.getElementById('btnNext');
  nextBtn.disabled = state.tour >= STEPS.length;
}

function svgLabelFor(from, to) {
  return document.querySelector(`.edge-input-label[data-from="${from}"][data-to="${to}"]`);
}

function scrollFollow(i) {
  const p = POS[STEPS[i].id];
  if (p) {
    const wrap = document.getElementById('canvasWrap');
    if (wrap.clientWidth > 0) {
      const cx = (p.x + p.w / 2) * state.scale;
      const cy = (p.y + p.h / 2) * state.scale;
      wrap.scrollTo({
        left: Math.max(0, cx - wrap.clientWidth / 2),
        top: Math.max(0, cy - wrap.clientHeight / 2),
        behavior: 'smooth'
      });
    }
  }
  const logItem = document.querySelector(`.log-item[data-step="${i}"]`);
  if (logItem) logItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ───────────────────────────────────────────────────
   交互：选中子过程 / 顺序步进
   ─────────────────────────────────────────────────── */
function selectStep(i) {
  state.selected = Math.max(0, Math.min(STEPS.length - 1, i));
  applyStates();
  renderPanel();
  scrollFollow(state.selected);
}

function clearSelection() {
  state.selected = null;
}

function goNext() {
  if (state.tour >= STEPS.length) return;
  clearSelection();               // 恢复正常显示
  const i = state.tour;
  state.tour++;
  applyStates();
  renderPanel();
  flashExecuted(STEPS[i].id);
  scrollFollow(i);
}

function flashExecuted(stepId) {
  const n = document.querySelector(`.flow-node[data-step="${stepId}"], .band-node[data-step="${stepId}"]`);
  if (!n) return;
  n.classList.add('executing');
  setTimeout(() => n.classList.remove('executing'), 1300);
}

function goPrev() {
  if (state.tour === 0) return;
  state.tour--;
  clearSelection();
  applyStates();
  renderPanel();
  if (state.tour > 0) scrollFollow(state.tour - 1);
}

function reset() {
  closeModal();
  state.tour = 0;
  state.selected = null;
  applyStates();
  renderPanel();
  document.getElementById('canvasWrap').scrollTo({ left: 0, top: 0, behavior: 'smooth' });
}

/* ───────────────────────────────────────────────────
   缩放（底部悬浮滑条）
   ─────────────────────────────────────────────────── */
const ZOOM_MIN = 0.3, ZOOM_MAX = 1.5;

function setScale(s) {
  s = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, s));
  const wrap = document.getElementById('canvasWrap');
  const canvas = document.getElementById('flowCanvas');

  // 保持视口中心对应的画布点不变
  const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / state.scale;
  const cy = (wrap.scrollTop + wrap.clientHeight / 2) / state.scale;

  state.scale = s;
  canvas.style.transform = `scale(${s})`;
  canvas.style.width = LAYOUT.canvasW * s + 'px';
  canvas.style.height = LAYOUT.canvasH * s + 'px';

  requestAnimationFrame(() => {
    wrap.scrollLeft = Math.max(0, cx * s - wrap.clientWidth / 2);
    wrap.scrollTop = Math.max(0, cy * s - wrap.clientHeight / 2);
  });

  document.getElementById('zoomSlider').value = Math.round(s * 100);
  document.getElementById('zoomPct').textContent = Math.round(s * 100) + '%';
}

function fitWidth() {
  const wrap = document.getElementById('canvasWrap');
  if (wrap.clientWidth < 100) return;
  const s = Math.min(1, (wrap.clientWidth - 24) / LAYOUT.canvasW);
  setScale(Math.round(s * 100) / 100);
}

/* ───────────────────────────────────────────────────
   按住左键拖动画布
   ─────────────────────────────────────────────────── */
let drag = null;
let dragMoved = false;

function initCanvasDrag() {
  const wrap = document.getElementById('canvasWrap');

  wrap.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop };
    dragMoved = false;
    e.preventDefault();
  });

  window.addEventListener('mousemove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragMoved && Math.hypot(dx, dy) > 4) {
      dragMoved = true;
      wrap.classList.add('dragging');
    }
    if (dragMoved) {
      wrap.scrollLeft = drag.sl - dx;
      wrap.scrollTop = drag.st - dy;
    }
  });

  window.addEventListener('mouseup', () => {
    if (!drag) return;
    drag = null;
    wrap.classList.remove('dragging');
    if (dragMoved) setTimeout(() => { dragMoved = false; }, 0);
  });

  // 拖动结束时抑制节点点击（捕获阶段拦截）
  wrap.addEventListener('click', e => {
    if (dragMoved) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
}

/* ───────────────────────────────────────────────────
   初始化
   ─────────────────────────────────────────────────── */
function initFlow() {
  renderPgIndicator();
  renderCanvas();
  renderLogList();
  renderList();
  applyStates();
  renderPanel();

  document.querySelectorAll('.flow-node, .band-node').forEach(n => {
    n.addEventListener('click', () => selectStep(stepIndex[n.dataset.step]));
  });

  document.getElementById('btnNext').addEventListener('click', goNext);
  document.getElementById('btnPrev').addEventListener('click', goPrev);
  document.getElementById('btnReset').addEventListener('click', reset);

  // 底部悬浮缩放条
  document.getElementById('zoomSlider').addEventListener('input', e => setScale(e.target.value / 100));
  document.getElementById('zoomIn').addEventListener('click', () => setScale(state.scale + 0.1));
  document.getElementById('zoomOut').addEventListener('click', () => setScale(state.scale - 0.1));
  document.getElementById('zoomFit').addEventListener('click', fitWidth);
  initCanvasDrag();

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', closeModal);

  document.addEventListener('keydown', e => {
    if (['INPUT','SELECT','BUTTON','TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') {
      if (document.getElementById('stepModal').classList.contains('open')) { closeModal(); return; }
      if (state.selected !== null) { clearSelection(); applyStates(); renderPanel(); }
      return;
    }
    if (e.code === 'Enter') { goNext(); }
    else if (e.code === 'ArrowRight') {
      const from = state.selected !== null ? state.selected : -1;
      if (from + 1 < STEPS.length) selectStep(from + 1);
    }
    else if (e.code === 'ArrowLeft') {
      const from = state.selected !== null ? state.selected : STEPS.length;
      if (from - 1 >= 0) selectStep(from - 1);
    }
    else if (e.code === 'Home') { reset(); }
  });

  fitWidth();
  window.addEventListener('resize', fitWidth);
}

initFlow();
