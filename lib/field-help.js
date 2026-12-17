/* Field copy for the season-scoped settings.

   Every season has its own two-character noun (春樱 / 夏萤 / 秋枫 / 冬雪), and
   every row is built from it. A winter panel says 冬雪数量; a spring panel says
   春樱数量. The old shared vocabulary ("粒子数量" / "透明度") made the user
   translate "which effect is this knob for?" on every row.

   Format per field: [label, one-line summary, detail]. */

/* Per-season nouns come from SEASON_META in client.template.js, which is
   inlined before this module. Declaring them again here is exactly how the
   five-table drift started, so this file only documents the convention. */

/* One line under the season picker explaining what the chosen season is. */
var SEASON_TAGLINE = {
  spring: "春樱飘落，落地积成薄薄一层，积满会有小动物出来清扫。",
  summer: "夏萤在画面中飘荡、呼吸闪烁，落到底部会短暂停驻再被风吹散。",
  autumn: "秋枫打着旋落下，铺成一层，积满会被风卷走。",
  winter: "冬雪缓缓飘落并在地面堆成雪坡，堆高了会有雪人出来清扫。"
};

/* Per-season field copy, keyed by suffix. The first element is the label; for
   brevity the label is built as `<noun><phrase>` so each season reads naturally:
   冬季 → 冬雪飘落速度, 春季 → 春樱数量. */
var SEASON_FIELD_LABEL = {
  Density: function (n) { return n + "数量"; },
  Size: function (n) { return n + "大小"; },
  Speed: function (n) { return n + "飘落速度"; },
  Opacity: function (n) { return n + "不透明度"; },
  Sway: function (n) { return n + "摆动幅度"; },
  PileSpeed: function (n) { return n + "堆积速度"; },
  ClearAt: function (n) { return "清空" + n + "的时机"; },
  ActorSpeed: function (n) { return "清扫速度"; },
  SkinOpacity: function () { return "页面皮肤浓度"; },
  Accumulation: function () { return "落地堆积"; },
  TypingEffect: function () { return "打字时溅出"; },
  FarPercent: function (n) { return "远处" + n + "占比"; },
  MidPercent: function (n) { return "近处" + n + "占比"; }
};

var SEASON_FIELD_HINT = {
  Density: function (n) { return "同时有多少片" + n + "在画面中。"; },
  Size: function (n) { return "每一片" + n + "的尺寸，越大越显眼。"; },
  Speed: function (n) { return n + "下落的速度，1 倍为默认。"; },
  Opacity: function (n) { return n + "有多清晰；越淡越不抢文字。"; },
  Sway: function (n) { return n + "左右飘动的幅度，0 为笔直下落。"; },
  PileSpeed: function (n) { return n + "落到底部后积起来的速度。"; },
  ClearAt: function (n) { return "积到多满会触发清扫，数值越小越常清。"; },
  ActorSpeed: function () { return "清扫者走完整趟的速度。"; },
  SkinOpacity: function (n) { return "这一季页面配色的浓淡，0 为不显示。"; },
  Accumulation: function (n) { return n + "落到底部后是否堆积成一层。"; },
  TypingEffect: function (n) { return "在输入框打字时溅出几片" + n + "，0 为不溅。"; },
  FarPercent: function () { return "大而慢的那一层占的比例。"; },
  MidPercent: function () { return "小而快的那一层占的比例。"; }
};

