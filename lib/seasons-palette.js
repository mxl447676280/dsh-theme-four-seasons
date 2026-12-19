/* dsh-theme-four-seasons — seasonal palette layer (browser only).
   ---------------------------------------------------------------------------
   DSH's official skin surface is the theme token layer: `ctx.theme.overrideTokens`
   accepts `{ token: { light, dark } }` and nothing but CSS colour strings. So the
   skin is a seasonal tint pushed through the aliased tokens the Host already
   consumes, instead of a picture painted over the page.

   Design rules, each earned from a rejected iteration:

   1. Visible. A tint that sits 2/255 from the page colour reads as "nothing
      changed". Backgrounds here are 30–60 apart from the neutral base.

   2. Gentle. At full saturation the dark palette reached S=81 (autumn) and read
      as syrup. Backgrounds are now held at S<=21 and accents at S<=31: hue
      identifies the season, not intensity.

   3. Accents carry the season. The page fill alone is nearly invisible on a
      large screen; the brand/selected tokens are what the eye actually catches,
      so they keep somewhat more chroma than the backgrounds.

   4. Every token the Host actually paints with is themed, not just the
      backgrounds. Text, borders, status colours, links and the remaining
      surfaces used to fall through to the Host's neutral blue-grey, which read
      as "themed page, unthemed content": cool grey text on a warm page, a
      saturated #22c55e success green against a palette whose maximum chroma is
      0.088, and black-alpha hairlines on a pink surface. The text/border/status
      tokens below are derived from the same hue and chroma budget as the rest,
      so the whole surface reads as one season.

   Contrast is a gate, not a nicety: body text >= 13:1, secondary >= 5.7:1,
   tertiary >= 4.5:1 (AA), button label >= 5.2:1, and the accent doubles as the
   focus-ring colour, so it must clear 3:1 against the page — that is why
   spring's light accent is #a86c7f and not the brighter #c17f90 it used to be.

   Every value is a pair: the Host rejects a bare string on purpose, since a
   single value goes illegible when the user switches colour scheme. */

