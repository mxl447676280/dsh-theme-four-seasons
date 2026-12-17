/* Settings page, split into two tabs.

   基础 holds everything global: which season is running, which season the skin
   follows, how the skin is drawn, layout scope, the engine caps, and the entry
   switches. 高级 holds the selected season's own profile — density, size,
   speed, sway, accumulation, clearing, and that season's skin strength — with
   every label built from its two-character noun (冬季 → 冬雪数量).

   The split is by SCOPE, not by importance: a control that changes one season
   only lives in 高级, everything else lives in 基础. */

/* Season metadata lives in client.template.js as SEASON_META and is inlined
   before this module. `label` is kept as an alias of `noun` so the markup
   below reads naturally; there is no second copy of the names. */
var SEASON_META_VIEW = SEASON_META.map(function (m) {
  return { key: m.key, glyph: m.glyph, label: m.noun };
});

/* Resolve "auto" to the calendar season, and pass a concrete season through. */
function resolveSeasonKey(config) {
  if (config.season !== 'auto') return config.season;
  return engine.seasonForDate(new Date());
}

/* Same resolution, but tolerant of a missing config: the group builders run
   before the form is ready and must not throw on an empty object. */
function viewSeasonKey(config) {
  return resolveSeasonKey(config || {});
}

/* ---------- design tokens shared by all controls ---------- */

var fontFamily = 'inherit';

/* Every colour comes from a --dsw-* token, so the page follows the Host palette. */
var colors = {
  primary: 'var(--dsw-alias-label-primary)',
  secondary: 'var(--dsw-alias-label-secondary)',
  tertiary: 'var(--dsw-alias-label-tertiary)',
  border: 'var(--dsw-alias-border-l2)',
  borderStrong: 'var(--dsw-alias-border-l4)',
  fieldBg: 'var(--dsw-alias-bg-layer-3)',
  hover: 'var(--dsw-alias-interactive-bg-hover)',
  accent: 'var(--dsw-alias-state-business-primary)',
  brand: 'var(--dsw-alias-brand-primary)',
  error: 'var(--dsw-alias-state-error-primary)',
  success: 'var(--dsw-alias-state-success-primary)',
  seasonBg: 'var(--dsw-alias-bg-layer-2)',
  pageBg: 'var(--dsw-alias-bg-base)'
};

var type = { label: 13, hint: 12, small: 11, title: 15 };

/* ---------- building blocks ---------- */

function SectionHeading(props) {
  return h('div', { style: { margin: '20px 0 2px' } },
    h('div', { style: { fontSize: type.label + 1, fontWeight: 600, color: colors.primary, lineHeight: '1.5' } }, props.title),
    props.summary ? h('div', { style: { marginTop: '2px', fontSize: type.hint, color: colors.tertiary, lineHeight: '1.5' } }, props.summary) : null);
}

/* Field help, in the Host settings form's pattern: a small "?" button beside the
   label, explanation revealed underneath. */
function HelpButton(props) {
  return h('button', {
    type: 'button',
    'aria-expanded': props.open ? 'true' : 'false',
    'aria-label': '关于' + props.label + '的说明',
    title: '查看说明',
    onClick: props.onClick,
    style: {
      flex: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: '20px', height: '20px', padding: 0, border: 0, borderRadius: '50%',
      background: props.open ? colors.hover : 'transparent',
      color: props.open ? colors.secondary : colors.tertiary,
      font: 'inherit', fontSize: '11px', lineHeight: '20px', cursor: 'pointer'
    }
  }, '?');
}

function HelpText(props) {
  return h('div', {
    style: { padding: '8px 10px', marginTop: '2px', borderRadius: '8px', background: colors.hover, fontSize: type.hint, lineHeight: '1.65', color: colors.secondary }
  }, props.children);
}

