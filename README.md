# 四季 (dsh-theme-four-seasons)

为 DeepSeek Harness 提供四季环境特效与主题皮肤：**春樱、夏萤、秋枫、冬雪**。

粒子密度跟随当前 token 流速变化，页面配色通过官方 theme token 体系生效，
覆盖页面底色、卡片、对话气泡与输入框，**不改任何布局**。

## 安装

三种方式，按分享场景选。

### 方式一：从 npm 安装（推荐）

发布到 npm 之后，对方一条命令即可：

```bash
dsh plugin add dsh-theme-four-seasons
```

`dsh plugin` 会把参数转发给 pnpm，并因为包里有 `dsh.bundle` 而**自动**把它
追加进 profile 的 `dsh.profile.bundles`。装完**重启 DSH** 才生效。

### 方式二：从 tarball 安装（不发布也能分享）

在插件目录打包：

```bash
npm pack          # 生成 dsh-theme-four-seasons-0.3.0.tgz（约 104 KB）
```

把 tgz 发给对方，对方执行：

```bash
dsh plugin add ./dsh-theme-four-seasons-0.3.0.tgz
```

这是**最省事**的分发方式：tarball 里已包含构建好的 `lib/client.js`，
对方不需要 Node 工具链、不需要 `npm install`、不需要构建。

### 方式三：从 GitHub 安装

```bash
dsh plugin add github:mxl447676280/dsh-theme-four-seasons
```

有两个前提，缺一装不上：

1. 仓库里**必须提交构建产物** `lib/client.js`。GitHub 安装拉的是源码，不会自动构建。
2. 对方需在 profile 的 `pnpm-workspace.yaml` 里授权构建：

   ```yaml
   allowBuilds: { dsh-theme-four-seasons: true }
   ```

   这等于允许安装期在本机执行代码，应当作安全决定对待。

因此**推荐方式二**：tarball 不含安装脚本，对方不必授权任何东西。

## 验证安装

```bash
dsh --dump-config | grep four-seasons   # 输出里应能看到该插件贡献的层
```

或在 GUI 里：设置 → 四季。能看到「基础 / 高级」两个 Tab 即为装好。

## 卸载

```bash
dsh plugin remove dsh-theme-four-seasons
```

`remove` 会同时删除依赖与 `dsh.profile.bundles` 里的层条目。插件所有副作用
（画布、粒子、token 覆盖）都包在 `ctx.effect` 里，卸载时自动回收，不残留。

## 卸载后皮肤没恢复？

插件通过 theme token 覆盖配色，卸载时宿主会自动撤销。如果配色仍是季节色，
重启 DSH 即可——这是宿主缓存了旧 token 层，不是插件没清干净。

## 功能

- **粒子特效**：四季各自的飘落物，含远/近两层、堆积与清扫；堆积高度被限制在输入框底部以下，不遮挡输入框。
- **页面皮肤**：82 个 theme token 的季节配色，深浅两套各自独立。
- **画布皮肤**：把整季景物画作为页面底色表面的背景图叠加上去；颜色 token 始终是合法颜色，不再把图片写进 token。
- **快捷入口**：输入框左侧的季节图标，点开即可切换季节与皮肤。
- **昼夜外观**：季节选择下方提供「浅色 / 深色 / 跟随系统」三项切换，与 DSH 自带的外观设置同步。

## 使用

设置 → 四季。页面分「基础」与「高级」两个 Tab：

| Tab | 内容 |
| --- | --- |
| 基础 | 页面外观、季节判定、皮肤开关、画布背景开关、引擎与布局 |
| 高级 | 按季节切换编辑对象，逐季调整数量、尺寸、速度、浓度与性能预算 |

「高级」顶部的季节选择器只切换**编辑对象**，不改变当前应用的季节。

## 昼夜外观

快捷面板里季节选择的下方，以及设置页「基础 → 页面外观」里，都有同一组：

| 选项 | 行为 |
| --- | --- |
| 浅色 | 固定使用浅色外观，也就是白天配色 |
| 深色 | 固定使用深色外观，也就是黑夜配色 |
| 跟随系统 | 跟随操作系统的浅色／深色设置 |

这三项与 DSH 自带的「设置 → 通用 → 外观」读写同一个宿主偏好。
在任一入口切换，另一处会同步更新；选择「跟随系统」时，系统配色变化也会自动反映。
插件不保存独立的昼夜配置，也不做按钟点切换的定时逻辑。

