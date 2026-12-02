/* ═══════════════════════════════════════════════════
   全景图流程引擎（矩阵布局）
   - 列 = 十大管理领域；横带框 = 五大过程组；节点角标 = 全局调用顺序
   - current: 当前选中/播放的过程序号（-1 = 未选中）
     · 未选中：画布无任何连接线，全部节点正常显示
     · 选中某过程：取其输入文件 → 匹配产出该文件的过程 →
       低频文件每个来源画一条领域色连线（标注"序号·文件名"）；
       高频文件（来源>4）不画线，来源虚线标记 + 面板聚合；
       来源节点高亮、其余置灰；再点同一节点取消
   - search: 文件检索结果 { hits:Set }，只高亮命中节点、不画线，
     与选中模式互斥（点节点/步进/重置即退出）
   ═══════════════════════════════════════════════════ */

const state = {
  current: -1,
  scale: 1,
  search: null,  // { inQ, outQ, inFiles, outFiles, hits:Set } 文件检索结果（只高亮，不画线）
  picked: new Set()          // 多选溯源项 key：'s:过程id'（连线来源）| 'm:文件名'（高频来源）
};

// 切换/取消选中过程时，重置溯源多选状态
function clearPick() {
  state.picked.clear();
}

const DOMAIN_HEX = {
  integration: '#8b5cf6', scope: '#3b82f6', schedule: '#06b6d4',
  cost: '#10b981', quality: '#f97316', resource: '#ec4899',
  comm: '#eab308', risk: '#ef4444', procurement: '#a16207', stakeholder: '#64748b'
};
const DOMAIN_HEX_BG = {
  integration: '#ede9fe', scope: '#dbeafe', schedule: '#cffafe',
  cost: '#d1fae5', quality: '#ffedd5', resource: '#fce7f3',
  comm: '#fef9c3', risk: '#fee2e2', procurement: '#fef3c7', stakeholder: '#f1f5f9'
};
const PG_COLOR = { '启动': '#3b82f6', '规划': '#06b6d4', '执行': '#10b981', '监控': '#8b5cf6', '收尾': '#f59e0b' };

function nodeColor(pid) { return DOMAIN_HEX[processMap[pid].domain]; }

/* ───────────────────────────────────────────────────
   边锚点与路径（仅选中时绘制）
   根据来源与目标的相对方位选择出/入边，支持跨过程组的
   向下溯源连线与向上反馈连线（如 批准的变更请求 → 执行）
   ─────────────────────────────────────────────────── */
function anchors(from, to) {
  const f = POS[from], t = POS[to];
  const fcx = f.x + f.w / 2, fcy = f.y + f.h / 2;
  const tcx = t.x + t.w / 2, tcy = t.y + t.h / 2;
  const dx = tcx - fcx, dy = tcy - fcy;
  if (Math.abs(dy) >= Math.abs(dx)) {
    if (dy > 0) return { fx: fcx, fy: f.y + f.h, tx: tcx, ty: t.y, dir: 'down' };
    return { fx: fcx, fy: f.y, tx: tcx, ty: t.y + t.h, dir: 'up' };
  }
  if (dx > 0) return { fx: f.x + f.w, fy: fcy, tx: t.x, ty: tcy, dir: 'right' };
  return { fx: f.x, fy: fcy, tx: t.x + t.w, ty: tcy, dir: 'left' };
}

// 返回路径 d 与三次贝塞尔 t=0.5 的中点（连线标签锚点）
function edgePath(a) {
  let c1x, c1y, c2x, c2y;
  if (a.dir === 'right') {
    const dx = Math.max(60, (a.tx - a.fx) / 2);
    c1x = a.fx + dx; c1y = a.fy; c2x = a.tx - dx; c2y = a.ty;
  } else if (a.dir === 'left') {
    const dx = Math.max(60, (a.fx - a.tx) / 2);
    c1x = a.fx - dx; c1y = a.fy; c2x = a.tx + dx; c2y = a.ty;
  } else {
    const dy = Math.max(30, Math.abs(a.ty - a.fy) / 2) * (a.dir === 'down' ? 1 : -1);
    c1x = a.fx; c1y = a.fy + dy; c2x = a.tx; c2y = a.ty - dy;
  }
  const d = `M ${a.fx},${a.fy} C ${c1x},${c1y} ${c2x},${c2y} ${a.tx},${a.ty}`;
  const mx = (a.fx + 3 * c1x + 3 * c2x + a.tx) / 8;
  const my = (a.fy + 3 * c1y + 3 * c2y + a.ty) / 8;
  return { d, mx, my };
}

/* ───────────────────────────────────────────────────
   渲染：领域列头 + 生命线 + 过程组框 + 过程节点
   ─────────────────────────────────────────────────── */
