# 更新日志

本项目的版本号与 npm 上发布的版本一一对应，git 里每个版本都有同名的 annotated tag
（`v0.3.0`、`v0.3.1`……）。想对照某个已发布版本的源码：

```bash
git checkout v0.3.2
```

版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。配置结构或行为发生不兼容
变更时升 minor，仅修缺陷与文档时升 patch。

## 0.4.0

2026-12-19

快捷弹窗自适应、插件页顶栏画布，配色覆盖扩到 147 个 token。

### 新增

- **快捷弹窗按可用空间展开**
  新会话时输入框位于页面中部，气泡固定向上展开会把顶部顶出窗口。现在比较锚点
  上下两侧的空间，从空间更大的一侧展开，并把卡片高度限制在该侧可用高度内，
  超出的内容在卡片内部滚动。对话底部时仍向上展开，行为不变。

- **插件页 sticky 顶栏铺画布**
  宿主用 `[data-plugin-bar]::before` 绘制插件管理页的吸顶栏，底色是
  `--dsw-alias-bg-base`。伪元素不在通用表面扫描范围内，之前顶部是一条与页面
  无关的平色带。现在给该元素打标 `plugin-bar`，由它的 `::before` 铺同一张
  视口对齐的画布，元素自身背景置空以免叠加两次；滚动切换 `data-natural` 时
  重新计算几何。

### 变更

- **配色覆盖从 82 个扩到 147 个 token**
  直接覆盖当前 DSH 主题的 145 个颜色 token，另有 6 个由宿主从已覆盖变量自动
  派生。新增范围包括状态色、代码 diff、各类遮罩、文档预览、插画、图表、
  onboarding 与 macOS 侧栏玻璃。

  文字类 token 仍保留宿主配色以保证可读性：`label-*`、Deep diving 状态文字、
  JSON-tree 语法色、toast 与操作文字、tooltip 文字、引导页主标题等。Shiki
  语法高亮同样保留宿主值。

- **文案统一：「页面皮肤」改为「纯色背景」**
  界面标签、帮助文案、locale 与 README 同步。画布背景不再被描述为「页面皮肤
  的一种画法」，而是配合纯色背景使用的背景画法。这是用户可见的命名变更，
  因此本次按 minor 发布。

### 测试

- 新增 `verify-quick-entry-popover.cjs`：气泡上下展开的判定与视口夹取。
- `verify-artwork-surfaces.cjs` 增加 `plugin-bar` 打标与 `::before` 画布的断言。
- `verify-token-coverage.cjs` 重写，按当前 DSH 主题核对覆盖数量。
- `npm run verify:scripts`：16 passed, 0 failed, 1 skipped（token 覆盖校验需要
  本机 DSH 安装）。

## 0.3.3

2026-12-18

修复 Windows 上侧栏与窗口底部没有画布。

### 修复

- **Windows 侧栏整块没有画布**
  宿主用 `display: contents` 的锚点包裹侧栏 slot，这个锚点没有布局盒
  （`getBoundingClientRect()` 为 0×0）。原来的查找只遍历列的直系子元素，
  尺寸检查在锚点上就失败，永远找不到里面真正的 `SidebarRoot`。
  macOS 上内层根是透明背景，只给外层列画图也能透出来，所以问题不明显；
  Windows 上内层根用 `--dsw-specific-sidebar-fill` 铺了实色，直接盖住列画布。
  现在 Windows 改为向下深度查找「不透明、尺寸不小于列的 85%、且与列左上角
  对齐」的那一层；macOS 仍走原来的直系查找。

- **窗口最底部跨整宽的实色横带**
  宿主 frame 末尾的 `[data-shell-bottom]` 行（`shell.bottom` slot）用
  `--dsw-alias-bg-base` 铺实色，Windows 上在窗口最底留下一条纯色带。
  现已打标铺画布；macOS 的 frame 透明、该行底色与页面一致，不进入这个分支。

### 变更

- **打字时溅出改为 0–9 滑块**（原为开关）
  最左为关闭，最右为原先满额的 9 片。旧配置完全兼容：存成 `true` 的按满额处理，
  `false` 按关闭处理，已有配置不会失效。

### 已知限制

- Windows 原生标题栏（最小化/最大化/关闭所在的 40px）仍是实色。那是 Electron
  `titleBarOverlay` 原生层，网页 CSS 画不到它下面，需要改 DSH Desktop 宿主源码。
  当前行为是跟随季节色板取色。
- Windows 侧未在真机复测，仅有基于宿主真实 DOM 结构的无头测试覆盖。

## 0.3.2

2026-12-18

修复输入区拼接缝、季节底色与快捷气泡开关。

### 新增

- 快捷气泡新增「打字时溅出」开关，绑定当前显示的那一季，与设置页共用同一份
  状态，两侧不会漂移。逐季独立：关掉冬雪不影响春樱。

### 修复

- **输入框与消息气泡底色跟随季节**
  `--dsw-specific-input-major` / `bubble` / `bubble-highlight` 原来几乎是中性灰
  （深色下饱和度仅 2–8%），在季节页面上读起来像宿主的默认配色。改为从该季
  页面底色继承色相、把色度提到约 1.3–1.9 倍，并保持对比度：气泡正文
  11.1–15.5:1，输入区 11.3–15.0:1，仍全部通过调色板校验。