/* Label + hint + control. */
function FieldShell(props) {
  var [helpOpen, setHelpOpen] = React.useState(false);
  return h('div', {
    style: {
      display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px 0',
      borderTop: props.first ? '0' : '0.5px solid ' + colors.border
    }
  },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
      h('label', { style: { fontSize: type.label, fontWeight: 500, lineHeight: '1.5', color: colors.primary } }, props.label),
      props.help ? h(HelpButton, { label: props.label, open: helpOpen, onClick: function () { setHelpOpen(!helpOpen); } }) : null),
    props.hint ? h('div', { style: { fontSize: type.hint, lineHeight: '1.5', color: colors.tertiary } }, props.hint) : null,
    props.help && helpOpen ? h(HelpText, null, props.help) : null,
    props.control);
}

function ValueText(props) {
  return h('span', {
    style: { minWidth: '52px', textAlign: 'right', fontSize: type.hint, fontVariantNumeric: 'tabular-nums', color: colors.secondary, whiteSpace: 'nowrap' }
  }, props.children);
}

function RangeControl(props) {
  return h('input', {
    type: 'range', min: props.min, max: props.max, step: props.step, value: props.value,
    'aria-label': props.label,
    style: { flex: '1 1 auto', width: '100%', height: '20px', margin: 0, accentColor: colors.accent, cursor: 'pointer', background: 'transparent' },
    onChange: function (event) { props.onChange(Number(event.target.value)); }
  });
}

function Toggle(props) {
  var on = !!props.value;
  var disabled = !!props.disabled;
  return h('button', {
    type: 'button', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': props.label,
    'aria-disabled': disabled ? 'true' : 'false', disabled: disabled,
    onClick: function () { if (disabled) return; props.onChange(!on); },
    style: {
      position: 'relative', flex: '0 0 auto', width: '36px', height: '20px', padding: '2px',
      border: 0, borderRadius: '999px', cursor: disabled ? 'not-allowed' : 'pointer',
      background: on ? colors.brand : 'var(--dsw-alias-border-l3)'
    }
  }, h('span', {
    style: {
      display: 'block', width: '16px', height: '16px', borderRadius: '50%',
      background: on ? 'var(--dsw-alias-label-primary-foreground)' : 'var(--dsw-alias-switch-thumb)',
      transform: on ? 'translateX(16px)' : 'translateX(0px)', transition: 'transform 120ms ease'
    }
  }));
}

function SelectControl(props) {
  return h('select', {
    value: props.value, 'aria-label': props.label,
    style: {
      width: '100%', height: '34px', padding: '0 10px', border: '0.5px solid ' + colors.borderStrong,
      borderRadius: 'var(--dsw-radius-md)', background: colors.fieldBg, color: colors.primary,
      font: 'inherit', fontSize: type.label, lineHeight: '1.5', cursor: 'pointer'
    },
    onChange: function (event) { props.onChange(event.target.value); }
  }, props.options.map(function (option) {
    return h('option', { key: String(option.value), value: String(option.value) }, option.label);
  }));
}

function SegmentedChoice(props) {
  var disabled = !!props.disabled;
  return h('div', {
    role: 'radiogroup', 'aria-label': props.label, 'aria-disabled': disabled ? 'true' : 'false',
    style: { display: 'grid', gridTemplateColumns: 'repeat(' + props.options.length + ', minmax(0, 1fr))', gap: '2px', padding: '4px', borderRadius: 'var(--dsw-radius-md)', background: colors.hover }
  }, props.options.map(function (option) {
    var active = String(option.value) === String(props.value);
    return h('button', {
      key: String(option.value), type: 'button', role: 'radio', 'aria-checked': active ? 'true' : 'false',
      disabled: disabled,
      onClick: function () { if (disabled) return; props.onChange(option.value); },
      style: {
        height: '28px', padding: '0 8px', border: 0, borderRadius: 'var(--dsw-radius-sm)',
        background: active ? 'var(--dsw-alias-bg-layer-1)' : 'transparent',
        boxShadow: active ? 'var(--dsw-elevation-soft)' : 'none',
        color: active ? colors.primary : colors.secondary,
        font: 'inherit', fontSize: type.hint, fontWeight: 500, cursor: disabled ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
        opacity: disabled ? 0.55 : 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px'
      }
    },
      option.glyph ? h('span', { style: { fontSize: '13px', lineHeight: 1 } }, option.glyph) : null,
      option.label);
  }));
}