function renderCanvas() {
  const canvas = document.getElementById('flowCanvas');
  canvas.style.width = LAYOUT.canvasW + 'px';
  canvas.style.height = LAYOUT.canvasH + 'px';

  // 过程组框（横向大框，框选该过程组下的全部子过程）
  LAYOUT.bands.forEach(b => {
    const count = PROCESSES.filter(p => p.pg === b.pg).length;
    const div = document.createElement('div');
    div.className = 'seq-band band-' + b.pg;
    div.style.cssText = `top:${b.top}px;height:${b.h}px;left:12px;width:${LAYOUT.canvasW - 24}px;`;
    div.innerHTML = `<span class="seq-band-label">${b.pg}过程组 · ${count} 个过程</span>`;
    canvas.appendChild(div);
  });

  // 领域列头 + 生命线
  const headerLayer = document.createElement('div');
  headerLayer.className = 'seq-headers';
  DOMAINS.forEach((d, i) => {
    const x = LAYOUT.colX[i];
    const cx = x + LAYOUT.nodeW / 2;
    const head = document.createElement('div');
    head.className = 'seq-header';
    head.style.cssText = `left:${x}px;top:${LAYOUT.headerY}px;width:${LAYOUT.nodeW}px;height:${LAYOUT.headerH}px;--dom:${DOMAIN_HEX[d.id]};--dom-bg:${DOMAIN_HEX_BG[d.id]};`;
    head.innerHTML = `<span class="seq-header-name">${d.name}</span>`;
    headerLayer.appendChild(head);

    const life = document.createElement('div');
    life.className = 'seq-lifeline';
    life.style.cssText = `left:${cx}px;top:${LAYOUT.headerY + LAYOUT.headerH}px;height:${LAYOUT.canvasH - (LAYOUT.headerY + LAYOUT.headerH) - 12}px;--dom:${DOMAIN_HEX[d.id]};`;
    headerLayer.appendChild(life);
  });
  canvas.appendChild(headerLayer);

  // 过程节点（按调用顺序排序插入，保证层叠与遍历一致）
  const nodesLayer = document.createElement('div');
  nodesLayer.className = 'flow-nodes';
  PROCESSES.slice().sort((a, b) => CALL_RANK[a.id] - CALL_RANK[b.id]).forEach(p => {
    const pos = POS[p.id];
    const node = document.createElement('div');
    node.className = 'flow-node';
    node.dataset.step = p.id;
    node.style.cssText = `left:${pos.x}px;top:${pos.y}px;width:${pos.w}px;height:${pos.h}px;--node-color:${nodeColor(p.id)};`;
    node.innerHTML = `
      <div class="node-head">
        <span class="node-num">${CALL_RANK[p.id] + 1}</span>
        <span class="node-title">${p.name}</span>
      </div>`;
    nodesLayer.appendChild(node);
  });
  canvas.appendChild(nodesLayer);

  // 边图层（默认空，仅选中时填充）
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('flowEdges');
  svg.setAttribute('width', LAYOUT.canvasW);
  svg.setAttribute('height', LAYOUT.canvasH);
  const labelSvg = document.createElementNS(svgNS, 'svg');
  labelSvg.setAttribute('id', 'flowEdgeLabels');
  labelSvg.setAttribute('class', 'flow-edge-labels');
  labelSvg.setAttribute('width', LAYOUT.canvasW);
  labelSvg.setAttribute('height', LAYOUT.canvasH);
  canvas.appendChild(labelSvg);
  renderEdges(null);
}

// 每种领域色一个箭头 marker，连线按"来源过程所属领域"着色，
// 多条线汇入同一节点时可顺颜色快速回溯来源
const EDGE_DEFS = `<defs>` + Object.entries(DOMAIN_HEX).map(([d, c]) =>
  `<marker id="arrow-${d}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="${c}"/></marker>`
).join('') + `</defs>`;

// 仅在选中某过程时绘制其输入来源连线；未选中 / 检索模式则清空
// · 高频输入文件（来源 > MULTI_SRC_MAX）不逐一画线，由面板聚合展示
// · 连线颜色 = 来源领域色；标签"序号·文件名"，底衬描边同色
// · 线上 <title> 提示：悬停连线可见"第N步 过程名 → 文件"
function renderEdges(pid) {
  const svg = document.getElementById('flowEdges');
  const labels = document.getElementById('flowEdgeLabels');
  if (!pid || state.search) { svg.innerHTML = EDGE_DEFS; labels.innerHTML = ''; return; }
  let paths = EDGE_DEFS, labs = '';
  inputAnalysis(pid).groups.filter(g => g.src !== null).forEach(g => {
    const a = anchors(g.src, pid);
    const { d, mx, my } = edgePath(a);
    const srcP = processMap[g.src];
    const color = DOMAIN_HEX[srcP.domain];
    const num = CALL_RANK[g.src] + 1;
    paths += `<path d="${d}" class="flow-edge input" data-src="${g.src}" style="stroke:${color};marker-end:url(#arrow-${srcP.domain})">` +
      `<title>第${num}步 ${srcP.name} → ${g.items.join('、')}</title></path>`;
    const text = `${num}·${g.items.join('、')}`;
    const w = text.length * 11.5 + 18;
    // 标签限制在画布内，避免超出左右/顶部边界
    const lx = Math.min(Math.max(mx, w / 2 + 6), LAYOUT.canvasW - w / 2 - 6);
    const ly = Math.max(my - 8, 20);
    labs += `<rect x="${lx - w / 2}" y="${ly - 13}" width="${w}" height="18" rx="9" class="edge-label-bg" data-src="${g.src}" style="stroke:${color}"/>` +
      `<text x="${lx}" y="${ly}" text-anchor="middle" class="edge-input-label show" data-src="${g.src}" style="fill:${color}">${text}</text>`;
  });
  svg.innerHTML = paths;
  labels.innerHTML = labs;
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
  const focus = state.current >= 0 ? processMap[CALL_ORDER[state.current]].pg : '';
  document.querySelectorAll('.pg-seg').forEach(seg => {
    seg.classList.toggle('active', seg.dataset.pg === focus);
  });
}

