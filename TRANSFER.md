# 转移到另一台电脑

这个包是**完整源码**，对方拿到后既能直接使用，也能继续开发。

## 包里有什么

```
dsh-theme-four-seasons/
├── lib/                 运行代码（含已构建的 client.js，可直接用）
├── client.template.js   客户端源码模板
├── scripts/             构建脚本与验证脚本
├── locale/              界面文案（中/英）
├── cordis.patch.yml     插件注册补丁
├── icon.svg             插件图标
├── package.json         清单
└── README.md            使用说明
```

**未包含**（无需转移）：

- `design/`（62 MB）设计稿与配色生成器，只服务设计阶段
- `shots/`（12 MB）渲染截图
- `node_modules/` 空的，peer 依赖由宿主提供

## 方式一：只想用，不开发（最简单）

1. 解压到任意目录，例如 `C:\Users\你的名字\dsh-theme-four-seasons`
2. 执行：

   ```bash
   dsh plugin add C:\Users\你的名字\dsh-theme-four-seasons
   ```

3. **重启 DSH**
4. 打开 设置 → 四季，看到「基础 / 高级」两个 Tab 即为成功

`lib/client.js` 已经构建好，不需要 Node 工具链，不需要 `npm install`。

> 注意：用目录路径安装会建立链接（link），不是拷贝。以后别删这个目录，
> 否则插件会失效。想要独立副本就用下面的方式二。

## 方式二：要开发，或想要独立副本

1. 解压到开发目录
2. 装依赖（只有一个 peer 依赖，用于 schema 类型）：

   ```bash
   npm install
   ```

3. 改完源码后重新构建：

   ```bash
   npm run build
   ```

   这会读 `client.template.js` 与 `lib/*.js`，内联生成 `lib/client.js`。

4. 重启 DSH 生效

### 构建会做一件重要的事

`scripts/build-client.mjs` 不只是拼接文件，还会检查**声明顺序**：

```
bundle would read before assignment:
  SEASON_GLYPH used on line 2801 but declared on line 2815
```

因为所有模块被内联进同一个作用域，`var` 只提升声明不提升赋值。
表在定义前被引用，运行时会读成 `undefined` 并崩溃，而 `node --check` 查不出来。
**看到这个报错不要绕过，去调整声明顺序。**

## 两条必须遵守的约定

### 1. 季节名词只在一处定义

`client.template.js` 的 `SEASON_META` 是唯一来源，
`SEASON_NOUN` / `SEASON_LABELS` / `SEASON_GLYPH` / `SKIN_LABELS` 全部由它派生。
不要在任何模块里另写一份季节名词表。

### 2. 开关映射只在一处定义

`lib/seasons-engine.js` 的 `SWITCH_SPECS` 是唯一来源。
`skin` 与 `skinStyle` 是**字符串枚举**（`'auto'`/`'off'`、`'canvas'`/`'tint'`），
**不是布尔值**。界面要读写它们，必须走 `switchIsOn()` / `switchValue()`。

曾经因为设置页把 `'off'` 当布尔值处理，导致开关点了没反应、且永远显示为开启。

### 3. 显示名

`client.template.js` 的 `DISPLAY_NAME` 是界面显示名的唯一来源。
但 `locale/*.json` 的 `meta.title` 是宿主直接读的独立资源，
引用不到这个变量，**改名时两处都要改**。

## 验证

```bash
node scripts/validate-plugin.mjs .    # 需要 dsh-plugin-dev 技能目录
npm pack --dry-run                    # 看会打包哪些文件
```

## 常见问题

**装完设置里没有「四季」？**
先确认已重启 DSH。再看 `dsh --dump-config` 输出里有没有 `four-seasons` 这一行。

**改了代码没变化？**
改 `lib/*.js` 或 `client.template.js` 后必须 `npm run build`，再重启。
直接改 `lib/client.js` 会被下次构建覆盖。

**皮肤颜色不对/没生效？**
插件通过 theme token 覆盖配色。若宿主有别的主题插件也在覆盖同一批 token，
两者会冲突，最后加载的那个生效。
