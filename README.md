# 四季 · dsh-theme-four-seasons

为 DeepSeek Harness（DSH）提供四季环境特效与主题皮肤：**春樱、夏萤、秋枫、冬雪**。

插件包含两部分：跟随季节变化的飘落粒子特效，以及通过 DSH 主题 token
生效的页面配色与画布背景。它只改变颜色和叠加视觉层，不改变 DSH 的布局。

## 功能

- **四季粒子**：春樱、夏萤、秋枫、冬雪各自的飘落物，含远近两层、落地堆积、
  清理角色、打字时从输入框溅出；密度还会跟随当前会话的 token 流速变化。
  鼠标横向划过底部堆积带会把堆积推开扫走。
- **页面皮肤**：按季节为页面底色、卡片、对话气泡、输入框、按钮与边框换上
  对应配色，每个季节分别提供浅色与深色两套色板。
- **画布背景**：把整季景物 SVG 作为背景图叠加在应用框架和左右侧栏上。
  画布是可单独开关的一种页面皮肤画法，不会改写颜色 token 的语义。
- **快捷入口**：输入框左侧的季节图标，点开即可切换季节、皮肤、画布背景，
  快速调整当前季节的常用参数。
- **昼夜外观**：浅色／深色／跟随系统与 DSH 自带的「设置 → 通用 → 外观」
  读写同一份宿主偏好，在插件里切换也会同步宿主设置。
- **逐季调校**：设置页的「高级」中可为每个季节独立调整数量、大小、速度、
  透明度、堆积与清理、配色浓度以及性能预算。
- **作用范围**：全屏、正文区淡化、仅对话区三档；「仅对话区」会把粒子、堆积
  与清理角色一起裁剪到 `[data-conversation-content]` 之内。

## 环境与兼容性

- 运行环境：DSH Web / Desktop 客户端（`platform: web`）。
- `package.json` 声明支持 `dsh >= 0.2.2-rc.1 < 0.4.0-0`；当前实机验证环境为
  **DSH Desktop 0.3.0-rc.3（macOS）**，其他版本与 Windows 尚未在本机逐一复测。
- 构建需要 Node.js 22 或更高版本；仅安装使用插件不需要 Node.js 或构建步骤
  （tarball / GitHub 安装已包含构建好的 `lib/client.js`）。
- 插件不额外发起外部网络请求，也不采集或上传用户数据。

## 安装

推荐从 npm 安装：

```bash
dsh plugin add dsh-theme-four-seasons
```

也可以从本地目录、tarball 或 GitHub 安装。

### 1. 本地目录（开发／试用首选）

在 DSH 插件管理中选择本地目录，或执行：

```bash
dsh plugin add /path/to/dsh-theme-four-seasons   # Windows 用反斜杠路径即可
```

目录安装是**链接**，不要移动或删除这个源码目录；改完源码后重新构建即可更新。

### 2. tarball

仓库已包含构建产物。在有 npm 的机器上执行：

```bash
npm pack
dsh plugin add ./dsh-theme-four-seasons-0.3.3.tgz
```

tarball 内含 `lib/client.js`，接收方不需要 Node.js、`npm install` 或构建。

### 3. GitHub 源码

```bash
dsh plugin add github:mxl447676280/dsh-theme-four-seasons
```

安装前确认仓库已提交 `lib/client.js`；安装后会链接到 profile 的依赖目录。
如果界面没有立即刷新，重启 DSH。

安装完成后，设置中应出现「四季」，输入框左侧应出现季节快捷图标。
未立即出现时请重启 DSH。

## 使用

打开 **设置 → 四季**：

- **基础**：选择季节（自动或固定某一季）、页面皮肤开关、画布背景开关、
  页面外观、粒子作用范围、正文淡化强度、粒子与弹窗层级、减少动态。
  默认季节按月份自动切换：3–5 月春、6–8 月夏、9–11 月秋、12–2 月冬。
  作用范围三档：「全屏」铺满窗口；「正文淡化」避开文字列；「仅对话区」只在
  对话面板内绘制。取不到对话面板时自动回退为全屏，不会出现空白。