/* ───────────────────────────────────────────────────
   左侧步骤清单（49 个过程，按调用顺序）
   ─────────────────────────────────────────────────── */
function renderLogList() {
  const el = document.getElementById('flowLogList');
  el.innerHTML = CALL_ORDER.map((pid, i) => {
    const p = processMap[pid];
    const d = domainMap[p.domain];
    return `
    <div class="log-item" data-idx="${i}">
      <span class="log-num">${i + 1}</span>
      <span class="log-main">
        <div class="log-title">${p.name}</div>
        <div class="log-pg">${p.pg} · ${d.short}</div>
      </span>
      <span class="log-state"></span>
    </div>`;
  }).join('');
  el.querySelectorAll('.log-item').forEach(item => {
    item.addEventListener('click', () => selectStep(parseInt(item.dataset.idx)));
  });
}

/* ───────────────────────────────────────────────────
   移动端步骤列表
   ─────────────────────────────────────────────────── */
function renderList() {
  const el = document.getElementById('flowList');
  el.innerHTML = CALL_ORDER.map((pid, i) => {
    const p = processMap[pid];
    return `
    <div class="flow-list-card" data-idx="${i}">
      <div class="card-head">
        <span class="card-num">${i + 1}</span>
        <span class="card-title">${p.name}</span>
        <span class="card-caret" aria-hidden="true">⌄</span>
      </div>
      <div class="card-body">
        <div class="card-desc">${p.desc}</div>
        <div class="card-itto">
          <div class="ci ci-in"><b>输入</b>${p.inputs.join('、')}</div>
          <div class="ci ci-tool"><b>工具与技术</b>${p.tools.join('、')}</div>
          <div class="ci ci-out"><b>输出</b>${p.outputs.join('、')}</div>
        </div>
        <a class="card-def-link" href="definitions.html#${p.id}">查看完整定义 →</a>
      </div>
    </div>`;
  }).join('');
  el.querySelectorAll('.flow-list-card').forEach(card => {
    card.querySelector('.card-def-link').addEventListener('click', e => e.stopPropagation());
    card.addEventListener('click', () => {
      const i = parseInt(card.dataset.idx);
      const wasOpen = card.classList.contains('open');
      el.querySelectorAll('.flow-list-card.open').forEach(c => c.classList.remove('open'));
      if (!wasOpen) card.classList.add('open');
      selectStep(i);
      if (!wasOpen) card.classList.add('open');
    });
  });
}

/* ───────────────────────────────────────────────────
   右侧详情面板
   ─────────────────────────────────────────────────── */