昼夜切换作用于整个 DSH 界面，并会自动选用四季色板中对应的浅色或深色那一套；
关闭页面皮肤后，这三项仍可正常切换。

## 颜色覆盖范围

色板包含 **79 个宿主语义 alias 的直接覆盖**（其中 35 个是通过 `var()` / `color-mix()` 引用季节种子派生的共享界面色），以及 3 个用于兼容旧版本的 token。宿主还会从已被覆盖的 token 自动派生 tooltip 键帽和 turn-trigger 浮层，不需要重复写入。

以下颜色按语义有意保留宿主值，不跟随季节：

- 代码/文件 diff 的红绿语义色；成功、警告、错误等状态色会随季节做低饱和适配（各状态的主色与浅底色），空闲状态及 diff 红绿仍保留宿主值；
- 遮罩、反色边框和文档预览的原始配色；
- 固定品牌蓝、Deep diving 状态动画、onboarding 渐变和 Shiki 语法高亮。

运行 `npm run verify:tokens` 可对照已安装 DSH 的 `ui-theme` 检查每个 token 是否有归属；`npm run verify:palette` 检查原有配色对比度。

## 关闭特效

没有总开关。把该季的「数量上限」拉到 0 即为关闭——0 个粒子就是没有粒子，
堆积层与清理角色也不再绘制，且不会被性能降级逻辑重新激活。

## 画布背景与页面皮肤的关系

画布背景是页面皮肤的一种**画法**，不是独立功能。它不会改写任何 `--dsw-alias-*`
颜色 token：颜色 token 始终是颜色；canvas 模式只额外发布一个私有背景变量，并把
季节图画作为背景图，叠加到应用框架内那些使用 `--dsw-alias-bg-base`、且自身没有
背景图或渐变的底色表面上。左侧工作区栏会单独识别：Windows 直接叠加在
`--dsw-specific-sidebar-fill` 底色上；macOS 用画布替换其玻璃态的渐变背景图，
文字、边框与交互不受影响，也不再依赖平台特殊的侧栏 token。其它自带渐变或图片的
表面（如遮罩）保持原样。因此 `background-color`、`color-mix()` 与渐变 stop 对
颜色 token 的消费仍然有效。

| 页面皮肤 | 画布背景 | 结果 |
| --- | --- | --- |
| 关 | 任意 | 宿主原生配色 |
| 开 | 关 | 全部季节 token 生效（含共享界面派生色） |
| 开 | 开 | 颜色 token 保持季节配色；页面主表面与左右侧栏叠加画布，3 个文字 token 加深 |

页面皮肤关闭时，画布背景开关会置灰——它此时无效，但**选择会被保留**，
重新开启皮肤后自动恢复。

## 结构

```
lib/seasons-engine.js    配置默认值、归一化、粒子渲染引擎
lib/seasons-palette.js   82 token × 8 套色板（四季 × 深浅）
lib/seasons-skin.js      画布 SVG 生成器
lib/settings-ui.js       设置页组件
lib/field-help.js        全部界面文案
lib/index.js             Schemastery 配置 schema（服务端）
client.template.js       客户端源码模板
lib/client.js            构建产物（勿手改）
```

## 构建

```bash
npm run build     # 内联各模块生成 lib/client.js
```

构建脚本会把 `lib/` 下的模块按 marker 内联进 `client.template.js`，
产物是**单一作用域**的单文件。因此构建包含一道校验：
扫描是否存在「先用后声明」的顶层引用（`var` 只提升声明不提升赋值），
命中即构建失败。这类错误 `node --check` 查不出来，只会在运行时炸。

## 关键约束

- **季节名词只在一处定义**：`client.template.js` 的 `SEASON_META`，
  `SEASON_NOUN` / `SEASON_LABELS` / `SEASON_GLYPH` / `SKIN_LABELS` 全部由它派生。
- **开关映射只在一处定义**：`seasons-engine.js` 的 `SWITCH_SPECS`，
  `skin` 与 `skinStyle` 是字符串枚举而非布尔值，设置页与快捷弹层都读它。
- 新增跨界面共用的枚举型配置时，映射规则只写在引擎里，界面不得写字面量。

## 许可

MIT