- **高级**：顶部先选「正在编辑哪一季」，再调整该季自己的参数。
  这里只切换编辑对象，不会改变当前运行的季节。

输入框左侧的快捷入口提供同样的季节选择、页面外观、皮肤开关和最常用的
逐季滑杆、当前季节的「打字时溅出」滑块，以及「清理堆积」操作。
「打字时溅出」是一个 0–9 的滑块：每敲一个键从输入框上沿溅出这么多粒子，
拉到最左（0）即关闭，拉到最右（9）是原来的满额。它只影响正在显示的那一季：
冬季关掉不会让春樱停止飞溅，反之亦然。

旧版本把它存成布尔值，配置仍可沿用——`true` 按满额处理、`false` 按关闭处理，
不需要手动迁移。

### 配置保存

配置通过 DSH 的 settings 服务写入当前 profile，重新加载页面或重启 DSH
后保留，修改会立即应用。若宿主配置暂时只读或不可用，设置页顶部会给出
提示，此时调整只在本次页面会话中生效。

### 关闭特效

没有单独的粒子总开关。把某一季的**粒子总数上限**（高级 → 该季 → 性能预算）
拉到 `0`，该季的粒子、堆积和清理角色都会停止绘制；其他季节不受影响。
`showQuickEntry` 字段为兼容旧配置保留，快捷入口现在始终显示。

## 画布背景与页面皮肤

画布背景是页面皮肤的一种画法，不是独立功能：

| 页面皮肤 | 画布背景 | 结果 |
| --- | --- | --- |
| 关 | 任意 | 使用 DSH 原生配色，粒子仍可运行 |
| 开 | 关 | 全部季节颜色 token 生效（含共享界面派生色） |
| 开 | 开 | 颜色 token 保持季节配色，页面级表面和侧栏叠加画布，文字标签加深 |

画布模式不会把图片写入 `--dsw-alias-*` 等颜色 token；它通过私有背景变量
只给页面级表面添加 `background-image`，所以宿主对 `background-color`、
`color-mix()` 和渐变 stop 的使用保持有效。左侧工作区栏按平台处理：

- 左侧工作区栏的列元素和内层根元素都会被标记。Windows 上内层根用
  `--dsw-specific-sidebar-fill` 铺了一层不透明底色，所以它也需要画布；macOS
  上这一层是透明的，标记会让位给列本身，玻璃与 vibrancy 保持不变。
- 宿主用 `display: contents` 的锚点包裹侧栏 slot，这个锚点没有布局盒
  （`getBoundingClientRect()` 为 0×0）。因此 Windows 上不能只看列的直系
  子元素，否则会停在这个锚点上、找不到真正的内层根，侧栏整块没有画布。
  这条路径改为向下深度查找「不透明、尺寸不小于列的 85%、且与列左上角对齐」
  的那一层；macOS 仍走原来的直系查找，不受影响。
- Windows 的顶部标题条由宿主 `.frame` 的上内边距加 `::before` 伪元素绘制，
  因此画布同时打在 `.frame` 上，并只为伪元素的背景属性追加规则
  （`content`、`position`、`inset`、`height` 与 `-webkit-app-region: drag`
  保持宿主原值）。macOS 没有这一套，`.frame` 不会被打标。
- 宿主 frame 末尾还有一个跨三列的 `[data-shell-bottom]` 行（`shell.bottom`
  slot），用 `--dsw-alias-bg-base` 铺实色。Windows 上它会在窗口最底部留下
  一条横贯整宽的纯色带，因此同样打标铺画布；macOS 的 frame 透明、该行底色
  与页面一致，不进入这个分支。