function renderPanel() {
  const el = document.getElementById('flowPanel');
  const cur = state.current;

  // ── 文件检索结果面板 ──
  if (state.search) {
    const s = state.search;
    const hitList = CALL_ORDER.filter(pid => s.hits.has(pid));
    const chips = [];
    if (s.inQ) chips.push(`<span class="search-chip in">输入 · "${s.inQ}" → ${s.inFiles.length} 个文件</span>`);
    if (s.outQ) chips.push(`<span class="search-chip out">输出 · "${s.outQ}" → ${s.outFiles.length} 个文件</span>`);
    const fileChips = [...new Set([...s.inFiles, ...s.outFiles])]
      .map(f => `<span class="out-chip">${f}</span>`).join('');
    el.innerHTML = `
      <div class="panel-step" style="color:#d97706;">文件检索 · 只高亮方框，不显示连线</div>
      <div class="panel-title">检索结果</div>
      <div class="panel-meta">${chips.join('')}</div>
      <div class="panel-section">
        <h4>匹配到的文件</h4>
        <div class="panel-outputs">${fileChips || '<span class="out-chip">无匹配文件</span>'}</div>
      </div>
      <div class="panel-section">
        <h4>命中的子过程（${hitList.length} 个 · 点击可溯源查看）</h4>
        <div class="req-list">${hitList.map(pid => {
          const p = processMap[pid];
          const d = domainMap[p.domain];
          return `<div class="req-item src search-hit-item" data-idx="${CALL_RANK[pid]}">
            <span class="req-check">${CALL_RANK[pid] + 1}</span>
            <div class="req-main">
              <div class="req-outs">${p.name}</div>
              <div class="req-src">${p.pg}过程组 · ${d.name}${s.inQ && s.outQ ? ' · 同时满足输入与输出' : ''}</div>
            </div>
          </div>`;
        }).join('') || '<div class="req-item ext"><span class="req-check">∅</span><div class="req-main"><div class="req-outs">未找到匹配的子过程</div></div></div>'}</div>
      </div>`;
    el.querySelectorAll('.search-hit-item').forEach(item =>
      item.addEventListener('click', () => selectStep(parseInt(item.dataset.idx))));
    return;
  }

  if (cur < 0) {
    el.innerHTML = `
      <div class="panel-intro">
        <h3>怎么用这一页</h3>
        <ul>
          <li><b>列 = 十大管理领域</b>，<b>横向大框 = 五大过程组</b>：每个子过程都放在"所属管理 × 所属过程组"的格子里，一眼看清归属。</li>
          <li><b>节点角标数字</b>为项目实际推进的调用顺序（共 49 个过程全部显示）。</li>
          <li><b>点击任意子过程方框</b>：按它的输入文件溯源 —— 产出这些文件的过程会连一条线过来，<b>连线颜色 = 来源过程所属领域色</b>，线上标注<b>「序号·文件名」</b>；来源清单显示在<b>中间详情面板</b>，点击清单条目可<b>多选</b>，突出对应连线与来源子过程；鼠标悬停连线可查看来源过程全名；来源高亮、其余置灰；<b>再点一次取消</b>。</li>
          <li><b>高频输入文件去重</b>：像"变更请求"这类被 4 个以上过程产出的文件，不再逐一画线，来源过程改用<b>橙色虚线框</b>标记，并在详情面板来源清单中聚合列出，避免连线爆炸。</li>
          <li><b>文件检索</b>：顶部输入【输入文件】/【输出文件】名称点「确定」→ 高亮所有使用 / 产出该文件的子过程（支持部分匹配，不画连线）；两者同时填写取交集。</li>
          <li><b>未选中时不显示任何连接线</b>，画面只保留矩阵布局。</li>
          <li><b>点击「下一步」</b>：按调用顺序逐个推进并自动溯源当前过程。</li>
          <li><b>快捷键</b>：← / → 切换过程，Enter 下一步，Home 重置，Esc 取消选中与检索。</li>
        </ul>
      </div>`;
    return;
  }

  const pid = CALL_ORDER[cur];
  const p = processMap[pid];
  const d = domainMap[p.domain];
  const color = nodeColor(pid);

  const { groups, multi } = inputAnalysis(pid);
  const groupsHtml = groups.map(g => {
    const notes = g.items.map(x => senseNote(x, pid)).filter(Boolean).join('；');
    if (g.src === null) {
      return `<div class="req-item ext">
        <span class="req-check">◇</span>
        <div class="req-main">
          <div class="req-outs">${g.items.join('、')}</div>
          <div class="req-src">外部 / 通用输入（非更早过程的产出）${notes ? ' · ' + notes : ''}</div>
        </div>
      </div>`;
    }
    return `<div class="req-item src pickable" data-key="s:${g.src}" style="--src:${DOMAIN_HEX[processMap[g.src].domain]}">
      <span class="req-check" data-orig="→">→</span>
      <div class="req-main">
        <div class="req-outs">${g.items.join('、')}</div>
        ${notes ? `<div class="req-src">${notes}</div>` : ''}
      </div>
    </div>`;
  }).join('');
  const multiHtml = multi.map(m => `<div class="req-item multi pickable" data-key="m:${m.file}" data-prods="${m.producers.join(',')}" style="--src:#f59e0b">
    <span class="req-check" data-orig="∪">∪</span>
    <div class="req-main">
      <div class="req-outs">${m.file}</div>
      <div class="req-src">高频输入 · 共 ${m.producers.length} 个过程产出 → 来源以虚线标记，不画连线</div>
    </div>
  </div>`).join('');
  const reqItems = groupsHtml + multiHtml ||
    '<div class="req-item src"><span class="req-check">○</span><div class="req-main"><div class="req-outs">无输入 —— 项目起点</div></div></div>';

  el.innerHTML = `
    <div class="panel-step" style="color:${color};">已选中 · 输入溯源 · 第 ${cur + 1} / ${CALL_ORDER.length} 个过程 · ${p.pg}过程组</div>
    <div class="panel-title">${p.name}</div>
    <div class="panel-meta">
      <span class="badge" style="background:${DOMAIN_HEX_BG[p.domain]};color:${DOMAIN_HEX[p.domain]};">${d.name}</span>
      <span class="badge" style="background:#f1f5f9;color:${PG_COLOR[p.pg]};">${p.pg}过程组</span>
    </div>
    <div class="panel-actions">
      <a class="panel-def-link" href="definitions.html#${pid}">📖 查看完整定义</a>
      <a class="panel-def-link" href="knowledge-detail.html?area=${p.domain}">🎓 本领域知识详解</a>
    </div>
    <div class="panel-situation">${p.desc}</div>
    <div class="panel-section panel-itto">
      <h4>完整输入输出（ITTO）</h4>
      ${ittoCardHtml(p)}
    </div>
    <div class="panel-section">
      <h4>输入来源（点击条目可多选溯源）</h4>
      <div class="req-list two-col">${reqItems}</div>
    </div>`;

  // 输入来源清单显示在详情面板底部，两列排布，条目可点击多选
  el.querySelectorAll('.req-item.pickable').forEach(item => {
    item.addEventListener('click', () => {
      const k = item.dataset.key;
      if (state.picked.has(k)) state.picked.delete(k);
      else state.picked.add(k);
      applyPick();
    });
  });
  applyPick();
}

