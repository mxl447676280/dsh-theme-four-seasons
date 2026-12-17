import z from "@deepseek-ai/schemastery";

export const name = "dsh-theme-four-seasons";

/* Schemastery's extra() is immutable: it returns a new schema carrying the
   metadata. Returning the original (as this helper used to) silently dropped
   `volatile`, so the Host settings service exposed no editable fields and the
   linked client could never persist its configuration. */
const editable = (schema) => schema.extra("volatile", true);

const slider = (defaultValue, min, max, step) => editable(
  z.number()
    .default(defaultValue)
    .min(min)
    .max(max)
    .step(step)
    .extra("control", "slider")
    .extra("min", min)
    .extra("max", max)
    .extra("step", step)
);

const oneOf = (values, defaultValue) => editable(z.union(values.map((v) => z.const(v))).default(defaultValue));

const SEASONS = ["spring", "summer", "autumn", "winter"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* Every season owns a complete, independent profile. There are no global
   "数量 / 速度 / 透明度" knobs left to fall back to: the game is that switching
   seasons shows you a different set of controls, named after that season's
   effect (冬雪飘落速度, 春樱数量, …). */
const perSeason = {};
for (const season of SEASONS) {
  const c = cap(season);
  perSeason[season + "Density"] = slider(1, 0.1, 2.5, 0.1);
  perSeason[season + "Size"] = slider(1, 0.4, 2.2, 0.05);
  perSeason[season + "Speed"] = slider(1, 0.3, 3, 0.1);
  perSeason[season + "Opacity"] = slider(1, 0.1, 1.6, 0.05);
  perSeason[season + "Sway"] = slider(100, 0, 100, 5);
  perSeason[season + "PileSpeed"] = slider(1, 0.2, 2.5, 0.1);
  perSeason[season + "ClearAt"] = slider(1, 0.2, 2.5, 0.1);
  perSeason[season + "ActorSpeed"] = slider(1, 0.3, 2.5, 0.1);
  perSeason[season + "SkinOpacity"] = slider(100, 0, 100, 1);
  perSeason[season + "Accumulation"] = editable(z.boolean().default(true));
  /* How many motes one keystroke sheds: 0 is off, 9 is the burst the old
     on/off switch gave. Numeric so the quick popover and the settings page can
     both offer a slider whose left end is "no splash". */
  perSeason[season + "TypingEffect"] = slider(9, 0, 9, 1);
  perSeason[season + "FarPercent"] = slider(55, 0, 100, 5);
  perSeason[season + "MidPercent"] = slider(45, 0, 100, 5);
  /* Per-season engine caps: each season gets its own particle budget. */
  perSeason[season + "MaxParticles"] = slider(180, 0, 300, 10);
  perSeason[season + "DrawBudget"] = slider(240, 50, 300, 10);
  perSeason[season + "DegradeFps"] = slider(45, 15, 60, 1);
}

export const Config = z.object({
  /* Master switches */
  season: oneOf(["auto", "spring", "summer", "autumn", "winter"], "auto"),
  /* Skin palette selection: follow the season, off, or pin a season. The
     strength for each season lives in <season>SkinOpacity below. */
  skin: oneOf(["auto", "off", "spring", "summer", "autumn", "winter"], "auto"),
  /* tint = flat seasonal colour; canvas = the season's full SVG artwork.
     Orthogonal to `skin`, which chooses the season. */
  skinStyle: oneOf(["tint", "canvas"], "canvas"),

  /* ---- per-season profiles ---- */
  ...perSeason,

  /* ---- shared layout / engine behaviour ---- */
  scope: oneOf(["full", "safe", "conversation"], "full"),
  overlayPolicy: oneOf(["avoid", "below", "above"], "avoid"),
  reducedMotion: oneOf(["system", "force", "ignore"], "system"),
  showQuickEntry: editable(z.boolean().default(true)),
  safeStrength: slider(70, 0, 100, 5)
}).loose();

/* No `settings.configure({ auto: false })` here on purpose: leaving the
   automatic presentation on is what makes DSH render this plugin's Config as a
   settings page. Suppressing it removes the only entry the user can reach. */
export function apply() {}
