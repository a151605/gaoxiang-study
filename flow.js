/* ═══════════════════════════════════════════════════
   全景图流程引擎：手动步进 + 输入门控执行台
   - done: 已执行步骤索引（按执行顺序）
   - target: 当前查看/待执行的目标步骤
   - 可执行 = 所有前置步骤的产出已收集 → 变绿
   ═══════════════════════════════════════════════════ */

const state = {
  done: [],
  target: 0,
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
   步骤可用性判定
   ─────────────────────────────────────────────────── */
function isDone(i) { return state.done.includes(i); }

function missingDeps(i) {
  return STEPS[i].deps.filter(d => !state.done.includes(stepIndex[d]));
}

function depsDone(i) { return missingDeps(i).length === 0; }

function isAvailable(i) { return !isDone(i) && depsDone(i); }

function firstAvailable() {
  for (let i = 0; i < STEPS.length; i++) if (isAvailable(i)) return i;
  return -1;
}

function availableList() {
  return STEPS.map((s, i) => i).filter(isAvailable);
}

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
   渲染：节点 + 边
   ─────────────────────────────────────────────────── */
const INFO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';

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
    node.innerHTML = `
      <div class="node-head"><span class="node-num">${STEPS.indexOf(s) + 1}</span><span class="node-title">${s.title}</span></div>
      <div class="node-domains">${domainChipsHtml(s)}</div>
      <button class="node-info" data-info="${id}" aria-label="查看输入输出">${INFO_ICON}</button>`;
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
    node.innerHTML = `
      <div class="node-head"><span class="node-num" data-num="${i + 1}">${i + 1}</span><span class="node-title">${s.title}</span></div>
      <div class="node-domains">${domainChipsHtml(s)}</div>
      <span class="avail-dot"></span>
      <button class="node-info" data-info="${s.id}" aria-label="查看输入输出">${INFO_ICON}</button>`;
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
      <marker id="arrow-active" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
        <path d="M0,0 L8,4 L0,8 Z" fill="#10b981"/>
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
  const donePgs = new Set(state.done.map(i => STEPS[i].pg));
  const targetPg = state.target >= 0 ? STEPS[state.target].pg : '';
  document.querySelectorAll('.pg-seg').forEach(seg => {
    const pg = seg.dataset.pg;
    seg.classList.toggle('active', pg === targetPg && !donePgs.has(pg));
    seg.classList.toggle('done', donePgs.has(pg) && pg !== targetPg);
    seg.classList.toggle('span', pg === '监控' && (targetPg === '执行' || donePgs.has('执行')) && !donePgs.has('监控'));
  });
}

/* ───────────────────────────────────────────────────
   左侧步骤清单
   ─────────────────────────────────────────────────── */
function renderLogList() {
  const el = document.getElementById('flowLogList');
  el.innerHTML = STEPS.map((s, i) => `
    <div class="log-item locked" data-step="${i}">
      <span class="log-num">${i + 1}</span>
      <span class="log-main">
        <div class="log-title">${s.title}</div>
        <div class="log-pg">${s.pg}过程组${s.processes.length > 1 ? ` · ${s.processes.length} 个过程` : ''}</div>
      </span>
      <span class="log-state"></span>
    </div>`).join('');
  el.querySelectorAll('.log-item').forEach(item => {
    item.addEventListener('click', () => selectTarget(parseInt(item.dataset.step)));
  });
}

/* ───────────────────────────────────────────────────
   移动端步骤列表
   ─────────────────────────────────────────────────── */
function renderList() {
  const el = document.getElementById('flowList');
  el.innerHTML = STEPS.map((s, i) => `
    <div class="flow-list-card locked" data-step="${i}">
      <div class="card-head"><span class="card-num">${i + 1}</span><span class="card-title">${s.title}</span></div>
      <div class="card-desc">${s.situation}</div>
    </div>`).join('');
  el.querySelectorAll('.flow-list-card').forEach(card => {
    card.addEventListener('click', () => selectTarget(parseInt(card.dataset.step)));
  });
}