var SEASONAL_TOKENS = {
  spring: {
    light: {
      "--dsw-alias-bg-base": "#f9ebf6",
      "--dsw-alias-bg-layer-1": "#fef9fd",
      "--dsw-alias-bg-layer-2": "#f5e3f1",
      "--dsw-specific-sidebar-fill": "#f6e6f3",
      "--dsw-alias-border-l1": "rgba(190,120,140,0.22)",
      "--dsw-alias-border-selected": "#e3bbc6",
      "--dsw-alias-brand-primary": "#96566b",
      "--dsw-alias-state-business-primary": "#a86c7f",
      "--dsw-specific-bubble": "#fce9f8",
      "--dsw-specific-bubble-highlight": "#fae0f5",
      "--dsw-specific-input-major": "#fae4f5",
      "--dsw-alias-button-primary-hover": "#8d5667",
      "--dsw-alias-button-ghost-active-fill": "#f5e9ef",
      "--dsw-alias-button-ghost-active-border": "#d8bac4",
      "--dsw-alias-interactive-bg-hover": "rgba(168,102,123,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(168,102,123,0.14)",
      "--dsw-alias-markdown-code-block": "#f8e8f4",
      "--dsw-alias-markdown-code-block-banner": "#f7e7f3",
      "--dsw-alias-markdown-code-segment-selected": "#fef9fd",
      "--dsw-alias-markdown-code-segment-unselected": "#f7e7f4",
      "--dsw-alias-label-primary": "#221c21",
      "--dsw-alias-label-secondary": "#655562",
      "--dsw-alias-label-tertiary": "#7d6679",
      "--dsw-alias-label-caption": "#7d6679",
      "--dsw-alias-label-primary-foreground": "#fffcff",
      "--dsw-alias-label-on-color": "#fffcff",
      "--dsw-alias-border-l2": "#edd0e7",
      "--dsw-alias-border-l3": "#e3c2dd",
      "--dsw-alias-border-l4": "#d4aecd",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#ffe7ef",
      "--dsw-alias-button-primary-fill": "#96566b",
      "--dsw-alias-button-info-fill": "#96566b",
      "--dsw-alias-link": "#99546b",
      "--dsw-alias-bg-layer-3": "#ebdde8",
      "--dsw-alias-bg-module-platform": "#ebdde8",
      "--dsw-alias-bg-overlay": "#fff8ff",
      "--dsw-specific-selector": "#f8e8f4",
      "--dsw-specific-menu": "color-mix(in srgb, #fff8ff 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#efdbeb",
      "--dsw-specific-sidebar-nav-item-active-accent": "#ffe8ef",
      "--dsw-alias-markdown-citation": "#ebdde8"
    },
    dark: {
      "--dsw-alias-bg-base": "#2a2326",
      "--dsw-alias-bg-layer-1": "#372e31",
      "--dsw-alias-bg-layer-2": "#41363a",
      "--dsw-specific-sidebar-fill": "#231c1f",
      "--dsw-alias-border-l1": "rgba(255,170,190,0.16)",
      "--dsw-alias-border-selected": "#a87483",
      "--dsw-alias-brand-primary": "#f0c6d2",
      "--dsw-alias-state-business-primary": "#e9b1c3",
      "--dsw-specific-bubble": "#33282d",
      "--dsw-specific-bubble-highlight": "#4a323c",
      "--dsw-specific-input-major": "#31242a",
      "--dsw-alias-button-primary-hover": "#d3aeb9",
      "--dsw-alias-button-ghost-active-fill": "#5d4d52",
      "--dsw-alias-button-ghost-active-border": "#836c73",
      "--dsw-alias-interactive-bg-hover": "rgba(240,198,210,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(240,198,210,0.18)",
      "--dsw-alias-markdown-code-block": "#31292c",
      "--dsw-alias-markdown-code-block-banner": "#3e3337",
      "--dsw-alias-markdown-code-segment-selected": "#342b2e",
      "--dsw-alias-markdown-code-segment-unselected": "#322a2d",
      "--dsw-alias-label-primary": "#f8f1f4",
      "--dsw-alias-label-secondary": "#c7b5bd",
      "--dsw-alias-label-tertiary": "#ad939e",
      "--dsw-alias-label-caption": "#ad939e",
      "--dsw-alias-label-primary-foreground": "#181214",
      "--dsw-alias-label-on-color": "#181214",
      "--dsw-alias-border-l2": "rgba(240,198,210,0.13)",
      "--dsw-alias-border-l3": "rgba(240,198,210,0.19)",
      "--dsw-alias-border-l4": "rgba(240,198,210,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#362a2d",
      "--dsw-alias-button-primary-fill": "#f0c6d2",
      "--dsw-alias-button-info-fill": "#f0c6d2",
      "--dsw-alias-link": "#e8bbc8",
      "--dsw-alias-bg-layer-3": "#493b41",
      "--dsw-alias-bg-module-platform": "#493b41",
      "--dsw-alias-bg-overlay": "#3a2f34",
      "--dsw-specific-selector": "#493a40",
      "--dsw-specific-menu": "color-mix(in srgb, #3a2f34 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#34222a",
      "--dsw-specific-sidebar-nav-item-active-accent": "#362a2d",
      "--dsw-alias-markdown-citation": "#493b41"
    }
  },
  summer: {
    light: {
      "--dsw-alias-bg-base": "#e7f0e7",
      "--dsw-alias-bg-layer-1": "#f7fbf7",
      "--dsw-alias-bg-layer-2": "#dbe8dc",
      "--dsw-specific-sidebar-fill": "#dfece0",
      "--dsw-alias-border-l1": "rgba(90,150,100,0.22)",
      "--dsw-alias-border-selected": "#9fc2a5",
      "--dsw-alias-brand-primary": "#3f6b4c",
      "--dsw-alias-state-business-primary": "#5d8a6a",
      "--dsw-specific-bubble": "#e7f3e7",
      "--dsw-specific-bubble-highlight": "#e0f1e0",
      "--dsw-specific-input-major": "#e3f1e3",
      "--dsw-alias-button-primary-hover": "#355a40",
      "--dsw-alias-button-ghost-active-fill": "#e3ebe4",
      "--dsw-alias-button-ghost-active-border": "#a9bcae",
      "--dsw-alias-interactive-bg-hover": "rgba(63,107,76,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(63,107,76,0.14)",
      "--dsw-alias-markdown-code-block": "#e3ede3",
      "--dsw-alias-markdown-code-block-banner": "#e0ece1",
      "--dsw-alias-markdown-code-segment-selected": "#f7fbf7",
      "--dsw-alias-markdown-code-segment-unselected": "#e2ece2",
      "--dsw-alias-label-primary": "#1b201b",
      "--dsw-alias-label-secondary": "#516051",
      "--dsw-alias-label-tertiary": "#5d715d",
      "--dsw-alias-label-caption": "#5d715d",
      "--dsw-alias-label-primary-foreground": "#fcfefc",
      "--dsw-alias-label-on-color": "#fcfefc",
      "--dsw-alias-border-l2": "#c8e3c8",
      "--dsw-alias-border-l3": "#b9d7ba",
      "--dsw-alias-border-l4": "#a4c7a5",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#e4f6e8",
      "--dsw-alias-button-primary-fill": "#3f6b4c",
      "--dsw-alias-button-info-fill": "#3f6b4c",
      "--dsw-alias-link": "#3c6c4a",
      "--dsw-alias-bg-layer-3": "#d4e1d4",
      "--dsw-alias-bg-module-platform": "#d4e1d4",
      "--dsw-alias-bg-overlay": "#f5fff5",
      "--dsw-specific-selector": "#deecde",
      "--dsw-specific-menu": "color-mix(in srgb, #f5fff5 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#d6e8d6",
      "--dsw-specific-sidebar-nav-item-active-accent": "#e5f5e8",
      "--dsw-alias-markdown-citation": "#d4e1d4"
    },
    dark: {
      "--dsw-alias-bg-base": "#1e2621",
      "--dsw-alias-bg-layer-1": "#29332c",
      "--dsw-alias-bg-layer-2": "#313d35",
      "--dsw-specific-sidebar-fill": "#171d19",
      "--dsw-alias-border-l1": "rgba(150,230,170,0.15)",
      "--dsw-alias-border-selected": "#5c7f68",
      "--dsw-alias-brand-primary": "#bfe3c7",
      "--dsw-alias-state-business-primary": "#9ed0ab",
      "--dsw-specific-bubble": "#212e26",
      "--dsw-specific-bubble-highlight": "#284332",
      "--dsw-specific-input-major": "#1e2c23",
      "--dsw-alias-button-primary-hover": "#a8c8af",
      "--dsw-alias-button-ghost-active-fill": "#48584e",
      "--dsw-alias-button-ghost-active-border": "#6c8575",
      "--dsw-alias-interactive-bg-hover": "rgba(191,227,199,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(191,227,199,0.18)",
      "--dsw-alias-markdown-code-block": "#242d27",
      "--dsw-alias-markdown-code-block-banner": "#2e3a32",
      "--dsw-alias-markdown-code-segment-selected": "#263029",
      "--dsw-alias-markdown-code-segment-unselected": "#252e28",
      "--dsw-alias-label-primary": "#eff5f1",
      "--dsw-alias-label-secondary": "#afbfb5",
      "--dsw-alias-label-tertiary": "#8ba293",
      "--dsw-alias-label-caption": "#8ba293",
      "--dsw-alias-label-primary-foreground": "#0f1512",
      "--dsw-alias-label-on-color": "#0f1512",
      "--dsw-alias-border-l2": "rgba(191,227,199,0.13)",
      "--dsw-alias-border-l3": "rgba(191,227,199,0.19)",
      "--dsw-alias-border-l4": "rgba(191,227,199,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#263129",
      "--dsw-alias-button-primary-fill": "#bfe3c7",
      "--dsw-alias-button-info-fill": "#bfe3c7",
      "--dsw-alias-link": "#b3dabc",
      "--dsw-alias-bg-layer-3": "#36443b",
      "--dsw-alias-bg-module-platform": "#36443b",
      "--dsw-alias-bg-overlay": "#2b352f",
      "--dsw-specific-selector": "#34433a",
      "--dsw-specific-menu": "color-mix(in srgb, #2b352f 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#1c2d23",
      "--dsw-specific-sidebar-nav-item-active-accent": "#273129",
      "--dsw-alias-markdown-citation": "#36443b"
    }
  },
  autumn: {
    light: {
      "--dsw-alias-bg-base": "#f8efe5",
      "--dsw-alias-bg-layer-1": "#fdf9f4",
      "--dsw-alias-bg-layer-2": "#f3e8da",
      "--dsw-specific-sidebar-fill": "#f5ecdf",
      "--dsw-alias-border-l1": "rgba(175,125,75,0.22)",
      "--dsw-alias-border-selected": "#d3b392",
      "--dsw-alias-brand-primary": "#8a6344",
      "--dsw-alias-state-business-primary": "#a87f5c",
      "--dsw-specific-bubble": "#fbefe1",
      "--dsw-specific-bubble-highlight": "#f9e8d5",
      "--dsw-specific-input-major": "#f9ebdb",
      "--dsw-alias-button-primary-hover": "#745339",
      "--dsw-alias-button-ghost-active-fill": "#f0e9e1",
      "--dsw-alias-button-ghost-active-border": "#cab9ab",
      "--dsw-alias-interactive-bg-hover": "rgba(138,99,68,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(138,99,68,0.14)",
      "--dsw-alias-markdown-code-block": "#f6ede1",
      "--dsw-alias-markdown-code-block-banner": "#f5ebdf",
      "--dsw-alias-markdown-code-segment-selected": "#fdf9f4",
      "--dsw-alias-markdown-code-segment-unselected": "#f6ece0",
      "--dsw-alias-label-primary": "#221d18",
      "--dsw-alias-label-secondary": "#665849",
      "--dsw-alias-label-tertiary": "#7d6a55",
      "--dsw-alias-label-caption": "#7d6a55",
      "--dsw-alias-label-primary-foreground": "#fffdfb",
      "--dsw-alias-label-on-color": "#fffdfb",
      "--dsw-alias-border-l2": "#eed6bb",
      "--dsw-alias-border-l3": "#e4c9a9",
      "--dsw-alias-border-l4": "#d5b693",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#feede0",
      "--dsw-alias-button-primary-fill": "#8a6344",
      "--dsw-alias-button-info-fill": "#8a6344",
      "--dsw-alias-link": "#8c6240",
      "--dsw-alias-bg-layer-3": "#ece0d3",
      "--dsw-alias-bg-module-platform": "#ece0d3",
      "--dsw-alias-bg-overlay": "#fffaef",
      "--dsw-specific-selector": "#f9ebdd",
      "--dsw-specific-menu": "color-mix(in srgb, #fffaef 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#efdfcd",
      "--dsw-specific-sidebar-nav-item-active-accent": "#fdede1",
      "--dsw-alias-markdown-citation": "#ece0d3"
    },
    dark: {
      "--dsw-alias-bg-base": "#2b2620",
      "--dsw-alias-bg-layer-1": "#38322a",
      "--dsw-alias-bg-layer-2": "#423b31",
      "--dsw-specific-sidebar-fill": "#241f1a",
      "--dsw-alias-border-l1": "rgba(255,190,130,0.15)",
      "--dsw-alias-border-selected": "#8f7250",
      "--dsw-alias-brand-primary": "#eccfa9",
      "--dsw-alias-state-business-primary": "#d9b986",
      "--dsw-specific-bubble": "#342c22",
      "--dsw-specific-bubble-highlight": "#4b3b27",
      "--dsw-specific-input-major": "#32291e",
      "--dsw-alias-button-primary-hover": "#d0b695",
      "--dsw-alias-button-ghost-active-fill": "#5d5344",
      "--dsw-alias-button-ghost-active-border": "#82725e",
      "--dsw-alias-interactive-bg-hover": "rgba(236,207,169,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(236,207,169,0.18)",
      "--dsw-alias-markdown-code-block": "#322d26",
      "--dsw-alias-markdown-code-block-banner": "#3f382e",
      "--dsw-alias-markdown-code-segment-selected": "#352f28",
      "--dsw-alias-markdown-code-segment-unselected": "#332d26",
      "--dsw-alias-label-primary": "#f7f3ee",
      "--dsw-alias-label-secondary": "#c4b8aa",
      "--dsw-alias-label-tertiary": "#a99885",
      "--dsw-alias-label-caption": "#a99885",
      "--dsw-alias-label-primary-foreground": "#17130e",
      "--dsw-alias-label-on-color": "#17130e",
      "--dsw-alias-border-l2": "rgba(236,207,169,0.13)",
      "--dsw-alias-border-l3": "rgba(236,207,169,0.19)",
      "--dsw-alias-border-l4": "rgba(236,207,169,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#352c21",
      "--dsw-alias-button-primary-fill": "#eccfa9",
      "--dsw-alias-button-info-fill": "#eccfa9",
      "--dsw-alias-link": "#e4c59c",
      "--dsw-alias-bg-layer-3": "#4a4136",
      "--dsw-alias-bg-module-platform": "#4a4136",
      "--dsw-alias-bg-overlay": "#383128",
      "--dsw-specific-selector": "#494034",
      "--dsw-specific-menu": "color-mix(in srgb, #383128 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#322618",
      "--dsw-specific-sidebar-nav-item-active-accent": "#342c22",
      "--dsw-alias-markdown-citation": "#4a4136"
    }
  },
  winter: {
    light: {
      "--dsw-alias-bg-base": "#e4edf5",
      "--dsw-alias-bg-layer-1": "#f5f9fc",
      "--dsw-alias-bg-layer-2": "#d6e3ef",
      "--dsw-specific-sidebar-fill": "#dbe7f2",
      "--dsw-alias-border-l1": "rgba(110,145,175,0.22)",
      "--dsw-alias-border-selected": "#9dbbd4",
      "--dsw-alias-brand-primary": "#40637f",
      "--dsw-alias-state-business-primary": "#5a819d",
      "--dsw-specific-bubble": "#e1edf8",
      "--dsw-specific-bubble-highlight": "#d6e7f6",
      "--dsw-specific-input-major": "#dceaf6",
      "--dsw-alias-button-primary-hover": "#36536b",
      "--dsw-alias-button-ghost-active-fill": "#e1e9ee",
      "--dsw-alias-button-ghost-active-border": "#a9b9c5",
      "--dsw-alias-interactive-bg-hover": "rgba(64,99,127,0.08)",
      "--dsw-alias-interactive-bg-active": "rgba(64,99,127,0.14)",
      "--dsw-alias-markdown-code-block": "#e0eaf3",
      "--dsw-alias-markdown-code-block-banner": "#dce8f2",
      "--dsw-alias-markdown-code-segment-selected": "#f5f9fc",
      "--dsw-alias-markdown-code-segment-unselected": "#dee9f2",
      "--dsw-alias-label-primary": "#191f23",
      "--dsw-alias-label-secondary": "#4d5d6b",
      "--dsw-alias-label-tertiary": "#576d81",
      "--dsw-alias-label-caption": "#576d81",
      "--dsw-alias-label-primary-foreground": "#fbfeff",
      "--dsw-alias-label-on-color": "#fbfeff",
      "--dsw-alias-border-l2": "#c2def6",
      "--dsw-alias-border-l3": "#b2d2ee",
      "--dsw-alias-border-l4": "#9cc1e1",
      "--dsw-alias-state-success-primary": "#49745b",
      "--dsw-alias-state-success-tertiary": "#ebf5ef",
      "--dsw-alias-state-warn-primary": "#8f6b3d",
      "--dsw-alias-state-warn-tertiary": "#faf1e6",
      "--dsw-alias-state-error-primary": "#9a5a54",
      "--dsw-alias-state-error-tertiary": "#ffeeec",
      "--dsw-alias-state-business-tertiary": "#e4f2ff",
      "--dsw-alias-button-primary-fill": "#40637f",
      "--dsw-alias-button-info-fill": "#40637f",
      "--dsw-alias-link": "#3d6381",
      "--dsw-alias-bg-layer-3": "#cedce8",
      "--dsw-alias-bg-module-platform": "#cedce8",
      "--dsw-alias-bg-overlay": "#f2fdff",
      "--dsw-specific-selector": "#d8e7f4",
      "--dsw-specific-menu": "color-mix(in srgb, #f2fdff 72%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#d2e5f5",
      "--dsw-specific-sidebar-nav-item-active-accent": "#e5f2fe",
      "--dsw-alias-markdown-citation": "#cedce8"
    },
    dark: {
      "--dsw-alias-bg-base": "#1f262b",
      "--dsw-alias-bg-layer-1": "#283038",
      "--dsw-alias-bg-layer-2": "#2e3841",
      "--dsw-specific-sidebar-fill": "#171c21",
      "--dsw-alias-border-l1": "rgba(160,200,235,0.15)",
      "--dsw-alias-border-selected": "#587a92",
      "--dsw-alias-brand-primary": "#c3dcee",
      "--dsw-alias-state-business-primary": "#a3c7de",
      "--dsw-specific-bubble": "#212c34",
      "--dsw-specific-bubble-highlight": "#233b4b",
      "--dsw-specific-input-major": "#1c2932",
      "--dsw-alias-button-primary-hover": "#acc2d1",
      "--dsw-alias-button-ghost-active-fill": "#46525d",
      "--dsw-alias-button-ghost-active-border": "#697883",
      "--dsw-alias-interactive-bg-hover": "rgba(195,220,238,0.12)",
      "--dsw-alias-interactive-bg-active": "rgba(195,220,238,0.18)",
      "--dsw-alias-markdown-code-block": "#242c32",
      "--dsw-alias-markdown-code-block-banner": "#2c353e",
      "--dsw-alias-markdown-code-segment-selected": "#262e35",
      "--dsw-alias-markdown-code-segment-unselected": "#242c33",
      "--dsw-alias-label-primary": "#eff4f8",
      "--dsw-alias-label-secondary": "#adbdc9",
      "--dsw-alias-label-tertiary": "#899faf",
      "--dsw-alias-label-caption": "#899faf",
      "--dsw-alias-label-primary-foreground": "#0f1519",
      "--dsw-alias-label-on-color": "#0f1519",
      "--dsw-alias-border-l2": "rgba(195,220,238,0.13)",
      "--dsw-alias-border-l3": "rgba(195,220,238,0.19)",
      "--dsw-alias-border-l4": "rgba(195,220,238,0.27)",
      "--dsw-alias-state-success-primary": "#94bca4",
      "--dsw-alias-state-success-tertiary": "#29302b",
      "--dsw-alias-state-warn-primary": "#d2b285",
      "--dsw-alias-state-warn-tertiary": "#322d25",
      "--dsw-alias-state-error-primary": "#ca968e",
      "--dsw-alias-state-error-tertiary": "#352b2a",
      "--dsw-alias-state-business-tertiary": "#282f34",
      "--dsw-alias-button-primary-fill": "#c3dcee",
      "--dsw-alias-button-info-fill": "#c3dcee",
      "--dsw-alias-link": "#b8d3e6",
      "--dsw-alias-bg-layer-3": "#333f47",
      "--dsw-alias-bg-module-platform": "#333f47",
      "--dsw-alias-bg-overlay": "#2a343b",
      "--dsw-specific-selector": "#303e47",
      "--dsw-specific-menu": "color-mix(in srgb, #2a343b 90%, transparent)",
      "--dsw-specific-sidebar-nav-item-active": "#1a2b36",
      "--dsw-specific-sidebar-nav-item-active-accent": "#282f34",
      "--dsw-alias-markdown-citation": "#333f47"
    }
  }
};