- 会话进行中（`data-phase=active`）宿主给输入区底栏 `[data-composer-seat]`
  铺了一条从透明渐变到不透明 `--dsw-alias-bg-base` 的 sticky 底栏，让对话
  在输入卡片下沿淡出。这块**不直接铺画布**：画布挂到它的 `::after` 上，再用
  `mask-image` 复刻同一条 36px 渐隐。直接给元素铺图会把宿主的渐变换成一条
  硬边，看起来像贴了一块矩形背景。
- 侧栏滚动区底部的渐隐带（`scrollFade`）以渐变到不透明的
  `--dsw-specific-sidebar-fill` 收尾，画布模式下那是一条与页面无关的纯色带。
  这里**不给它铺画布**：它位于侧栏内部，而侧栏本身已经在画同一张图并叠了
  自己的半透明 tint，再铺一次会让这条 24px 带比上方列更亮，成为一条横向
  亮带。现在把它置为透明，让侧栏自己的连续画面透上来。代价是滚动内容与
  页脚之间不再有渐隐过渡；相比横贯侧栏的亮矩形，这点装饰损失更划算。
- macOS 的 vibrancy 侧栏实际用 `--dsw-specific-sidebar-tint`（侧栏底色与品牌色
  混合后再取半透明）绘制，而不是不透明的 `sidebar-fill`。这几个 token 原本
  没有被季节色板覆盖，于是侧栏底部透出宿主的冷蓝灰，与旁边不透明的季节底色
  中栏在交界处形成缝。现已把 `sidebar-tint` 与两条 `sidebar-wash` 一并纳入
  季节色板。
- 各表面**不再用 `background-attachment: fixed`**。固定背景是相对「最近的
  固定定位包含块」解析的，而不是视口：输入区底栏带 `will-change: transform`、
  侧栏列在动画期间有 transform，二者都会各自解析成一张缩放不同的图，于是
  三块区域交界处出现矩形接缝。现在改为每块表面显式拿到「视口尺寸」与
  「负的元素坐标」两个自定义属性，各自显示同一张图的不同部分，不再依赖
  祖先有没有 transform。

页面皮肤关闭时，画布背景开关会置灰；原选择会保留，重新开启页面皮肤后恢复。

画布的打标完全由 DOM 结构驱动（`data-shell-overlay`、`data-windows-titlebar`、
`data-composer-seat` 等稳定属性），不依赖宿主带 hash 的 CSS Module 类名；
宿主升级换了类名也不会失效。唯一例外是侧栏的 `scrollFade` 渐隐带：宿主没有
为它提供 data 属性，只能按类名尾部匹配。若将来改名，那条规则会静默失效，
表现为侧栏底部重新出现一条纯色带，不会影响其他表面。

深浅色切换不需要插件做任何 JS 工作：
`--dsh-four-seasons-artwork` 以 `{light, dark}` 成对注入，由宿主自行选值。

## 颜色覆盖范围

四季各有一套浅色与深色色板，共覆盖 82 个主题 token：页面底色、卡片与浮层、
对话气泡、输入框、文字、边框、品牌与交互色、代码块、Markdown、共享 chrome 等。
季节色板会为成功、警告、错误等状态色做低饱和季节适配。

以下内容有意保留宿主值：

- 代码和文件 diff 的红绿语义色、空闲状态色；
- 遮罩、反色边框、文档预览的原始配色；
- 固定品牌蓝、Deep diving 状态动画、onboarding 渐变和 Shiki 语法高亮。

不同主题插件若覆盖相同的 token 会发生覆盖冲突，后加载的生效。

## 已知限制

- 插件界面可见文案目前主要为简体中文；`locale/en.json` 只提供插件管理页的
  元数据，英文界面下设置页与快捷面板仍显示中文。
- 页面皮肤在界面中按「跟随当前季节／关闭」的开关使用；逐季配色浓淡在「高级」
  中单独调整。