/* 应用多选高亮：选中项 → 对应连线 / 来源节点突出，其余淡化；无选中 → 恢复 */
function applyPick() {
  const pid = state.current >= 0 ? CALL_ORDER[state.current] : null;
  const any = !!pid && state.picked.size > 0;
  const nodeIds = new Set();
  if (any) {
    const { multi } = inputAnalysis(pid);
    state.picked.forEach(k => {
      if (k.startsWith('s:')) nodeIds.add(k.slice(2));
      else {
        const m = multi.find(x => 'm:' + x.file === k);
        if (m) m.producers.forEach(id => nodeIds.add(id));
      }
    });
  }
  document.querySelectorAll('#flowEdges .flow-edge.input').forEach(p => {
    const on = any && state.picked.has('s:' + p.dataset.src);
    p.classList.toggle('picked', on);
    p.classList.toggle('dimmed', any && !on);
  });
  document.querySelectorAll('#flowEdgeLabels [data-src]').forEach(l =>
    l.classList.toggle('dimmed', any && !state.picked.has('s:' + l.dataset.src)));
  document.querySelectorAll('.flow-node').forEach(n => {
    const rel = n.classList.contains('dep') || n.classList.contains('multi-src');
    const on = any && rel && nodeIds.has(n.dataset.step);
    n.classList.toggle('picked', on);
    n.classList.toggle('dimmed', any && rel && !on);
  });
  document.querySelectorAll('.req-item.pickable').forEach(item => {
    const on = state.picked.has(item.dataset.key);
    item.classList.toggle('picked', on);
    const chk = item.querySelector('.req-check');
    if (chk) chk.textContent = on ? '✓' : chk.dataset.orig;
  });
}

/* ───────────────────────────────────────────────────
   单过程完整 ITTO 卡片
   ─────────────────────────────────────────────────── */
const ITTO_ICONS = {
  in:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>',
  tool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  out:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>'
};

