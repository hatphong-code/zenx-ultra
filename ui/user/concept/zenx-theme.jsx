/* ZenX Ultra — consumer front-page theme system
   "Cousin of Topo Atlas": keeps the brand gene (trail metaphor, data integrity,
   mono numerals) but shifts register — warmth, air, an aspirational accent.

   Two axes, each a Tweak:
     palette : "warm" (alpenglow / stone)  |  "cool" (current midnight / emerald)
     mode    : "dark"                       |  "light"

   buildZ() returns an object with the SAME keys the dashboard + atoms already
   read off the module-global Z, so we just Object.assign the result onto Z and
   every gauge / chart / card re-skins for free. Status colors (ready / risk /
   warn / AI) stay constant across palettes so the data never lies — only the
   neutral base + the brand ACCENT swing. */

// fonts shared by every theme
const ZFONTS = {
  serif: "'DM Serif Display', Georgia, serif",   // emotional headlines
  sans:  "'Hanken Grotesk', system-ui, sans-serif", // warm narrative / UI body
  mono:  "'DM Mono', ui-monospace, monospace",   // data, labels, numerals
};

// semantic status colors — identical in every theme (data integrity)
const ZSTATUS_DARK = {
  GREEN: "#00C896", INDIGO: "#6C7EF0", PURPLE: "#8B6FD4",
  AMBER: "#EF9F27", YELLOW: "#F7C940", RED: "#E05555",
};
const ZSTATUS_LIGHT = {
  GREEN: "#0E9E78", INDIGO: "#4F5FD6", PURPLE: "#6E54C0",
  AMBER: "#C77B12", YELLOW: "#C99A06", RED: "#C8443F",
};

// neutral + brand-accent recipes per palette × mode
const ZNEUTRALS = {
  cool: {
    dark: {
      ACCENT: "#00C896",                 // emerald = brand primary (cool)
      BG: "#080C14", CARD: "#1A2335", PANEL: "#1E2535",
      BORDER: "#1E2D42", BORDER_MUTED: "#2D3A4F",
      T1: "#E8F2EE", T2: "#CFE3DC", LABEL: "#AECEC4", MUTED: "#90B5AA", DIM: "#728E84",
      HERO_TINT: "rgba(8,12,20,0.62)",   // overlay scrim on hero photo
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #10161f 0%, #06080d 55%, #04060a 100%)",
    },
    light: {
      ACCENT: "#0E9E78",
      BG: "#EEF3F1", CARD: "#FFFFFF", PANEL: "#F4F8F6",
      BORDER: "#D7E4DE", BORDER_MUTED: "#E3EDE8",
      // Darker muted ramp so labels / nav / icons hold contrast on light bg
      T1: "#13201B", T2: "#2C3D35", LABEL: "#3C5249", MUTED: "#496055", DIM: "#6B8479",
      HERO_TINT: "rgba(12,28,22,0.34)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #f3f7f5 0%, #e6efea 60%, #dde8e2 100%)",
    },
  },
  warm: {
    dark: {
      ACCENT: "#F4B860",                 // alpenglow gold = brand primary (warm)
      BG: "#12100B", CARD: "#211C14", PANEL: "#241E15",
      BORDER: "#2E2718", BORDER_MUTED: "#3C3320",
      T1: "#F3ECDE", T2: "#DBD1BE", LABEL: "#B7A88C", MUTED: "#90836A", DIM: "#5C5440",
      HERO_TINT: "rgba(18,16,11,0.58)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #1c1810 0%, #0f0d08 58%, #0a0805 100%)",
    },
    light: {
      ACCENT: "#C7531C",                 // burnt trail-orange brand primary (warm light)
      BG: "#F3ECDE", CARD: "#FCF8F0", PANEL: "#F7F0E2",
      BORDER: "#E2D5BD", BORDER_MUTED: "#ECE2CE",
      T1: "#201910", T2: "#443A28", LABEL: "#5E4F36", MUTED: "#6A5B41", DIM: "#8A7A58",
      HERO_TINT: "rgba(34,24,12,0.32)",
      bodyBg: "radial-gradient(1100px 700px at 50% -10%, #faf3e6 0%, #efe5d2 60%, #e6d9c0 100%)",
    },
  },
};

// Build a full Z-shaped token set for the given palette × mode.
function buildZ(palette, mode) {
  const p = ZNEUTRALS[palette] ? palette : "warm";
  const m = mode === "light" ? "light" : "dark";
  const neutral = ZNEUTRALS[p][m];
  const status = m === "light" ? ZSTATUS_LIGHT : ZSTATUS_DARK;
  return { ...ZFONTS, ...status, ...neutral, _mode: m, _palette: p };
}

window.ZFONTS = ZFONTS;
window.buildZ = buildZ;
