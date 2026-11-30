/* ═══════════════════════════════════════════════════
   全景图流程数据：30 步主线（覆盖全部 49 个过程）
   ───────────────────────────────────────────────────
   覆盖校验：26 个单过程步 + 4 个复合步（23 个过程）= 49 ✓
   ═══════════════════════════════════════════════════ */

const PROCESS_GROUPS_ORDER = ['启动', '规划', '执行', '监控', '收尾'];

const STEPS = [
  // ── 启动 ──
  { id:'s1',  pg:'启动', title:'制定项目章程',
    processes:['p1'],
    actor:'发起人签发 · 项目经理接手',
    situation:'项目还只是一个想法或一纸合同，需要有人正式说"立项了"，并指定一个有权调动资源的项目经理。',
    outputs:null, deps:[], parallel:false, optional:false,
    col:0, row:0 },

  { id:'s2',  pg:'启动', title:'识别干系人',
    processes:['p46'],
    actor:'项目经理',
    situation:'项目要动了，先搞清楚谁会受影响、谁能影响项目——支持的要管理期望，反对的要提前应对。',
    outputs:null, deps:['s1'], parallel:false, optional:false,
    col:0, row:1 },

  // ── 规划（范围链） ──
  { id:'s3',  pg:'规划', title:'制定各子管理计划',
    processes:['p8','p14','p20','p24','p27','p33','p36','p43','p47'],
    actor:'项目经理 · 各领域负责人',
    situation:'动手做事之前，先定"规矩"：范围怎么管、进度怎么排、钱怎么算、风险怎么对待……9 个领域各写一份"方法论说明书"。',
    outputs:null, deps:['s2'], parallel:false, optional:false,
    col:1, row:0 },

  { id:'s4',  pg:'规划', title:'收集需求',
    processes:['p9'],
    actor:'项目经理 · 团队',
    situation:'和干系人坐下来问：你到底要什么？访谈、问卷、研讨会一起上，把诉求白纸黑字记下来。',
    outputs:null, deps:['s3'], parallel:false, optional:false,
    col:1, row:1 },

  { id:'s5',  pg:'规划', title:'定义范围',
    processes:['p10'],
    actor:'项目经理',
    situation:'需求太多太杂，现在划边界：哪些这次做、哪些不做，写进范围说明书防扯皮。',
    outputs:null, deps:['s4'], parallel:false, optional:false,
    col:1, row:2 },

  { id:'s6',  pg:'规划', title:'创建WBS',
    processes:['p11'],
    actor:'项目经理 · 团队',
    situation:'把要交付的东西逐层拆成工作包——拆到"可分工、可估算、可控制"。这是后面排进度、算成本的地基。',
    outputs:null, deps:['s5'], parallel:false, optional:false,
    col:1, row:3 },

  // ── 规划（进度成本链） ──
  { id:'s7',  pg:'规划', title:'定义活动',
    processes:['p15'],
    actor:'团队',
    situation:'每个工作包再细分为具体"活动"，列出活动清单和里程碑，进度估算从这里开始。',
    outputs:null, deps:['s6'], parallel:false, optional:false,
    col:2, row:3 },

  { id:'s8',  pg:'规划', title:'排列活动顺序',
    processes:['p16'],
    actor:'项目经理 · 团队',
    situation:'定先后：哪些必须先做、哪些能同时做，画出进度网络图。',
    outputs:null, deps:['s7'], parallel:false, optional:false,
    col:2, row:4 },

  { id:'s9',  pg:'规划', title:'估算活动资源',
    processes:['p28'],
    actor:'项目经理 · 团队',
    situation:'每项活动要什么人、什么设备、多少量——先算清资源才好算工期。',
    outputs:null, deps:['s8'], parallel:false, optional:false,
    col:2, row:5 },

  { id:'s10', pg:'规划', title:'估算活动持续时间',
    processes:['p17'],
    actor:'团队',
    situation:'结合资源和风险，估出每项活动要干多久（常用三点估算）。',
    outputs:null, deps:['s9'], parallel:false, optional:false,
    col:2, row:6 },

  { id:'s11', pg:'规划', title:'制定进度计划',
    processes:['p18'],
    actor:'项目经理',
    situation:'把活动串成整张项目时间表，找关键路径，形成进度基准——以后进度超没超就比它。',
    outputs:null, deps:['s10'], parallel:false, optional:false,
    col:2, row:7 },

  { id:'s12', pg:'规划', title:'估算成本',
    processes:['p21'],
    actor:'项目经理 · 团队',
    situation:'给每项活动标价：人天、设备、材料，自下而上汇总。',
    outputs:null, deps:['s11'], parallel:false, optional:false,
    col:3, row:7 },

  { id:'s13', pg:'规划', title:'制定预算',
    processes:['p22'],
    actor:'项目经理 · 发起人批准',
    situation:'汇总活动成本、加上应急储备，形成经批准的成本基准（S 曲线）。至此范围/进度/成本三大基准齐了。',
    outputs:null, deps:['s12'], parallel:false, optional:false,
    col:3, row:8 },

  // ── 规划（风险分支 · 并行） ──
  { id:'s14', pg:'规划', title:'识别风险',
    processes:['p37'],
    actor:'项目经理 · 团队',
    situation:'WBS 一出就该问：哪里可能出岔子？头脑风暴、访谈，把风险记进登记册。（可与进度成本链并行）',
    outputs:null, deps:['s6'], parallel:true, optional:false,
    col:4, row:0 },

  { id:'s15', pg:'规划', title:'实施定性风险分析',
    processes:['p38'],
    actor:'项目经理 · 团队',
    situation:'给每个风险打"概率×影响"分，排出优先级——资源有限，先管最狠的。',
    outputs:null, deps:['s14'], parallel:true, optional:false,
    col:4, row:1 },

  { id:'s16', pg:'规划', title:'实施定量风险分析',
    processes:['p39'],
    actor:'分析师',
    situation:'（小项目可裁剪）用蒙特卡洛模拟把风险翻译成钱和天数的整体敞口。',
    outputs:null, deps:['s15'], parallel:true, optional:true,
    col:4, row:2 },

  { id:'s17', pg:'规划', title:'规划风险应对',
    processes:['p40'],
    actor:'项目经理 · 团队',
    situation:'对高优先级风险定策略：规避、转移、减轻、接受，写清谁负责、花多少钱。',
    outputs:null, deps:['s15'], parallel:true, optional:false,
    col:4, row:3 },

  // ── 规划（汇聚点） ──
  { id:'s18', pg:'规划', title:'制定项目管理计划',
    processes:['p2'],
    actor:'项目经理',
    situation:'把子计划 + 三大基准装订成项目"宪法"，评审批准后，执行阶段照此办事。',
    outputs:null, deps:['s13','s17'], parallel:false, optional:false,
    col:4, row:5 },

  // ── 执行 ──
  { id:'s19', pg:'执行', title:'获取资源',
    processes:['p29'],
    actor:'项目经理',
    situation:'计划批了，开始"招兵买马"：谈判要人、采购设备，把合适的人放到合适的位置。',
    outputs:null, deps:['s18'], parallel:false, optional:false,
    col:5, row:6 },

  { id:'s20', pg:'执行', title:'指导与管理项目工作',
    processes:['p3'],
    actor:'项目经理 · 团队',
    situation:'执行阶段的枢纽：按图施工，分配任务、执行工作，产出可交付成果，同时源源不断产生工作绩效数据。',
    outputs:null, deps:['s18','s19'], parallel:false, optional:false,
    col:5, row:7 },

  { id:'s21', pg:'执行', title:'建设与管理团队',
    processes:['p30','p31'],
    actor:'项目经理',
    situation:'人到位后：培训、团建提升能力；跟踪表现、反馈辅导、解决冲突。',
    outputs:null, deps:['s19'], parallel:true, optional:false,
    col:6, row:2 },

  { id:'s22', pg:'执行', title:'管理质量',
    processes:['p25'],
    actor:'质量团队',
    situation:'不等结果出来才检查——通过过程审计和质量保证活动，让"做的方式"本身合格。',
    outputs:null, deps:['s20'], parallel:true, optional:false,
    col:6, row:3 },

  { id:'s23', pg:'执行', title:'管理沟通',
    processes:['p34'],
    actor:'项目经理',
    situation:'按计划把对的信息在对的时间给对的人，保证信息流动。',
    outputs:null, deps:['s20'], parallel:true, optional:false,
    col:6, row:4 },

  { id:'s24', pg:'执行', title:'管理干系人参与',
    processes:['p48'],
    actor:'项目经理',
    situation:'让支持的人继续支持、让反对的人别捣乱：沟通协作、满足合理需求、解决问题。',
    outputs:null, deps:['s20'], parallel:true, optional:false,
    col:6, row:5 },

  { id:'s25', pg:'执行', title:'实施采购',
    processes:['p44'],
    actor:'采购团队',
    situation:'发布招标、评标定标、签合同——把外购的东西真正买进来。',
    outputs:null, deps:['s18'], parallel:true, optional:false,
    col:6, row:7 },

  { id:'s26', pg:'执行', title:'实施风险应对',
    processes:['p41'],
    actor:'项目经理 · 风险负责人',
    situation:'把纸面上的应对计划变成行动，别等风险爆发了才想起来。',
    outputs:null, deps:['s20'], parallel:true, optional:false,
    col:6, row:8 },

  { id:'s27', pg:'执行', title:'管理项目知识',
    processes:['p4'],
    actor:'项目经理 · 团队',
    situation:'边干边学：收集经验教训、分享知识，沉淀为组织过程资产。',
    outputs:null, deps:['s20'], parallel:true, optional:false,
    col:6, row:9 },

  // ── 监控（横贯带） ──
  { id:'s28', pg:'监控', title:'全程监控：数据→信息→报告',
    processes:['p5','p13','p19','p23','p32','p35','p42','p45','p49'],
    actor:'项目经理 · 各控制负责人',
    situation:'从执行开始就贯穿全程：采集绩效数据→加工成信息→汇总成报告，范围/进度/成本/风险……十个领域同时盯着偏差。',
    outputs:['工作绩效信息','工作绩效报告'],
    deps:['s20'], parallel:true, optional:false,
    col:7, row:0 },

  { id:'s29', pg:'监控', title:'核实·验收·变更控制',
    processes:['p26','p12','p6'],
    actor:'客户 · CCB · 项目经理',
    situation:'成果做出来先测试核实（控制质量），再请客户验收（确认范围）；任何要动基准的变更都必须过 CCB 审批——批准后回到 s18 更新计划重规划。',
    outputs:['核实的可交付成果','验收的可交付成果','批准的变更请求','变更日志'],
    deps:['s20','s28'], parallel:true, optional:false,
    col:7, row:1 },

  // ── 收尾 ──
  { id:'s30', pg:'收尾', title:'结束项目或阶段',
    processes:['p7'],
    actor:'项目经理 · 发起人',
    situation:'最终验收移交、释放资源、归档经验教训，给项目画句号。',
    outputs:null, deps:['s29'], parallel:false, optional:false,
    col:8, row:7 }
];