/* ───────────────────────────────────────────────────
   右侧执行台
   ─────────────────────────────────────────────────── */
function renderPanel() {
  const el = document.getElementById('flowPanel');
  const allDone = state.done.length === STEPS.length;

  if (allDone) {
    el.innerHTML = `
      <div class="panel-done">
        <div class="done-icon">✓</div>
        <h3>项目走完，30 步全部执行完毕</h3>
        <p>你已经经历了一次完整的项目生命周期：从章程签发到最终移交。回顾左侧清单，注意哪些步骤当时可以并行、哪些必须等待产出。</p>
        <button class="btn btn-secondary" id="btnRestart">重新开始</button>
      </div>`;
    document.getElementById('btnRestart').addEventListener('click', reset);
    return;
  }

  const i = state.target;
  const s = STEPS[i];
  const color = nodeColor(s);
  const done = isDone(i);
  const missing = missingDeps(i);
  const ready = depsDone(i);

  // 输入收集清单（按前置步骤分组）
  const reqItems = s.deps.length ? s.deps.map(d => {
    const di = stepIndex[d];
    const ok = state.done.includes(di);
    return `<div class="req-item ${ok ? 'ok' : 'miss'}">
      <span class="req-check">${ok ? '✓' : '○'}</span>
      <div class="req-main">
        <div class="req-outs">${(KEY_OUTPUTS[d] || []).join('、')}</div>
        <div class="req-src">来自 第${di + 1}步 ${stepMap[d].title}</div>
      </div>
    </div>`;
  }).join('') : '<div class="req-item ok"><span class="req-check">✓</span><div class="req-main"><div class="req-outs">无需前置 —— 项目起点</div></div></div>';

  const missHint = missing.length
    ? `<div class="miss-hint">还缺少 ${missing.length} 个前置的产出：${missing.map(d => `第${stepIndex[d] + 1}步「${stepMap[d].title}」`).join('、')}，需先执行它们。</div>`
    : '';

  // 并行提示：当前同时可执行的步骤
  const avail = availableList();
  const parallelNote = (s.parallel && avail.length > 1)
    ? `<div class="parallel-note">并行分支：当前同时可执行的还有 ${avail.filter(x => x !== i).map(x => `第${x + 1}步「${STEPS[x].title}」`).join('、')}——它们互不等待。</div>`
    : (avail.length > 1 ? `<div class="parallel-note">此刻有 ${avail.length} 个步骤已解锁，可任选执行顺序（实际项目中它们可同时进行）。</div>` : '');

  const outChips = (KEY_OUTPUTS[s.id] || []).map(o =>
    `<span class="out-chip ${done ? 'got' : ''}">${o}</span>`).join('');

  const domainBadges = [...new Set(s.processes.map(pid => processMap[pid].domain))].map(did =>
    `<span class="badge" style="background:${DOMAIN_HEX_BG[did]};color:${DOMAIN_HEX[did]};">${domainMap[did].name}</span>`).join('');

  el.innerHTML = `
    <div class="panel-step" style="color:${color};">第 ${i + 1} 步 / 共 ${STEPS.length} 步 · ${s.pg}过程组${s.parallel ? ' · 并行分支' : ''}${s.optional ? ' · 可裁剪' : ''}</div>
    <div class="panel-title">${s.title}</div>
    <div class="panel-meta">${domainBadges}</div>
    <div class="panel-situation">${s.situation}</div>
    <div class="panel-section">
      <h4>需要收集的输入</h4>
      <div class="req-list">${reqItems}</div>
      ${missHint}
      ${parallelNote}
    </div>
    <div class="panel-section">
      <h4>执行后产出</h4>
      <div class="panel-outputs">${outChips}</div>
    </div>
    <div class="panel-actions">
      ${done
        ? `<button class="btn btn-done" disabled>✓ 已执行</button>`
        : `<button class="btn ${ready ? 'btn-ready' : 'btn-blocked'}" id="btnExec" ${ready ? '' : 'disabled'}>${ready ? '执行此步（下一步）' : '等待前置产出'}</button>`}
      <button class="btn btn-secondary" id="btnItto">查看完整输入输出</button>
    </div>`;

  const execBtn = document.getElementById('btnExec');
  if (execBtn) execBtn.addEventListener('click', execute);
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
    ? '等待完成：' + s.deps.map(d => `<span class="dep-link" data-goto="${stepIndex[d]}">${stepIndex[d] + 1}. ${stepMap[d].title}</span>`).join('、')
    : '无前置 —— 这是项目起点';

  document.getElementById('modalBody').innerHTML = `
    <div class="modal-meta">${pgBadge}${flags}${domainBadges}</div>
    <div class="modal-intro"><b>谁来做：</b>${s.actor}<br><b>解决什么情况：</b>${s.situation}</div>
    ${s.processes.length > 1 ? `<div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px;">本步包含 ${s.processes.length} 个过程，逐一列出：</div>` : ''}
    ${ittoCards}
    <div class="modal-deps">${depsHtml}</div>`;

  document.getElementById('modalBody').querySelectorAll('.dep-link').forEach(el => {
    el.addEventListener('click', () => { closeModal(); selectTarget(parseInt(el.dataset.goto)); });
  });

  document.getElementById('modalOverlay').classList.add('open');
  document.getElementById('stepModal').classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.getElementById('stepModal').classList.remove('open');
}

/* ───────────────────────────────────────────────────
   状态应用
   ─────────────────────────────────────────────────── */
function applyStates() {
  const target = state.target;

  document.querySelectorAll('.flow-node, .band-node').forEach(n => {
    const i = stepIndex[n.dataset.step];
    const done = isDone(i);
    const avail = isAvailable(i);
    n.classList.toggle('done', done);
    n.classList.toggle('available', avail);
    n.classList.toggle('locked', !done && !avail);
    n.classList.toggle('target', i === target && !done);
    const num = n.querySelector('.node-num');
    if (num) { num.textContent = done ? '✓' : (num.dataset.num || (i + 1)); }
  });

  document.querySelectorAll('.flow-edge').forEach(e => {
    const from = e.dataset.from, to = e.dataset.to;
    if (!from || !to) return;
    const ti = stepIndex[to];
    const fi = stepIndex[from];
    e.classList.toggle('done', isDone(ti) && isDone(fi));
    e.classList.toggle('ready', ti === target && isDone(fi) && !isDone(ti));
    e.classList.toggle('flowing', ti === target && isDone(fi) && !isDone(ti));
  });

  updatePgIndicator();

  document.querySelectorAll('.log-item').forEach(item => {
    const i = parseInt(item.dataset.step);
    const done = isDone(i);
    const avail = isAvailable(i);
    item.classList.toggle('done', done);
    item.classList.toggle('available', avail);
    item.classList.toggle('locked', !done && !avail);
    item.classList.toggle('current', i === target && !done);
    const st = item.querySelector('.log-state');
    if (st) st.textContent = done ? '✓' : (avail ? '可执行' : '');
  });

  document.querySelectorAll('.flow-list-card').forEach(card => {
    const i = parseInt(card.dataset.step);
    card.classList.toggle('done', isDone(i));
    card.classList.toggle('available', isAvailable(i));
    card.classList.toggle('locked', !isDone(i) && !isAvailable(i));
    card.classList.toggle('active', i === target && !isDone(i));
  });

  document.getElementById('stepCounter').textContent = `已执行 ${state.done.length} / ${STEPS.length}`;
  document.getElementById('btnPrev').disabled = state.done.length === 0;
  const nextBtn = document.getElementById('btnNext');
  const ready = !isDone(target) && depsDone(target);
  nextBtn.disabled = !ready;
  nextBtn.classList.toggle('ready', ready);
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
   步进引擎（手动）
   ─────────────────────────────────────────────────── */
function selectTarget(i) {
  state.target = Math.max(0, Math.min(STEPS.length - 1, i));
  applyStates();
  renderPanel();
  scrollFollow(state.target);
}

function execute() {
  const i = state.target;
  if (isDone(i) || !depsDone(i)) return;
  state.done.push(i);
  const next = firstAvailable();
  state.target = next >= 0 ? next : i;
  applyStates();
  renderPanel();
  scrollFollow(next >= 0 ? next : i);
}

function undo() {
  if (!state.done.length) return;
  const last = state.done.pop();
  state.target = last;
  applyStates();
  renderPanel();
  scrollFollow(last);
}

function reset() {
  closeModal();
  state.done = [];
  state.target = 0;
  applyStates();
  renderPanel();
  document.getElementById('canvasWrap').scrollTo({ left: 0, top: 0, behavior: 'smooth' });
}

/* ───────────────────────────────────────────────────
   依赖链高亮（hover）
   ─────────────────────────────────────────────────── */
function ancestorsOf(stepId) {
  const set = new Set();
  const queue = [stepId];
  while (queue.length) {
    const cur = queue.shift();
    (stepMap[cur]?.deps || []).forEach(d => {
      if (!set.has(d)) { set.add(d); queue.push(d); }
    });
  }
  return set;
}

function highlightChain(stepId, on) {
  const chain = ancestorsOf(stepId);
  chain.add(stepId);
  document.querySelectorAll('.flow-node, .band-node').forEach(n => {
    n.classList.toggle('chain', on && chain.has(n.dataset.step));
  });
  document.querySelectorAll('.flow-edge').forEach(e => {
    const inChain = on && chain.has(e.dataset.from) && chain.has(e.dataset.to);
    e.classList.toggle('chain', inChain);
  });
}

/* ───────────────────────────────────────────────────
   缩放
   ─────────────────────────────────────────────────── */
function setScale(s) {
  state.scale = s;
  const canvas = document.getElementById('flowCanvas');
  canvas.style.transform = `scale(${s})`;
  canvas.style.width = LAYOUT.canvasW * s + 'px';
  canvas.style.height = LAYOUT.canvasH * s + 'px';
}

function fitWidth() {
  const wrap = document.getElementById('canvasWrap');
  if (wrap.clientWidth < 100) return;
  const s = Math.min(1, (wrap.clientWidth - 24) / LAYOUT.canvasW);
  setScale(Math.round(s * 100) / 100);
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
    n.addEventListener('click', () => selectTarget(stepIndex[n.dataset.step]));
    n.addEventListener('mouseenter', () => highlightChain(n.dataset.step, true));
    n.addEventListener('mouseleave', () => highlightChain(n.dataset.step, false));
  });

  document.getElementById('btnNext').addEventListener('click', execute);
  document.getElementById('btnPrev').addEventListener('click', undo);
  document.getElementById('btnReset').addEventListener('click', reset);

  document.querySelectorAll('[data-zoom]').forEach(btn => {
    btn.addEventListener('click', () => {
      const z = btn.dataset.zoom;
      document.querySelectorAll('[data-zoom]').forEach(b => b.classList.toggle('active', b === btn));
      if (z === 'fit') fitWidth(); else setScale(parseFloat(z));
    });
  });

  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', closeModal);

  document.addEventListener('keydown', e => {
    if (['INPUT','SELECT','BUTTON','TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') { closeModal(); return; }
    if (e.code === 'Enter') { execute(); }
    else if (e.code === 'ArrowRight') { const n = firstAvailable(); if (n >= 0) selectTarget(n); }
    else if (e.code === 'ArrowLeft') { undo(); }
    else if (e.code === 'Home') { reset(); }
  });

  fitWidth();
  window.addEventListener('resize', fitWidth);
}

initFlow();