/* DSH's own Appearance row owns this preference; the plugin only offers the
   same light / dark / system choices here and writes through the Host's theme
   service. Keeping it out of plugin Config avoids a second, drifting source
   of truth and makes changes from either settings surface show up in both. */
function HostAppearanceSection() {
  var appearance = useHostAppearance();
  var disabled = !appearance.available;
  return h('div', { style: { marginTop: '4px' } },
    h(SectionHeading, {
      title: '页面外观',
      summary: '与 DSH 自带的「外观」设置一致，作用于整个界面。'
    }),
    h(FieldShell, {
      first: true,
      label: '外观',
      hint: disabled
        ? '当前无法读取宿主的外观设置。'
        : '浅色、深色或跟随系统；与「设置 → 通用 → 外观」保持同步。',
      control: h(SegmentedChoice, {
        label: '页面外观',
        value: appearance.preference,
        options: HOST_APPEARANCE_META.map(function (option) {
          return { value: option.key, label: option.label, glyph: option.glyph };
        }),
        disabled: disabled,
        onChange: function (value) { setHostAppearance(value); }
      })
    })
  );
}

/* ---------- field definitions ---------- */

/* One season's full set of controls, in reading order: how many, how big, how
   fast, how visible, how they move, then accumulate/clear, then the skin tint. */
var SEASON_FIELD_ORDER = [
  'Density', 'Size', 'Speed', 'Opacity', 'Sway',
  'FarPercent', 'MidPercent',
  'PileSpeed', 'ClearAt', 'ActorSpeed',
  'Accumulation', 'TypingEffect', 'SkinOpacity',
  'MaxParticles', 'DrawBudget', 'DegradeFps'
];

var SEASON_FIELD_RANGES = {
  Density: [0.1, 2.5, 0.1, '×'],
  Size: [0.4, 2.2, 0.05, '×'],
  Speed: [0.3, 3, 0.1, '×'],
  Opacity: [0.1, 1.6, 0.05, '×'],
  Sway: [0, 100, 5, '%'],
  FarPercent: [0, 100, 5, '%'],
  MidPercent: [0, 100, 5, '%'],
  PileSpeed: [0.2, 2.5, 0.1, '×'],
  ClearAt: [0.2, 2.5, 0.1, '×'],
  ActorSpeed: [0.3, 2.5, 0.1, '×'],
  SkinOpacity: [0, 100, 1, '%'],
  /* Bounds come from the engine, so the slider cannot drift from the count the
     renderer actually uses. */
  TypingEffect: [0, engine.SPLASH_MAX, 1, ''],
  MaxParticles: [0, 300, 10, ''],
  DrawBudget: [50, 300, 10, ''],
  DegradeFps: [15, 60, 1, 'fps']
};

function seasonFieldDefs(seasonKey) {
  var noun = SEASON_NOUN[seasonKey] || '粒子';
  var out = [];
  SEASON_FIELD_ORDER.forEach(function (suffix) {
    var makeLabel = SEASON_FIELD_LABEL[suffix];
    var makeHint = SEASON_FIELD_HINT[suffix];
    var makeHelp = SEASON_FIELD_HELP[suffix];
    if (!makeLabel) return;
    /* TypingEffect is a range, not a switch: its left end is "off" and its
       right end is the full burst, so one control covers both "is it on" and
       "how much". Only Accumulation remains a plain switch. */
    var isSwitch = suffix === 'Accumulation';
    var label = makeLabel(noun);
    var def = {
      key: seasonKey + suffix, label: label,
      hint: makeHint ? makeHint(noun) : '', help: makeHelp ? makeHelp(noun) : '',
      kind: isSwitch ? 'switch' : 'range'
    };
    if (!isSwitch) {
      var range = SEASON_FIELD_RANGES[suffix];
      if (range) { def.min = range[0]; def.max = range[1]; def.step = range[2]; def.unit = range[3]; }
    }
    out.push(def);
  });
  return out;
}