// 回环边：s29 批准后回到 s18 更新基准
const LOOPS = [
  { from:'s29', to:'s18', label:'批准的变更 → 更新基准' }
];

// 监控带与执行阶段的并行关联（装饰性虚线，非严格依赖）
const BAND_PARALLEL_LINKS = [
  { from:'s28', to:'s20', label:'全程并行' }
];

// 每步的关键产出物（执行台门控清单用；标签化简称，完整 ITTO 见 data.js）
const KEY_OUTPUTS = {
  s1:  ['项目章程'],
  s2:  ['干系人登记册'],
  s3:  ['9 个子管理计划'],
  s4:  ['需求文件', '需求跟踪矩阵'],
  s5:  ['项目范围说明书'],
  s6:  ['范围基准（WBS）'],
  s7:  ['活动清单', '里程碑清单'],
  s8:  ['项目进度网络图'],
  s9:  ['资源需求'],
  s10: ['持续时间估算'],
  s11: ['进度基准'],
  s12: ['成本估算'],
  s13: ['成本基准'],
  s14: ['风险登记册'],
  s15: ['风险优先级排序'],
  s16: ['量化风险报告'],
  s17: ['风险应对计划'],
  s18: ['项目管理计划'],
  s19: ['项目团队派工单', '资源日历'],
  s20: ['可交付成果', '工作绩效数据'],
  s21: ['团队绩效评价'],
  s22: ['质量报告'],
  s23: ['项目沟通记录'],
  s24: ['干系人问题解决记录'],
  s25: ['选定的卖方', '协议'],
  s26: ['风险应对措施执行'],
  s27: ['经验教训登记册'],
  s28: ['工作绩效信息', '工作绩效报告'],
  s29: ['验收的可交付成果', '批准的变更请求'],
  s30: ['最终成果移交', '经验教训归档']
};

// 布局常量
const LAYOUT = {
  nodeW: 196,
  nodeH: 60,
  groupNodeH: 72,
  colX: [36, 270, 500, 730, 960, 1190, 1420, 1650, 1880],
  rowY: 140,
  rowPitch: 76,
  band: { x: 22, y: 28, w: 2072, h: 84 },
  canvasW: 2116,   // colX[8] + nodeW + 40
  canvasH: 920     // rowY + 9*rowPitch + nodeH + 40
};

// 索引
const stepMap = Object.fromEntries(STEPS.map(s => [s.id, s]));
const stepIndex = Object.fromEntries(STEPS.map((s, i) => [s.id, i]));

// 自检：49 过程全覆盖
(function selfCheck() {
  const seen = new Set();
  STEPS.forEach(s => s.processes.forEach(p => {
    if (seen.has(p)) console.warn('[flow-data] 重复过程:', p, '在步骤', s.id);
    seen.add(p);
  }));
  const all = new Set(PROCESSES.map(p => p.id));
  const missing = [...all].filter(p => !seen.has(p));
  if (missing.length) console.warn('[flow-data] 未覆盖过程:', missing);
  if (seen.size !== 49) console.warn('[flow-data] 覆盖数:', seen.size, '期望 49');
})();