var SEASON_FIELD_HELP = {
  Density: function (n) { return "数量是倍率：1 倍即默认密度。它会和总上限一起作用——如果同时存在" + n + "太多，先被总上限截住。"; },
  Size: function (n) { return "大小只影响视觉尺寸，不影响数量与速度。" + n + "太小会看不清形状，太大则容易盖住文字。"; },
  Speed: function (n) { return "所有" + n + "共用这一基准，实际速度还会随粒子大小和随机值浮动。"; },
  Opacity: function (n) { return "这是一个乘法倍率：1 倍是默认透明度，调低让" + n + "更含蓄，调高更醒目。"; },
  Sway: function (n) { return "对应风的强弱。" + n + "的左右摆动幅度从这里放大或缩小。"; },
  PileSpeed: function () { return "只在「落地堆积」开启时起作用：越大，落地后堆得越快。"; },
  ClearAt: function (n) { return "堆积达到这个阈值后，清扫者会出场。" + "数值越小越早清扫，越大越久才清一次。"; },
  ActorSpeed: function () { return "清扫者移动的速度。只在有堆积可以清扫时出现。"; },
  SkinOpacity: function (n) { return "本季的页面配色浓淡。0 表示这一季不显示主题色（回到宿主原色），100 为完整季节色。各季独立，互不影响。"; },
  Accumulation: function (n) { return "开启后，" + n + "落地会积成一层并有清扫；关闭则只飘落、落地即消失。"; },
  TypingEffect: function (n) { return "每敲一个键，从输入框上沿溅出这么多" + n + "。拉到 0 即关闭，敲键盘不再溅出，静态特效不受影响；拉到最右为默认的满额。"; },
  FarPercent: function () { return "与「近处占比」一起按比例分配总数量，本项是相对权重而非绝对个数。"; },
  MidPercent: function () { return "与「远处占比」一起按比例分配总数量，本项是相对权重而非绝对个数。"; }
};

/* Shared (genuinely global) settings copy. */
var GLOBAL_HELP = {
  season: ["季节", "决定粒子画的是春樱、夏萤、秋枫还是冬雪。",
    "「跟随季节」按月份自动切换（3–5 月春、6–8 月夏、9–11 月秋、12–2 月冬）；选具体某个季节则锁定不变。页面皮肤默认跟随这里的季节。"],
  skin: ["页面皮肤", "整张页面的底色、卡片、对话气泡与输入框的季节配色。",
    "关掉会退回宿主原生配色，粒子特效照常运行。"],
  skinStyle: ["画布背景", "打开后把该季整张景物画铺在页面底色上，关掉则只推纯色配色。",
    "画布带有枝叶、花簇、雪脊与天光，观感更接近设计稿；与「页面皮肤」是两回事：前者决定铺不铺画，后者决定整体开不开。"],
  scope: ["粒子作用范围", "粒子画在整屏，还是只画在对话区。",
    "「全屏」覆盖整个窗口；「全屏（正文区淡化）」会避开文字所在列；「仅对话区」只在对话面板内出现。"],
  safeStrength: ["正文区淡化强度", "文字所在区域被淡化得有多彻底。",
    "仅在作用范围为「全屏（正文区淡化）」时见效：数值越高，正文区域内的粒子越少、越淡。"],
  overlayPolicy: ["粒子与弹窗的层级", "粒子相对弹窗、菜单、下拉面板的位置。",
    "「智能避让」会跟随宿主弹窗层级自动调整；「压在弹窗下」始终在弹窗之下；「盖在弹窗上」始终在最上层。"],
  reducedMotion: ["减少动态", "是否降低或关闭粒子动画，照顾对动效敏感的人。",
    "「跟随系统」读取系统的“减少动态效果”开关；「强制减少」无论系统设置都停用动画；「忽略」始终完整播放。"],
  maxParticles: ["粒子总数上限", "任何季节下屏幕上最多同时画多少颗粒子。",
    "这是性能保险：先由各季的「数量」决定密度，再受这里的总上限截断。"],
  drawBudget: ["单帧绘制上限", "每帧最多处理多少颗粒子，用来限制单帧开销。",
    "低于粒子总数时，多余的粒子会延后绘制；这是防止低端设备掉帧的保险。"],
  degradeFps: ["低帧率降级阈值", "帧率低于此值时自动减少粒子。",
    "这是性能保护：一旦实测 FPS 跌破该值，插件会临时降低粒子数，回升后再恢复。"]
};