/* Global (non-seasonal) settings: platform behaviour and engine safety caps. */
function globalGroupDefs(value) {
  var field = function (key) {
    var meta = GLOBAL_HELP[key] || [key, '', ''];
    var def = { key: key, label: meta[0], hint: meta[1], help: meta[2] };
    if (engine.SWITCH_SPECS[key]) {
      /* The on/off strings come from the engine's single spec, never from a
         literal here: a second surface copying the literals is exactly how the
         page once wrote `false` into a string field and stopped working. */
      def.kind = 'switch';
      def.onValue = engine.SWITCH_SPECS[key].on;
      def.offValue = engine.SWITCH_SPECS[key].off;
    } else if (key === 'season') {
      /* Same control the popover uses: five glyph cells, so the two places a
         user can pick a season look and behave alike. */
      def.kind = 'segmented';
      def.options = SEASON_ORDER.map(function (s) {
        return { value: s, label: s === 'auto' ? '自动' : SEASON_NOUN[s], glyph: SEASON_GLYPH[s] };
      });
    } else if (key === 'reducedMotion') {
      def.kind = 'segmented';
    } else if (key === 'scope' || key === 'overlayPolicy' || key === 'reducedMotion') {
      def.kind = 'segmented';
    } else {
      def.kind = 'range';
    }
    if (key === 'scope') def.options = [{ value: 'full', label: '全屏' }, { value: 'safe', label: '正文淡化' }, { value: 'conversation', label: '仅对话区' }];
    if (key === 'overlayPolicy') def.options = [{ value: 'avoid', label: '智能避让' }, { value: 'below', label: '压在下' }, { value: 'above', label: '盖在上' }];
    if (key === 'reducedMotion') def.options = [{ value: 'system', label: '跟随系统' }, { value: 'force', label: '强制减少' }, { value: 'ignore', label: '忽略' }];
    if (key === 'safeStrength') { def.min = 0; def.max = 100; def.step = 5; def.unit = '%'; }
    return def;
  };
  /* 画布背景 is a way of DRAWING the skin, not a second feature, so it is only
     actionable while the skin itself is on. Leaving it clickable while the skin
     is off produced the worst state a switch can have: on, and doing nothing. */
  var skinOn = engine.switchIsOn('skin', value);
  var styleField = field('skinStyle');
  styleField.disabled = !skinOn;
  if (!skinOn) {
    styleField.note = '需要先开启「页面皮肤」。';
  } else if (value.skinStyle === 'canvas') {
    /* The wash strength is the single most visible canvas knob, and it lives
       two levels away in 高级. Pointing at it here saves a hunt. */
    styleField.note = '浓度在「高级 → ' + (SEASON_NOUN[viewSeasonKey(value)] || '本季') + ' → 页面皮肤浓度」。';
  }

  return [
    { title: '季节判定', summary: '粒子画哪一季。', fields: [field('season')] },
    { title: '皮肤', summary: '页面底色、卡片、气泡与输入框的季节配色。', fields: [field('skin'), styleField] },
    { title: '引擎与布局', summary: '作用范围与粒子层级，这些跨季节共享。', fields: ['scope', 'safeStrength', 'overlayPolicy', 'reducedMotion'].map(field) }
  ];
}

/* ---------- rendering ---------- */