- 「粒子与弹窗层级 → 压在下」使用 `z-index: 900`。粒子层 portal 到
  `document.body`，若宿主某个浮层的层级低于 900，它仍会盖在那层之上。
- 本机验证环境为 macOS；Windows 的侧栏、顶部标题条与底部底栏画布已按宿主
  样式实现并有无头测试覆盖，但**未在 Windows 上实机复测**。

## 项目结构

```text
lib/index.js              Host 配置 schema（Schemastery，标记为 volatile 方可被设置页读写）
lib/seasons-engine.js     配置默认值、归一化、粒子渲染与堆积
lib/seasons-palette.js    四季 × 深浅色板与 token 覆盖
lib/seasons-skin.js       画布 SVG 生成
lib/settings-ui.js        设置页组件
lib/field-help.js         设置页文案
client.template.js        客户端源码模板
lib/client.js             构建产物（由脚本生成，请勿手改）
locale/                   插件管理页元数据
scripts/                  构建与开发期验证脚本
```

## 开发

```bash
npm install
npm run build          # 重新生成 lib/client.js
```

- 源码在 `lib/` 与 `client.template.js`；**必须提交构建后的 `lib/client.js`**。
  修改源码后运行 `npm run build`，再通过 DSH 插件管理重新加载或重启 DSH。
- 构建会把 `lib/` 下的模块按 marker 内联进 `client.template.js`，生成单一作用域的
  客户端文件，并检查「先用后声明」。`var` 只提升声明不提升赋值，这类问题
  `node --check` 查不出来，构建会直接失败。
- `npm run verify:scripts` 一次跑完全部 `verify-*.cjs`（`verify-token-coverage`
  需要本机 DSH 安装，缺失时记为 SKIP）。单独入口：
  `verify:palette`（色板对比度）、`verify:layer`（`shell.overlay` 注入与季节
  链路）、`verify:artwork`（画布打标：侧栏/标题条/底栏）、`verify:engine`
  （对话区裁剪与鼠标扫堆积）、`verify:flow`（token 流速采样器）、
  `verify:appearance`（外观双入口同步）。
- `scripts/` 下的 `sim-*.cjs` 为开发期仿真脚本，不属于验证套件。
- 约定：
  - 季节名词只定义在 `client.template.js` 的 `SEASON_META`，其余标签都从它派生。
  - `skin` / `skinStyle` 是字符串枚举而非布尔值；开关映射只定义在
    `lib/seasons-engine.js` 的 `SWITCH_SPECS`，界面通过 `switchIsOn()` /
    `switchValue()` 读写。
- 更多迁移与交接说明见 [TRANSFER.md](./TRANSFER.md)。

## 自动发布到 npm

推送到 `main` 会触发 `.github/workflows/publish-npm.yml`：工作流重新构建并核对已提交的
`lib/client.js`，运行色板对比度检查，然后查询 npm 上是否已有当前版本。版本尚未发布时，
通过 npm Trusted Publishing（GitHub Actions OIDC）自动发布；版本已存在则跳过。

发布新版本：

1. 修改 `package.json` 的 `version`；
2. 运行 `npm run build` 并提交构建产物；
3. 推送到 `main`。

npm 包设置中需要配置对应的 GitHub Actions Trusted Publisher，workflow 文件名为
`publish-npm.yml`，并允许直接 `npm publish`。

## 故障排查

- **设置里没有「四季」或输入框旁没有图标**：确认插件已安装并启用，尝试重启
  DSH；检查插件管理中的加载错误。
- **配置改了但刷新后恢复**：确认设置页没有显示「宿主配置只读/不可用」的提示；
  若提示存在，检查 profile 与设置服务的写入权限。
- **卸载后颜色仍是季节色**：先确认没有其他主题插件覆盖；重启 DSH 即可清除
  宿主缓存的旧 token 层。
- **画布不显示**：确认页面皮肤与画布背景都已开启，且当前季配色浓度不为 0。

## 许可

[MIT](./LICENSE)
