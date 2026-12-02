/* ═══════════════════════════════════════════════════
   共享行为：公共滚动消息播放条 + 顶部导航高亮
   每页通过 <body data-page="..."> 声明当前页
   ═══════════════════════════════════════════════════ */

/* ── 公共滚动消息播放条：注入到每一页顶部导航之上 ── */
(function () {
  var header = document.querySelector('header.app-topbar');
  if (!header || document.getElementById('noticeBar')) return;

  /* 关闭状态仅在同标签页跳转时保持；刷新页面则清除并恢复显示 */
  try {
    if (sessionStorage.getItem('noticeClosed') === '1') {
      var navEntry = performance.getEntriesByType('navigation')[0];
      if (navEntry && navEntry.type === 'reload') {
        sessionStorage.removeItem('noticeClosed');
      } else {
        document.documentElement.style.setProperty('--notice-h', '0px');
        return;
      }
    }
  } catch (e) { /* 隐私模式下 storage/performance 不可用，忽略 */ }

  var msgs = [
    '本站核心价值是梳理知识的逻辑关系、过程先后、依赖、输入输出与回环。知识内部的定义与举例仅作参考帮助理解，非官方口径。备考与引用请【以课本为准】'
  ];

  var segHtml = msgs.map(function (m) {
    return '<span class="notice-seg">' + m + '<i class="notice-sep"></i></span>';
  }).join('');

  var bar = document.createElement('div');
  bar.id = 'noticeBar';
  bar.className = 'notice-bar';
  bar.setAttribute('role', 'status');
  bar.innerHTML =
    '<span class="notice-badge">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>' +
      '提示' +
    '</span>' +
    '<div class="notice-viewport">' +
      /* 内容重复两份，配合 translateX(-50%) 实现无缝循环滚动 */
      '<div class="notice-track">' + segHtml + segHtml + '</div>' +
    '</div>' +
    '<button class="notice-close" type="button" aria-label="关闭提示" title="关闭提示">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
    '</button>';

  bar.querySelector('.notice-close').addEventListener('click', function () {
    bar.remove();
    /* 公告条移除后，导航栏及各页吸顶偏移自动复位（当前会话内保持关闭，刷新后恢复显示） */
    document.documentElement.style.setProperty('--notice-h', '0px');
    try { sessionStorage.setItem('noticeClosed', '1'); } catch (e) {}
  });

  header.parentNode.insertBefore(bar, header);
})();
(function () {
  var page = document.body.dataset.page;
  document.querySelectorAll('.nav-item[data-nav]').forEach(function (a) {
    if (a.dataset.nav === page) {
      a.classList.add('active');
      a.setAttribute('aria-current', 'page');
    }
  });
})();
