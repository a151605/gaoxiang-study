# AiIndexCode · 页面分区与代码索引

为「高项学习」网站各页面建立 **专有名词 → 代码片段** 的对照索引，供后续精准修改使用。

## 使用方式

1. 每个页面对应一个 `<页面名>.md` 索引文件（与 HTML 文件同名）。
2. 索引条目包含四要素：
   - **专有名词**：该内容分区的唯一命名（修改时直接点名即可）
   - **代码位置**：`文件#起始行-结束行`
   - **锚点文本**：区内稳定可搜索的文字/选择器（行号漂移时用它 grep 定位）
   - **修改指引**：改这个分区通常需要动哪些文件
3. 一个分区的代码可能分散在多处（HTML 结构 / 页面内联样式 / 共享样式 / 脚本），索引全部列出。

## 索引文件清单

| 索引文件 | 对应页面 | 页面标题 |
|---|---|---|
| [process-flow.md](file:///e:/AiSystem/高项/AiIndexCode/process-flow.md) | process-flow.html | 实施步骤 · 并行与串行 |

## 全站共享分区（所有页面通用）

| 专有名词 | 代码位置 |
|---|---|
| 顶部导航栏 | 各页面 HTML `<header class="app-topbar">`；样式 [styles.css#L72-L138](file:///E:/AiSystem/高项/styles.css#L72-L138)；高亮逻辑 [app.js#L1-L13](file:///E:/AiSystem/高项/app.js) |
| 设计令牌（色板/圆角/阴影） | [styles.css#L6-L50](file:///E:/AiSystem/高项/styles.css#L6-L50) |
| 十大领域色 | [styles.css#L26-L46](file:///E:/AiSystem/高项/styles.css#L26-L46) |
| 内容容器 | [styles.css#L140-L152](file:///E:/AiSystem/高项/styles.css#L140-L152) |

> 其余页面（index / panorama / knowledge / knowledge-detail / definitions）如需索引，可按同样格式追加 `<页面名>.md`。