function renderControl(props) {
  var field = props.field, value = props.value, onChange = props.onChange;
  if (field.kind === 'switch') return null;
  if (field.kind === 'select') {
    var options = field.options.map(function (o) { return { value: o, label: field.labels && field.labels[o] || String(o) }; });
    return h(SelectControl, { value: String(value === undefined ? field.options[0] : value), label: field.label, options: options, onChange: function (v) { onChange(field.key, v); } });
  }
  if (field.kind === 'segmented') {
    return h(SegmentedChoice, { value: value, label: field.label, options: field.options, onChange: function (v) { onChange(field.key, v); } });
  }
  var num = value === undefined || value === null ? field.min : Number(value);
  return h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
    h(RangeControl, { min: field.min, max: field.max, step: field.step, value: num, label: field.label, onChange: function (v) { onChange(field.key, v); } }),
    h(ValueText, null, (Math.round(num * 100) / 100) + (field.unit || '')));
}

function Field(props) {
  var field = props.field;
  var hint = field.hint || '';
  var disabled = !!field.disabled;
  if (field.kind === 'switch') {
    var [helpOpen, setHelpOpen] = React.useState(false);
    return h('div', {
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px',
        padding: '12px 0', borderTop: props.first ? '0' : '0.5px solid ' + colors.border,
        /* Disabled rows stay readable but visibly inert: dimming the whole row
           is the cue, and the note underneath says WHY, so the control never
           looks broken. */
        opacity: disabled ? 0.55 : 1
      }
    },
      h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
          h('label', { style: { fontSize: type.label, fontWeight: 500, lineHeight: '1.5', color: colors.primary } }, field.label),
          field.help ? h(HelpButton, { label: field.label, open: helpOpen, onClick: function () { setHelpOpen(!helpOpen); } }) : null),
        hint ? h('div', { style: { marginTop: '2px', fontSize: type.hint, lineHeight: '1.5', color: colors.tertiary } }, hint) : null,
        field.note ? h('div', { style: { marginTop: '4px', fontSize: type.hint, lineHeight: '1.5', color: colors.tertiary } }, field.note) : null,
        field.help && helpOpen ? h(HelpText, null, field.help) : null),
      /* `skin` and `skinStyle` are STRINGS ('auto'/'off', 'canvas'/'tint'), not
         booleans. Reading them with `!!` made them look on (any non-empty string
         is truthy), but emitting a boolean wrote a value the schema rejects, so
         the switch appeared dead on this page while the popover — which writes
         strings itself — worked. `onValue`/`offValue` map the two shapes. */
      h(Toggle, {
        value: field.onValue ? props.value === field.onValue : !!props.value,
        label: field.label, disabled: disabled,
        onChange: function (v) {
          if (disabled) return;
          props.onChange(field.key, field.onValue ? (v ? field.onValue : field.offValue) : v);
        }
      }));
  }
  return h(FieldShell, {
    first: props.first,
    label: field.label,
    hint: hint,
    help: field.help,
    control: renderControl({ field: field, value: props.value, onChange: props.onChange })
  });
}

function FieldGroup(props) {
  return h('div', { style: { marginTop: '4px' } },
    h(SectionHeading, { title: props.title, summary: props.summary }),
    props.fields.map(function (field, index) {
      return h(Field, { key: field.key, field: field, value: props.value[field.key], onChange: props.onChange, first: index === 0 });
    }));
}

function seasonButtonStyle(active) {
  return {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', padding: '8px 4px 7px',
    borderRadius: '10px', cursor: 'pointer', font: 'inherit',
    border: '1px solid ' + (active ? colors.accent : 'transparent'),
    background: active ? 'color-mix(in srgb, ' + colors.accent + ' 10%, transparent)' : 'transparent'
  };
}