/* No SKIN_SEASONS here: seasons-skin.js already declares it, and the build
   inlines both files into ONE scope, so a second copy silently overwrote the
   first. One declaration, in the module that owns the canvas scenes. */

/* ---------- shared UI chrome tokens ----------

   The Host's remaining neutral UI chrome is linked to the seasonal seeds above
   with var()/color-mix() instead of duplicating another 8 copies of every
   colour. The browser resolves these against the active season's light or dark
   block, so both appearance modes and all four seasons stay in lockstep.

   Do not mix with --dsw-alias-bg-base here: canvas mode replaces that token
   with an image gradient, which is not a valid colour for color-mix(). Use
   flat seasonal surfaces such as bg-layer-2 or bg-overlay as the mix anchor.

   Every official COLOUR token that is not a text colour follows the season
   too: status secondaries, diffs, masks, document preview, brand accents,
   illustrations, charts, onboarding gradients and the thinking gradients are
   mapped onto the same seasonal seeds. Text colours (label-*, JSON-tree syntax
   and Shiki highlighting) stay with the Host; their exact values are tuned for
   legibility against many different surfaces. */
var UI_CHROME_TOKENS = {
  /* menus, tooltips and toasts */
  "--dsw-alias-menu-icon": "var(--dsw-alias-label-secondary)",
  "--dsw-menu-surface-fill": "var(--dsw-specific-menu)",
  "--dsw-alias-menu-group-header-fill": "color-mix(in srgb, var(--dsw-alias-bg-overlay) 94%, transparent)",
  "--dsw-alias-tooltip-bg": "color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, #242428)",
  "--dsw-alias-toast-bg": "color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #242428)",

  /* scrollbars */
  "--dsw-alias-scrollbar-bg-l1": "var(--dsw-alias-border-l3)",
  "--dsw-alias-scrollbar-bg-l2": "var(--dsw-alias-border-l4)",
  "--dsw-alias-scrollbar-hover-l1": "var(--dsw-alias-button-ghost-active-border)",
  "--dsw-alias-scrollbar-hover-l2": "var(--dsw-alias-button-ghost-active-border)",

  /* floating toolbar overlays keep a dark scrim in both appearance modes and
     only take the season's hue, so light-on-dark controls stay readable. */
  "--dsw-alias-button-tool-bar-fill-invisible": "color-mix(in srgb, color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #1f1f23) 36%, transparent)",
  "--dsw-alias-button-tool-bar-fill": "color-mix(in srgb, color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #1f1f23) 50%, transparent)",
  "--dsw-alias-button-tool-bar-hover": "color-mix(in srgb, color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, #1f1f23) 60%, transparent)",

  /* buttons and interaction feedback */
  "--dsw-alias-button-contrast-fill": "var(--dsw-alias-label-primary)",
  "--dsw-alias-button-elevated-fill": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-button-floating-fill": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-button-floating-hover": "var(--dsw-alias-bg-layer-3)",
  "--dsw-alias-button-ghost-active-hover": "var(--dsw-alias-interactive-bg-active)",
  "--dsw-alias-button-info-hover": "var(--dsw-alias-button-primary-hover)",
  "--dsw-alias-button-primary-dimmed": "var(--dsw-alias-button-ghost-active-fill)",
  "--dsw-alias-interactive-bg-hover-accent": "var(--dsw-alias-interactive-bg-active)",
  "--dsw-alias-interactive-bg-hover-solid": "var(--dsw-alias-bg-layer-2)",

  /* macOS vibrancy sidebar. The Host defines these on darwin only, and the
     column paints `sidebar-tint` (a translucent mix of the sidebar fill) rather
     than the opaque `sidebar-fill` — so leaving them unthemed put a cool
     blue-grey wash under the seasonal artwork while the centre column under it
     was the season's own base colour. The two met on a visible seam down the
     sidebar's edge and along its footer.
     Each is a mix of the already-themed sidebar fill, so the season carries
     through without inventing a second palette. */
  "--dsw-specific-sidebar-tint": "color-mix(in srgb, color-mix(in srgb, var(--dsw-specific-sidebar-fill) 97%, var(--dsw-alias-brand-primary)) 40%, transparent)",
  "--dsw-specific-sidebar-wash-top": "color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)",
  "--dsw-specific-sidebar-wash-top-clear": "color-mix(in srgb, var(--dsw-alias-brand-primary) 0%, transparent)",
  "--dsw-specific-sidebar-wash-bottom": "color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent)",
  "--dsw-specific-sidebar-wash-bottom-clear": "color-mix(in srgb, var(--dsw-alias-brand-primary) 0%, transparent)",

  /* selection, loading, thin borders and small surfaces */
  "--dsw-alias-bg-multi-select": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-bg-skeleton": "color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent)",
  "--dsw-alias-border-l2-darkmode-thin": "var(--dsw-alias-border-l1)",
  "--dsw-specific-sidebar-nav-item-hover": "var(--dsw-alias-bg-layer-2)",
  "--dsw-specific-tip": "var(--dsw-alias-bg-layer-2)",
  "--dsw-specific-login-input": "var(--dsw-alias-bg-layer-1)",

  /* lowered-emphasis text and Markdown surfaces. Mix with bg-layer-2 rather
     than bg-base because the latter becomes a gradient in canvas mode. */
  "--dsw-alias-label-dimmed": "color-mix(in srgb, var(--dsw-alias-label-tertiary) 50%, var(--dsw-alias-bg-layer-2))",
  "--dsw-alias-label-primary-dimmed": "color-mix(in srgb, var(--dsw-alias-label-primary) 85%, var(--dsw-alias-bg-layer-2))",
  "--dsw-alias-label-primary-inverted": "var(--dsw-alias-label-primary-foreground)",
  "--dsw-alias-label-shimmer": "color-mix(in srgb, var(--dsw-alias-label-primary) 35%, transparent)",
  "--dsw-alias-markdown-inline-code": "var(--dsw-alias-markdown-code-block-banner)",
  "--dsw-alias-markdown-placeholder": "var(--dsw-alias-markdown-code-block)",
  "--dsw-alias-markdown-tag": "var(--dsw-alias-markdown-code-block)",

  /* Newer Host surfaces: plan/schedule/deliverable cards, the always-dark
     hovercard and the layered illustrations. Each is re-pointed at a seasonal
     surface so a neutral neutral-blue card no longer floats on a tinted page. */
  "--dsw-alias-card-fill": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-card-fill-hover": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-hovercard-bg": "var(--dsw-alias-toast-bg)",
  "--dsw-alias-hovercard-state-done": "var(--dsw-alias-state-done-primary)",
  "--dsw-alias-hovercard-state-error": "var(--dsw-alias-state-error-primary)",
  "--dsw-alias-illustration-background": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-illustration-surface": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-illustration-backing": "var(--dsw-alias-bg-layer-3)",
  "--dsw-alias-illustration-detail": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-illustration-inset": "var(--dsw-alias-bg-layer-2)",
  "--dsw-alias-illustration-shadow": "var(--dsw-alias-bg-layer-3)",
  "--dsw-alias-appearance-selected-border": "color-mix(in srgb, var(--dsw-alias-state-business-primary) 55%, var(--dsw-alias-border-l3))",
  "--dsw-specific-file-upload-track": "var(--dsw-alias-border-l2)",
  "--dsw-specific-sidebar-right-flash": "var(--dsw-alias-state-business-primary)",

  /* State markers and chart categories keep their semantic identity but take
     the season's own accent family instead of the Host's blue/violet/green. */
  "--dsw-alias-state-done-primary": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-state-error-secondary": "var(--dsw-alias-state-error-primary)",
  "--dsw-alias-state-success-secondary": "var(--dsw-alias-state-success-primary)",
  "--dsw-alias-state-warn-secondary": "var(--dsw-alias-state-warn-primary)",
  "--dsw-alias-state-idle-primary": "var(--dsw-alias-label-tertiary)",
  "--dsw-alias-chart-messages": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-chart-system": "var(--dsw-alias-state-warn-primary)",
  "--dsw-alias-chart-tools": "var(--dsw-alias-state-success-primary)",
  "--dsw-alias-json-tree-icon": "var(--dsw-alias-label-tertiary)",
  "--dsw-alias-json-tree-hover": "color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)",
  "--dsw-alias-trajectory-accent": "var(--dsw-alias-state-business-primary)",
  "--dsw-alias-brand-primary-invert": "var(--dsw-alias-label-primary)",
  "--dsw-alias-brand-primary-new-colorprimary-new-color": "var(--dsw-alias-state-business-primary)",

  /* Diff surfaces keep red/green meaning, but in the muted seasonal state
     colours instead of Host green-500/red-600. */
  "--dsw-alias-file-diff-added-bg": "var(--dsw-alias-state-success-tertiary)",
  "--dsw-alias-file-diff-added-gutter": "color-mix(in srgb, var(--dsw-alias-state-success-tertiary) 72%, var(--dsw-alias-bg-layer-1))",
  "--dsw-alias-file-diff-added-marker": "var(--dsw-alias-state-success-primary)",
  "--dsw-alias-file-diff-deleted-bg": "var(--dsw-alias-state-error-tertiary)",
  "--dsw-alias-file-diff-deleted-gutter": "color-mix(in srgb, var(--dsw-alias-state-error-tertiary) 72%, var(--dsw-alias-bg-layer-1))",
  "--dsw-alias-file-diff-deleted-marker": "var(--dsw-alias-state-error-primary)",

  /* Document preview, presentation stage and the inverted overlay borders.
     The stage stays dark in both schemes but is now a seasonal near-black. */
  "--dsw-alias-bg-document-preview": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-bg-document-selection": "color-mix(in srgb, var(--dsw-alias-state-business-primary) 40%, transparent)",
  "--dsw-alias-bg-presentation-stage": "color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary))",
  "--dsw-alias-border-inverted": "color-mix(in srgb, var(--dsw-alias-label-primary-foreground) 8%, transparent)",
  "--dsw-alias-border-inverted2": "color-mix(in srgb, var(--dsw-alias-label-primary-foreground) 10%, transparent)",

  /* Onboarding: the accent and its three gradient stops are built from the
     season's brand/link/accent colours rather than the fixed brand blues. */
  "--dsw-alias-onboarding-accent": "var(--dsw-alias-brand-primary)",
  "--dsw-alias-onboarding-card-fill": "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 80%, transparent)",
  "--dsw-alias-onboarding-secondary-fill": "var(--dsw-alias-bg-layer-1)",
  "--dsw-alias-onboarding-checkbox-border": "var(--dsw-alias-border-l3)",
  "--dsw-gradient-onboarding-violet-stops": "var(--dsw-alias-brand-primary) 33.102%, color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, #fff) 50.954%, color-mix(in srgb, var(--dsw-alias-brand-primary) 25%, #fff) 85.326%, var(--dsw-alias-brand-primary)",
  "--dsw-gradient-onboarding-blue-stops": "var(--dsw-alias-state-business-primary) 18.75%, color-mix(in srgb, var(--dsw-alias-state-business-primary) 55%, #fff) 51.78%, color-mix(in srgb, var(--dsw-alias-state-business-primary) 25%, #fff) 86.252%, var(--dsw-alias-state-business-primary)",
  "--dsw-gradient-onboarding-cyan-stops": "var(--dsw-alias-link) 21.154%, color-mix(in srgb, var(--dsw-alias-link) 55%, #fff) 50.954%, color-mix(in srgb, var(--dsw-alias-link) 25%, #fff) 85.326%, var(--dsw-alias-link)",
  "--dsw-linear-gradient-think": "linear-gradient(180deg, var(--dsw-alias-bg-layer-1) 20.19%, transparent 100%)",
  "--dsw-linear-think-select": "linear-gradient(180deg, var(--dsw-alias-bg-layer-2) 20.19%, transparent 100%)"
};