- **消除底部输入区与侧栏底部的拼接缝**
  根因是 `background-attachment: fixed` 相对「最近的固定定位包含块」解析，
  而不是视口：输入区底栏带 `will-change: transform`、侧栏列在动画期间有
  `transform`，两者各自解析成一张缩放不同的图，交界处出现矩形接缝。
  改为每块表面显式拿到「视口尺寸」与「负的元素坐标」两个自定义属性，各自显示
  同一张连续画面的不同部分；新增 `ResizeObserver`，草稿撑高或侧栏宽度变化时
  重算几何。输入区底栏不再直接铺图（那会把宿主的 36px 渐隐换成硬边），画布移到
  `::after` 并用 `mask-image` 复刻同一条渐隐。

## 0.3.1

2026-12-17

修复 0.3.0 报告的七个缺陷。

### 修复

- **粒子忽略所选季节，任何选择都下雪**
  `shell.overlay` 注册时没有 `inject`，图层的 `configForm` 属性始终是
  `undefined`，读不到已保存的季节，回退到默认值 `auto`（按日历季节）。
  已补上与设置页相同的 `inject`。

- **Windows 上侧栏与标题条保持纯色**
  侧栏内层根在 Windows 上铺 `--dsw-specific-sidebar-fill`，现打标
  `sidebar-root`（透明时跳过，macOS 玻璃路径不受影响）；标题条是 frame 自身
  内边距加 `::before` 条带，因此 Windows 上给 frame 打标，且只覆盖伪元素的
  背景属性，拖动区等保持宿主原值。平台判定用 frame 祖先上的
  `[data-windows-titlebar]`，从不依赖带 hash 的 CSS Module 类名。

- **切换外观时卡顿**
  `MutationObserver` 监视了 `body.style`，而宿主每个 token 重写一次，每条记录
  都入队 body、每次 flush 都重扫整个文档。已从过滤器中移除 `style`/`class`，
  完全忽略 body/html 的属性记录（主题切换不需要 JS——画布 token 是
  `{light, dark}` 成对值），把 `pending` 改为带祖先去重的 `Set`，把 frame 传进
  去而不是逐元素重新查询，所有读取在任何 `setAttribute` 之前完成，配置变更走
  60ms 调度器。

- **会话进行中输入区下方出现一条实色带**
  `[data-composer-seat]` 现打标 `composer`，绕过 `eligible()`（它的背景是叠在
  透明上的渐变）。标记由宿主的 `data-phase` 驱动而非计算出的渐变：一旦打标，
  我们自己的 `!important` 规则就接管了该值，回读只会永远确认标记，导致
  hero 状态下也留一条横贯整宽的色带。

- **token 流速密度从未生效**
  `useTokenSignal` 传给采样器的是增量和时间戳，而采样器期望的是累计总量和占用
  比例，且调用 `evaluate()` 时传了它忽略的参数。

- **作用域 `conversation` 无效**
  `draw()` 现在把粒子、堆积和清理角色裁剪到阅读列内（安全区与遮挡处理仍在裁剪
  之外），作用域变化时立即重新测量，列无法测量时回退到全屏。

- **鼠标扫过堆积物的交互从未运行**
  `sweepPile` 定义了却从未被调用；现在在 `step()` 中、`lastX` 推进之前调用，
  并且图层改为监听 `window`（宿主 div 上是 `pointer-events: none`），
  同时缓存 canvas 矩形并在 resize/scroll/visibility 时刷新。

### 变更

- 画布模式下设置页的 tab 条改为半透明，不再是实色 `bg-base` 色带。
- `switchIsOn` 支持为 `skin` 指定固定季节。
- README 修正了分平台画布行为、作用域选项、扫过交互、`overlayPolicy`
  的 z-index 限制，以及各验证入口的说明。

### 测试

- 新增 `verify-layer-config`（经 overlay inject 的季节链路）、
  `verify-artwork-surfaces`（macOS/Windows 打标、body.style 风暴、hero 状态
  撤标、侧栏重建、卸载清理）、`verify-engine-runtime`（会话裁剪、扫过交互）、
  `verify-flow-sampler`（速率/倍率/空闲/窗口）。
- 修复了七个已失效的验证脚本，`npm run verify:scripts` 统一运行全部。

### 新增

- 通过 npm Trusted Publishing（GitHub Actions OIDC）在推送 `main` 时自动发布，
  无需长期 `NPM_TOKEN`。

## 0.3.0

2026-12-17

首个公开版本。

- 四季环境特效：春樱、夏萤、秋枫、冬雪，粒子、堆积、清理角色与打字溅出。
- 主题皮肤：通过官方 theme token 体系生效，覆盖页面、卡片、对话气泡与输入框，
  不改布局。
- 画布背景：页面级表面与侧栏叠加季节画面，文字标签自动加深以保证对比度。
- 设置页与输入框快捷面板：逐季调整密度、尺寸、速度、透明度、配色浓度等。
