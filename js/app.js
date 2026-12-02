/* ═══════════════════════════════════════════════════
   共享行为：顶部导航高亮
   每页通过 <body data-page="..."> 声明当前页
   ═══════════════════════════════════════════════════ */
(function () {
  var page = document.body.dataset.page;
  document.querySelectorAll('.nav-item[data-nav]').forEach(function (a) {
    if (a.dataset.nav === page) {
      a.classList.add('active');
      a.setAttribute('aria-current', 'page');
    }
  });
})();