var UI_CHROME_MODES = {
  /* Light mode uses the near-white ink-on-accent colour; dark mode keeps the
     thumb visibly lighter than the off track, as the Host's neutral does. */
  "--dsw-alias-switch-thumb": {
    light: "var(--dsw-alias-label-primary-foreground)",
    dark: "var(--dsw-alias-label-secondary)"
  },

  /* Surfaces whose Host alpha differs between light and dark. */
  "--dsw-alias-card-tile-fill": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 50%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 18%, transparent)"
  },
  "--dsw-alias-interactive-bg-hover-danger": {
    light: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 15%, transparent)"
  },
  "--dsw-alias-code-diff-added": {
    light: "color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent)"
  },
  "--dsw-alias-code-diff-deleted": {
    light: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent)"
  },

  /* Blocking masks: the same alpha ladder as the Host, but the black carries a
     little of the season's accent instead of being neutral grey. */
  "--dsw-alias-bg-mask-1": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 24%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 50%, transparent)"
  },
  "--dsw-alias-bg-mask-2": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 12%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 20%, transparent)"
  },
  "--dsw-alias-bg-mask-3": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 48%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 48%, transparent)"
  },
  "--dsw-alias-bg-mask-photo": {
    light: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 88%, transparent)",
    dark: "color-mix(in srgb, color-mix(in srgb, #000 80%, var(--dsw-alias-state-business-primary)) 88%, transparent)"
  },
  "--dsw-alias-bg-mask-drop": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-overlay) 70%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-overlay) 70%, transparent)"
  },

  /* macOS sidebar glass is a button material, not the whole column. */
  "--dsw-specific-sidebar-glass-fill": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 55%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 22%, transparent)"
  },
  "--dsw-specific-sidebar-glass-hover": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-2) 40%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-2) 30%, transparent)"
  },
  "--dsw-specific-sidebar-glass-collapsed-fill": {
    light: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 35%, transparent)",
    dark: "color-mix(in srgb, var(--dsw-alias-bg-layer-1) 22%, transparent)"
  },
  "--dsw-specific-sidebar-glass-collapsed-hover": {
    light: "var(--dsw-alias-interactive-bg-hover)",
    dark: "var(--dsw-alias-interactive-bg-hover)"
  }
};

for (var uiSeason in SEASONAL_TOKENS) {
  for (var uiMode of ["light", "dark"]) {
    var uiPalette = SEASONAL_TOKENS[uiSeason][uiMode];
    for (var uiName in UI_CHROME_TOKENS) uiPalette[uiName] = UI_CHROME_TOKENS[uiName];
    for (var uiModeName in UI_CHROME_MODES) uiPalette[uiModeName] = UI_CHROME_MODES[uiModeName][uiMode];
  }
}