function ConfigSections(props) {
  var value = props.value || {};
  var onChange = props.onChange;
  var activeSeason = resolveSeasonKey(value);

  /* Which season the settings page is showing. It opens on the active season
     and re-syncs when that changes, so "what I see" follows "what is running". */
  var [viewSeason, setViewSeason] = React.useState(activeSeason);
  var lastSeason = React.useRef(activeSeason);
  React.useEffect(function () {
    if (lastSeason.current === activeSeason) return;
    lastSeason.current = activeSeason;
    setViewSeason(activeSeason);
  }, [activeSeason]);

  var noun = SEASON_NOUN[viewSeason] || '粒子';
  var meta = SEASON_META_VIEW.filter(function (m) { return m.key === viewSeason; })[0] || SEASON_META_VIEW[0];
  var [tab, setTab] = React.useState('basic');

  var tabButton = function (key, label, hint) {
    var active = tab === key;
    return h('button', {
      key: key, type: 'button',
      'aria-selected': active ? 'true' : 'false',
      role: 'tab',
      onClick: function () { setTab(key); },
      style: {
        flex: '1 1 0', padding: '8px 12px 9px', cursor: 'pointer', font: 'inherit',
        background: 'transparent', border: '0', borderBottom: '2px solid ' + (active ? colors.accent : 'transparent'),
        color: active ? colors.primary : colors.tertiary,
        fontWeight: active ? 600 : 400, fontSize: type.label, lineHeight: '1.4',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px'
      }
    }, label, h('span', { style: { fontSize: type.small, fontWeight: 400, color: colors.tertiary } }, hint));
  };

  /* 高级 edits the season you are LOOKING AT, which is not necessarily the one
     the effect is drawing. Without its own picker, tuning 冬雪 meant first
     switching the live season to winter and then switching it back — and the
     settings page would snap to whatever the calendar said on every remount. */
  var seasonPicker = h('div', { key: 'seasonpick', style: { marginTop: '2px' } },
    h('div', { style: { fontSize: type.hint, lineHeight: '1.55', color: colors.tertiary, marginBottom: '6px' } },
      '正在编辑哪一季。这里只切换编辑对象，不改变当前应用的季节。'),
    h(SegmentedChoice, {
      label: '编辑哪一季',
      value: viewSeason,
      options: SEASON_META_VIEW.map(function (m) { return { value: m.key, label: m.label, glyph: m.glyph }; }),
      onChange: function (v) { setViewSeason(v); }
    }),
    h('div', {
      style: {
        marginTop: '10px', padding: '10px 12px', borderRadius: '10px',
        background: colors.seasonBg, fontSize: type.hint, lineHeight: '1.55', color: colors.secondary
      }
    }, SEASON_TAGLINE[viewSeason] || ''));

  var basicTab = [
    h(HostAppearanceSection, { key: 'appearance' }),
    h('div', { key: 'rest', style: { marginTop: '2px' } },
      globalGroupDefs(value).map(function (group) {
        return h(FieldGroup, { key: group.title, title: group.title, summary: group.summary, fields: group.fields, value: value, onChange: onChange });
      }))
  ];

  var advancedTab = [
    seasonPicker,
    h('div', { key: 'fields', style: { marginTop: '14px' } },
      h(FieldGroup, {
        title: meta.label + ' · ' + noun + '细节',
        summary: '数量、尺寸、速度、堆积与清扫，以及这一季的皮肤浓度与性能预算。',
        fields: seasonFieldDefs(viewSeason),
        value: value, onChange: onChange
      }))
  ];

  return h('div', null,
    h('div', {
      role: 'tablist',
      style: {
        display: 'flex',
        /* Sticky so the tab you are on stays reachable: the page scrolls, the
           tab strip does not scroll away with it. It needs its own background
           because content scrolls underneath it.

           That background must NOT be a solid colour: canvas mode paints the
           artwork as a background image on the page surfaces, and a solid
           bg-base strip then reads as an opaque band cutting across the
           picture. A translucent wash keeps scrolling content legible without
           hiding the artwork behind it. */
        position: 'sticky', top: 0, zIndex: 2,
        background: 'color-mix(in srgb, ' + colors.pageBg + ' 76%, transparent)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        borderBottom: '0.5px solid ' + colors.border, marginBottom: '4px'
      }
    }, tabButton('basic', '基础', '全局与常用'), tabButton('advanced', '高级', meta.label + '细节')),
    tab === 'basic' ? basicTab : advancedTab
  );
}