function ittoCardHtml(p) {
  const d = domainMap[p.domain];
  const block = (cls, icon, label, list) => `
    <div class="itto-block ${cls}">
      <div class="label">${icon}${label}<span class="itto-num">${(list || []).length}</span></div>
      <ul>${(list || []).map(x => ittoLiHtml(x, p.id)).join('')}</ul>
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
}

/* ITTO 子条目：命中【十大管理定义】数据（文件或工具解释）时渲染为可点击条目；
   同名不同义的文件（如"协议"）按所属过程 pid 路由到对应定义条目 */
function escAttr(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function defResolvable(name, pid) {
  if (typeof resolveDefId !== 'undefined' && resolveDefId(name, pid)) return true;
  if (typeof TOOL_LEGENDS !== 'undefined' && TOOL_LEGENDS[name]) return true;
  return false;
}
function ittoLiHtml(name, pid) {
  const safe = escAttr(name);
  const fid = (typeof resolveDefId !== 'undefined') ? resolveDefId(name, pid) : null;
  const dit = (fid && typeof DEF_ITEMS !== 'undefined') ? DEF_ITEMS.find(i => i.id === fid) : null;
  const tip = dit ? `点击查看定义速查 · 此处指「${dit.title}」` : '点击查看定义速查';
  return defResolvable(name, pid)
    ? `<li class="def-clickable" data-def="${safe}" data-pid="${pid || ''}" title="${escAttr(tip)}">${safe}</li>`
    : `<li>${safe}</li>`;
}

/* 同名不同义文件：返回"文件名＝实际所指"的标注（无歧义返回空串） */
function senseNote(name, pid) {
  if (typeof DEF_NAME_CONTEXT === 'undefined' || !DEF_NAME_CONTEXT[name]) return '';
  if (typeof resolveDefId === 'undefined' || typeof DEF_ITEMS === 'undefined') return '';
  const it = DEF_ITEMS.find(i => i.id === resolveDefId(name, pid));
  return it ? `${name}＝${it.title}` : '';
}

/* ───────────────────────────────────────────────────
   定义速查悬浮容器：点击 ITTO 子条目，在详情面板区域
   弹出【十大管理定义】页面对应条目的右侧正文内容
   ─────────────────────────────────────────────────── */
let popoverName = null;
let popoverPid = null;

/* 文件 / 过程条目正文（与 definitions.html renderEntry 同构，纵向堆叠） */
function defEntryHtml(it) {
  const d = domainMap[it.domain];
  const badge = (text, bg, color) => `<span class="badge" style="background:${bg};color:${color};">${text}</span>`;
  const kindBadge = it.kind === 'process'
    ? badge('管理过程', '#f1f3f5', '#4b5563')
    : badge('关键文件', '#fef3c7', '#92400e');
  const fileCatBadge = it.kind === 'file'
    ? (typeof DEF_PLAN_IDS !== 'undefined' && DEF_PLAN_IDS.indexOf(it.id) >= 0
        ? badge('项目管理计划组成部分', '#dbeafe', '#1d4ed8')
        : badge('项目文件', '#f1f5f9', '#475569'))
    : '';
  const domainBadge = d ? badge(d.name, d.bg, d.color) : '';
  const pgBadge = it.pg ? badge(it.pg + '过程组', '#eef2ff', '#4338ca') : '';
  return `
    <div class="dp-head">
      <div class="dp-badges">${kindBadge}${fileCatBadge}${domainBadge}${pgBadge}</div>
      <h3>${escAttr(it.title)}</h3>
      <button class="dp-close" title="关闭 (Esc)">×</button>
    </div>
    <div class="dp-block dp-plain">
      <b>💬 大白话解释</b>
      <p>${escAttr(it.plain)}</p>
      <div class="dp-example"><b>🌰 现实举例：</b>${escAttr(it.example)}</div>
    </div>
    <div class="dp-block"><b>📖 官方定义</b><p>${escAttr(it.official)}</p></div>
    <div class="dp-block dp-problem"><b>🎯 解决什么问题</b><p>${escAttr(it.problem)}</p></div>
    ${it.sample ? `<div class="dp-block dp-sample"><b>📄 示例文件格式</b><div class="dp-sample-box">${it.sample}</div></div>` : ''}
    <a class="dp-full" href="definitions.html#${it.id}">在「十大管理定义」中查看完整内容 →</a>`;
}

/* 工具 / 技术条目正文（与 definitions.html renderTool 同构） */
function defToolHtml(name) {
  const desc = TOOL_LEGENDS[name];
  const isTool = (typeof TOOL_KIND !== 'undefined' && TOOL_KIND[name]) === 'tool';
  const pids = (typeof TOOL_PROCESS_INDEX !== 'undefined' && TOOL_PROCESS_INDEX[name]) || [];
  const usage = pids.map(pid => {
    const p = processMap[pid];
    return p ? `<a class="dp-proc-chip" href="definitions.html#${pid}">${escAttr(p.name)}</a>` : '';
  }).join('');
  return `
    <div class="dp-head">
      <div class="dp-badges">
        ${isTool ? '<span class="badge" style="background:#e0f2fe;color:#0369a1;">🔧 工具 · 有形载体</span>'
                 : '<span class="badge" style="background:#ede9fe;color:#6d28d9;">🧠 技术 · 方法技能</span>'}
        <span class="badge" style="background:#f1f3f5;color:#4b5563;">${pids.length} 个过程使用</span>
      </div>
      <h3>${escAttr(name)}</h3>
      <button class="dp-close" title="关闭 (Esc)">×</button>
    </div>
    <div class="dp-block dp-plain"><b>💬 它是什么</b><p>${escAttr(desc)}</p></div>
    <div class="dp-block"><b>🧭 怎么区分</b>
      <p>${isTool
        ? '工具是有形的载体：软件系统、模板表格、图形清单、会议与招标等形式。判断口诀：<strong>能直接打开、填写、拿来用。</strong>'
        : '技术是无形的做法：分析、估算、计算、评审、沟通的方法与技能。判断口诀：<strong>是一套怎么做的套路，照着步骤执行。</strong>'}</p>
    </div>
    ${pids.length ? `<div class="dp-block"><b>📍 在哪些过程中使用</b><div class="dp-proc-chips">${usage}</div></div>` : ''}
    <a class="dp-full" href="definitions.html#tool-${encodeURIComponent(name)}">在「十大管理定义」中查看完整内容 →</a>`;
}

/* 按名称 + 过程场景查找并返回正文 HTML；未命中定义返回 null */
function defLookupHtml(name, pid) {
  const fid = (typeof resolveDefId !== 'undefined') ? resolveDefId(name, pid) : null;
  if (fid) {
    const it = DEF_ITEMS.find(i => i.id === fid);
    if (it) return defEntryHtml(it);
  }
  if (typeof TOOL_LEGENDS !== 'undefined' && TOOL_LEGENDS[name]) return defToolHtml(name);
  return null;
}

function openDefPopover(name, pid) {
  const html = defLookupHtml(name, pid);
  if (!html) return;
  const pop = document.getElementById('defPopover');
  pop.innerHTML = html;
  pop.hidden = false;
  popoverName = name;
  popoverPid = pid || '';
  // 悬浮容器显示在右侧画布区域：水平居中偏左，加宽容器
  const bodyEl = document.querySelector('.flow-body');
  const area = document.querySelector('.flow-canvas-area');
  const br = bodyEl.getBoundingClientRect(), ar = area.getBoundingClientRect();
  const w = Math.min(820, Math.max(480, ar.width - 32));
  const h = Math.min(680, ar.height - 32);
  pop.style.left = Math.max(ar.left - br.left + 8,
    ar.left - br.left + (ar.width - w) / 2 - 40) + 'px';
  pop.style.top = (ar.top - br.top + (ar.height - h) / 2) + 'px';
  pop.style.width = w + 'px';
  pop.style.height = h + 'px';
  pop.scrollTop = 0;
  // 标记当前打开的条目（同名不同义按场景区分）
  document.querySelectorAll('#flowPanel li.def-clickable').forEach(li =>
    li.classList.toggle('dp-active', li.dataset.def === name && (li.dataset.pid || '') === popoverPid));
}

function closeDefPopover() {
  const pop = document.getElementById('defPopover');
  if (pop.hidden) return;
  pop.hidden = true;
  pop.innerHTML = '';
  popoverName = null;
  popoverPid = null;
  document.querySelectorAll('#flowPanel li.def-clickable.dp-active').forEach(li => li.classList.remove('dp-active'));
}

function toggleDefPopover(name, pid) {
  if (popoverName === name && popoverPid === (pid || '')) closeDefPopover();
  else openDefPopover(name, pid);
}

/* ───────────────────────────────────────────────────
   状态应用
   ─────────────────────────────────────────────────── */
function applyStates() {
  closeDefPopover();   // 切换选中 / 检索 / 重置时收起定义悬浮容器
  const cur = state.current;
  const pid = cur >= 0 ? CALL_ORDER[cur] : null;
  const srcSet = pid ? sourceProcIds(pid) : null;
  const multiSet = pid ? multiSrcIds(pid) : null;
  const search = state.search;

  document.querySelectorAll('.flow-node').forEach(n => {
    const id = n.dataset.step;
    n.classList.remove('selected', 'dep', 'dim', 'multi-src', 'search-hit', 'picked', 'dimmed');
    if (search) {
      n.classList.add(search.hits.has(id) ? 'search-hit' : 'dim');
      return;
    }
    if (pid === null) return;
    if (id === pid) n.classList.add('selected');
    else if (srcSet.has(id)) n.classList.add('dep');
    else if (multiSet.has(id)) n.classList.add('multi-src');
    else n.classList.add('dim');
  });

  renderEdges(pid);
  updatePgIndicator();

  document.querySelectorAll('.log-item').forEach(item => {
    const i = parseInt(item.dataset.idx);
    const id = CALL_ORDER[i];
    item.classList.toggle('current', i === cur);
    item.classList.toggle('search-hit', !!search && search.hits.has(id));
    item.classList.toggle('dim',
      search ? !search.hits.has(id)
             : pid !== null && i !== cur && !srcSet.has(id) && !multiSet.has(id));
    const st = item.querySelector('.log-state');
    if (st) st.textContent = search
      ? (search.hits.has(id) ? '检索命中' : '')
      : pid !== null ? (srcSet.has(id) ? '输入来源' : multiSet.has(id) ? '高频来源' : '') : '';
  });

  document.querySelectorAll('.flow-list-card').forEach(card => {
    const i = parseInt(card.dataset.idx);
    const id = CALL_ORDER[i];
    card.classList.toggle('active', i === cur);
    card.classList.toggle('search-hit', !!search && search.hits.has(id));
    card.classList.toggle('dim',
      search ? !search.hits.has(id)
             : pid !== null && i !== cur && !srcSet.has(id));
  });

  const counter = document.getElementById('stepCounter');
  counter.textContent = search
    ? `检索命中 ${search.hits.size} / ${CALL_ORDER.length} 个过程`
    : pid === null
      ? `未选中 · 共 ${CALL_ORDER.length} 个过程`
      : `第 ${cur + 1} / ${CALL_ORDER.length} 个过程`;
  document.getElementById('btnPrev').disabled = cur < 0;
  document.getElementById('btnNext').disabled = cur >= CALL_ORDER.length - 1;
}

/* ───────────────────────────────────────────────────
   文件检索：输入文件 / 输出文件 → 高亮命中子过程（不画线）
   ─────────────────────────────────────────────────── */
function dropSearch() {
  state.search = null;
  document.getElementById('inFileQuery').value = '';
  document.getElementById('outFileQuery').value = '';
}

function runFileSearch() {
  const inQ = document.getElementById('inFileQuery').value.trim();
  const outQ = document.getElementById('outFileQuery').value.trim();
  if (!inQ && !outQ) { dropSearch(); clearPick(); applyStates(); renderPanel(); return; }
  const inRes = inQ ? searchByFile(inQ, 'in') : null;
  const outRes = outQ ? searchByFile(outQ, 'out') : null;
  let hits = inRes ? inRes.hits : outRes.hits;
  if (inRes && outRes) hits = new Set([...inRes.hits].filter(x => outRes.hits.has(x)));
  state.search = {
    inQ, outQ,
    inFiles: inRes ? inRes.files : [],
    outFiles: outRes ? outRes.files : [],
    hits
  };
  clearPick();
  state.current = -1;
  applyStates();
  renderPanel();
  const first = CALL_ORDER.find(pid => hits.has(pid));
  if (first) scrollFollow(CALL_RANK[first]);
}

/* ───────────────────────────────────────────────────
   交互：选中 / 顺序步进（进入任一模式都会退出检索高亮）
   ─────────────────────────────────────────────────── */
function selectStep(i) {
  dropSearch();
  clearPick();
  i = Math.max(-1, Math.min(CALL_ORDER.length - 1, i));
  if (state.current === i) {          // 再点一次同一节点：取消选中
    state.current = -1;
    applyStates();
    renderPanel();
    return;
  }
  state.current = i;
  applyStates();
  renderPanel();
  scrollFollow(i);
}

function goNext() {
  if (state.current >= CALL_ORDER.length - 1) return;
  dropSearch();
  clearPick();
  state.current++;
  applyStates();
  renderPanel();
  flashExecuted(CALL_ORDER[state.current]);
  scrollFollow(state.current);
}

function flashExecuted(pid) {
  const n = document.querySelector(`.flow-node[data-step="${pid}"]`);
  if (!n) return;
  n.classList.add('executing');
  setTimeout(() => n.classList.remove('executing'), 1300);
}

function goPrev() {
  if (state.current < 0) return;
  dropSearch();
  clearPick();
  state.current--;
  applyStates();
  renderPanel();
  if (state.current >= 0) scrollFollow(state.current);
}

function reset() {
  dropSearch();
  clearPick();
  state.current = -1;
  applyStates();
  renderPanel();
  document.getElementById('canvasWrap').scrollTo({ left: 0, top: 0, behavior: 'smooth' });
}

function scrollFollow(i) {
  const p = POS[CALL_ORDER[i]];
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
  const logItem = document.querySelector(`.log-item[data-idx="${i}"]`);
  if (logItem) logItem.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ───────────────────────────────────────────────────
   缩放
   ─────────────────────────────────────────────────── */
const ZOOM_MIN = 0.3, ZOOM_MAX = 2;

// anchor: 可选，{x, y} 为相对 canvasWrap 视口的锚点坐标（缩放时该点保持不动）；缺省为视口中心
function setScale(s, anchor) {
  s = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, s));
  const wrap = document.getElementById('canvasWrap');
  const canvas = document.getElementById('flowCanvas');
  const ax = anchor ? anchor.x : wrap.clientWidth / 2;
  const ay = anchor ? anchor.y : wrap.clientHeight / 2;
  const cx = (wrap.scrollLeft + ax) / state.scale;
  const cy = (wrap.scrollTop + ay) / state.scale;
  state.scale = s;
  canvas.style.transform = `scale(${s})`;
  canvas.style.width = LAYOUT.canvasW * s + 'px';
  canvas.style.height = LAYOUT.canvasH * s + 'px';
  requestAnimationFrame(() => {
    wrap.scrollLeft = Math.max(0, cx * s - ax);
    wrap.scrollTop = Math.max(0, cy * s - ay);
  });
  document.getElementById('zoomSlider').value = Math.round(s * 100);
  document.getElementById('zoomPct').textContent = Math.round(s * 100) + '%';
}

/* 滚轮缩放：鼠标悬停在画布区域时，滚动 = 以鼠标位置为中心放大/缩小 */
function initWheelZoom() {
  const wrap = document.getElementById('canvasWrap');
  wrap.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = wrap.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    setScale(state.scale * factor, {
      x: Math.min(Math.max(0, e.clientX - rect.left), rect.width),
      y: Math.min(Math.max(0, e.clientY - rect.top), rect.height)
    });
  }, { passive: false });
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
  wrap.addEventListener('click', e => {
    if (dragMoved) { e.stopPropagation(); e.preventDefault(); }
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

  document.querySelectorAll('.flow-node').forEach(n => {
    n.addEventListener('click', () => selectStep(CALL_RANK[n.dataset.step]));
  });

  document.getElementById('btnNext').addEventListener('click', goNext);
  document.getElementById('btnPrev').addEventListener('click', goPrev);
  document.getElementById('btnReset').addEventListener('click', reset);

  document.getElementById('btnSearchOk').addEventListener('click', runFileSearch);
  document.getElementById('btnSearchClear').addEventListener('click', () => {
    dropSearch(); applyStates(); renderPanel();
  });

  // ITTO 子条目点击 → 弹出定义速查悬浮容器（事件委托，面板重渲染后仍有效）
  document.getElementById('flowPanel').addEventListener('click', e => {
    const li = e.target.closest('li.def-clickable');
    if (li) toggleDefPopover(li.dataset.def, li.dataset.pid);
  });
  document.getElementById('defPopover').addEventListener('click', e => {
    if (e.target.closest('.dp-close')) closeDefPopover();
  });
  window.addEventListener('resize', closeDefPopover);
  ['inFileQuery', 'outFileQuery'].forEach(id => {
    document.getElementById(id).addEventListener('keydown', e => {
      if (e.key === 'Enter') runFileSearch();
    });
  });

  document.getElementById('zoomSlider').addEventListener('input', e => setScale(e.target.value / 100));
  document.getElementById('zoomIn').addEventListener('click', () => setScale(state.scale + 0.1));
  document.getElementById('zoomOut').addEventListener('click', () => setScale(state.scale - 0.1));
  document.getElementById('zoomFit').addEventListener('click', fitWidth);
  initCanvasDrag();
  initWheelZoom();

  document.addEventListener('keydown', e => {
    if (['INPUT', 'SELECT', 'BUTTON', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.key === 'Escape') {
      if (popoverName) { closeDefPopover(); return; }   // 优先关闭定义悬浮容器
      const had = state.search || state.current >= 0;
      dropSearch();
      clearPick();
      state.current = -1;
      if (had) { applyStates(); renderPanel(); }
      return;
    }
    if (e.code === 'Enter') { goNext(); }
    else if (e.code === 'ArrowRight') {
      const from = state.current >= 0 ? state.current : -1;
      if (from + 1 < CALL_ORDER.length) selectStep(from + 1);
    }
    else if (e.code === 'ArrowLeft') {
      const from = state.current >= 0 ? state.current : CALL_ORDER.length;
      if (from - 1 >= 0) selectStep(from - 1);
    }
    else if (e.code === 'Home') { reset(); }
  });

  // 仅在首次进入时适应宽度；窗口尺寸变化不覆盖用户手动缩放
  fitWidth();
}

initFlow();
