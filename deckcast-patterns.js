// deckcast-patterns.js - slide background patterns, asked for in plain words.
//
// A pattern is a small validated spec, never code: a motif from a fixed set,
// up to three hex colours, an optional background colour, an arrangement,
// a density and a scale. The model path composes a spec; the no-key path
// maps pattern words ("blue floral", "dark geometric", "ocean waves") to a
// spec with the built-in engine below. One spec renders two ways that match:
// an inline SVG for the on-screen preview and PptxGenJS shapes in the .pptx.
// Nothing from a model or a visitor is ever evaluated or injected unvalidated:
// every field passes validatePatternSpec before it reaches CSS, SVG or pptx.

export const PATTERN_MOTIFS = [
  "flowers", "leaves", "triangles", "waves", "dots", "stripes", "stars",
  "circuits", "hexagons", "diamonds", "rings", "hearts", "crosses",
  "checker", "rays", "snowflakes", "moons", "clouds", "lightning", "mountains",
];
export const PATTERN_ARRANGEMENTS = ["corner", "border", "grid", "scatter"];

const HEX_RE = /^#?[0-9a-fA-F]{6}$/;
function normHex(value) {
  if (typeof value !== "string" || !HEX_RE.test(value.trim())) return null;
  return value.trim().replace(/^#/, "").toUpperCase();
}

// Strict spec validation. Returns { ok: true, spec } with normalised values,
// or { ok: false, reason } naming the first problem. Unknown motifs, bad
// colours and out-of-range numbers are rejected, never silently repaired
// into something the visitor did not ask for.
export function validatePatternSpec(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, reason: "The pattern needs a motif, colours and an arrangement." };
  }
  const motif = String(input.motif || "").trim().toLowerCase();
  if (!PATTERN_MOTIFS.includes(motif)) {
    return { ok: false, reason: `The motif "${motif || "(none)"}" is not one DeckCast can draw. Supported motifs: ${PATTERN_MOTIFS.join(", ")}.` };
  }
  const rawColors = Array.isArray(input.colors) ? input.colors : [];
  if (rawColors.length < 1 || rawColors.length > 3) {
    return { ok: false, reason: "The pattern needs between one and three colours, as hex values like #D98CA6." };
  }
  const colors = [];
  for (const c of rawColors) {
    const hex = normHex(c);
    if (!hex) return { ok: false, reason: `The colour "${String(c).slice(0, 30)}" is not a hex colour like #D98CA6.` };
    colors.push(hex);
  }
  let background = null;
  if (input.background !== undefined && input.background !== null && input.background !== "") {
    background = normHex(input.background);
    if (!background) return { ok: false, reason: `The background "${String(input.background).slice(0, 30)}" is not a hex colour like #F7E8EC.` };
  }
  const arrangement = String(input.arrangement || "corner").trim().toLowerCase();
  if (!PATTERN_ARRANGEMENTS.includes(arrangement)) {
    return { ok: false, reason: `The arrangement "${arrangement}" is not supported. Use corner, border, grid or scatter.` };
  }
  const density = input.density === undefined ? 3 : Number(input.density);
  if (!Number.isFinite(density) || density < 1 || density > 5) {
    return { ok: false, reason: "Density must be a number from 1 (sparse) to 5 (dense)." };
  }
  const scale = input.scale === undefined ? 1 : Number(input.scale);
  if (!Number.isFinite(scale) || scale < 0.5 || scale > 2) {
    return { ok: false, reason: "Scale must be a number from 0.5 (small motifs) to 2 (large motifs)." };
  }
  const label = String(input.label || "").replace(/[<>"'`]/g, "").trim().slice(0, 60);
  return {
    ok: true,
    spec: {
      motif,
      colors,
      background,
      arrangement,
      density: Math.round(density),
      scale: Math.round(scale * 100) / 100,
      label: label || motif,
    },
  };
}

// Plain-words description of a spec, for chat replies and status lines.
export function describePattern(spec) {
  if (!spec) return "no pattern";
  const where = {
    corner: "in the corners",
    border: "around the border",
    grid: "in a grid across the slide",
    scatter: "scattered across the slide",
  }[spec.arrangement] || "";
  return `${spec.label} pattern ${where}`.trim();
}

// ---- The offline pattern engine ---------------------------------------------
// Pattern words a visitor might type, mapped to a motif with a sensible
// palette and arrangement. Colour words in the request replace the lead
// colour; "dark" and "light" set the background. Anything unrecognised is
// reported plainly instead of silently substituted.

const MOTIF_WORDS = [
  ["flowers", ["floral", "flower", "flowers", "blossom", "blossoms", "roses", "petals", "petal"]],
  ["leaves", ["leaf", "leaves", "foliage", "botanical", "jungle", "tropical", "vines", "vine"]],
  ["triangles", ["geometric", "triangle", "triangles", "geo"]],
  ["waves", ["wave", "waves", "ocean", "sea", "water", "ripple", "ripples", "beach"]],
  ["dots", ["dot", "dots", "polka", "confetti", "speckles", "speckle"]],
  ["stripes", ["stripe", "stripes", "striped"]],
  ["stars", ["star", "stars", "starry", "galaxy", "space", "cosmic", "constellation", "constellations"]],
  ["circuits", ["circuit", "circuits", "motherboard", "electronic", "electronics", "tech", "chip"]],
  ["hexagons", ["hexagon", "hexagons", "honeycomb", "hex"]],
  ["diamonds", ["diamond", "diamonds", "argyle"]],
  ["rings", ["ring", "rings", "circle", "circles", "bubble", "bubbles"]],
  ["hearts", ["heart", "hearts", "love", "valentine"]],
  ["crosses", ["cross", "crosses", "plus"]],
  ["checker", ["checker", "checkered", "chequered", "chequer", "grid", "squares", "chess", "checkerboard"]],
  ["rays", ["rays", "ray", "sunburst", "sunshine", "radial", "sun"]],
  ["snowflakes", ["snowflake", "snowflakes", "snow", "winter", "frost", "ice"]],
  ["moons", ["moon", "moons", "crescent"]],
  ["clouds", ["cloud", "clouds", "sky"]],
  ["lightning", ["lightning", "bolt", "bolts", "electric"]],
  ["mountains", ["mountain", "mountains", "peaks", "peak"]],
];

const MOTIF_DEFAULTS = {
  flowers: { colors: ["D98CA6", "E8C86A", "A8C3A0"], arrangement: "corner", label: "floral" },
  leaves: { colors: ["7FA36B", "A8C3A0", "4E7A4A"], arrangement: "corner", label: "leaves" },
  triangles: { colors: ["6B9CC4", "8EC8EE", "D9A441"], arrangement: "grid", label: "geometric triangles" },
  waves: { colors: ["6B9CC4", "8EC8EE", "3E6E96"], arrangement: "border", label: "ocean waves" },
  dots: { colors: ["D98CA6", "8EC8EE", "E8C86A"], arrangement: "scatter", label: "dots" },
  stripes: { colors: ["8EC8EE", "6B9CC4"], arrangement: "border", label: "stripes" },
  stars: { colors: ["E8C86A", "8EC8EE", "D98CA6"], arrangement: "scatter", label: "stars" },
  circuits: { colors: ["4E7A4A", "8EC8EE", "D9A441"], arrangement: "border", label: "circuit board" },
  hexagons: { colors: ["D9A441", "E8C86A", "B57F2A"], arrangement: "grid", label: "hexagons" },
  diamonds: { colors: ["6B9CC4", "D98CA6", "8EC8EE"], arrangement: "grid", label: "diamonds" },
  rings: { colors: ["8EC8EE", "D98CA6", "A8C3A0"], arrangement: "scatter", label: "rings" },
  hearts: { colors: ["D96A7A", "E8A9BF"], arrangement: "scatter", label: "hearts" },
  crosses: { colors: ["6B5847", "D9A441"], arrangement: "grid", label: "crosses" },
  checker: { colors: ["2B1D12", "E3D9CB"], arrangement: "border", label: "checker" },
  rays: { colors: ["E8C86A", "D9A441"], arrangement: "corner", label: "sun rays" },
  snowflakes: { colors: ["8EC8EE", "6B9CC4", "FFFFFF"], arrangement: "scatter", label: "snowflakes" },
  moons: { colors: ["E8C86A", "8EC8EE"], arrangement: "scatter", label: "moons" },
  clouds: { colors: ["8EC8EE", "FFFFFF", "C9DCEC"], arrangement: "border", label: "clouds" },
  lightning: { colors: ["E8C86A", "D9A441"], arrangement: "scatter", label: "lightning" },
  mountains: { colors: ["6B7A8C", "4A5A6A", "A8C3A0"], arrangement: "border", label: "mountains" },
};

const COLOR_WORDS = {
  blue: "6B9CC4", navy: "2E4A6B", pink: "E8A9BF", rose: "D98CA6", red: "C4504A",
  green: "7FA36B", mint: "A8D8C0", purple: "9A7AB8", violet: "8A6BB8",
  lavender: "C3B2E0", orange: "E08A4A", peach: "F0C0A0", coral: "E88A7A",
  yellow: "E8C86A", gold: "D9A441", golden: "D9A441", teal: "4A9A96",
  turquoise: "5AB8B0", brown: "8A6A4A", black: "2B1D12", white: "FFFFFF",
  grey: "9A938C", gray: "9A938C", silver: "C9C9C9", maroon: "7A3A44",
  olive: "8A9455", cream: "F3E9D7", beige: "E3D9CB",
};

export const OFFLINE_PATTERN_WORDS = MOTIF_WORDS.map(([motif]) => MOTIF_DEFAULTS[motif].label);

// Map a plain-words request to a pattern spec, offline. Returns
// { ok: true, spec } or { ok: false, reason } where the reason lists what
// works without a key and says a custom pattern needs one.
export function patternFromRequest(text) {
  const request = String(text || "").toLowerCase();
  const words = new Set(request.match(/[a-z]+/g) || []);
  if (/\b(remove|clear|none|plain|no pattern)\b/.test(request) && !MOTIF_WORDS.some(([, ws]) => ws.some((w) => words.has(w)))) {
    return { ok: true, spec: null, removed: true };
  }
  let motif = null;
  for (const [name, ws] of MOTIF_WORDS) {
    if (ws.some((w) => words.has(w))) { motif = name; break; }
  }
  if (!motif) {
    return {
      ok: false,
      reason: `DeckCast does not know that pattern yet. Without an AI provider key it can draw: ${OFFLINE_PATTERN_WORDS.join(", ")}. Add a key in AI model settings and the model can compose a custom pattern from those motifs in your colours, or pick one of the patterns above.`,
    };
  }
  const defaults = MOTIF_DEFAULTS[motif];
  const colors = [...defaults.colors];
  const named = Object.keys(COLOR_WORDS).filter((w) => words.has(w));
  if (named.length) {
    colors[0] = COLOR_WORDS[named[0]];
    if (named[1] && colors[1]) colors[1] = COLOR_WORDS[named[1]];
  }
  let background = null;
  if (words.has("dark") || words.has("night") || words.has("midnight")) background = "221A12";
  else if (words.has("light") || words.has("bright") || words.has("pale")) background = "FFF9F5";
  let arrangement = defaults.arrangement;
  if (words.has("border") || words.has("frame") || words.has("edge") || words.has("edges")) arrangement = "border";
  else if (words.has("corner") || words.has("corners")) arrangement = "corner";
  else if (words.has("scattered") || words.has("scatter") || words.has("everywhere")) arrangement = "scatter";
  else if (words.has("grid")) arrangement = "grid";
  let density = 3;
  if (words.has("subtle") || words.has("sparse") || words.has("minimal") || words.has("few")) density = 2;
  if (words.has("dense") || words.has("bold") || words.has("lots") || words.has("many")) density = 5;
  let scale = 1;
  if (words.has("big") || words.has("large")) scale = 1.5;
  if (words.has("small") || words.has("tiny")) scale = 0.7;
  const label = `${named.length ? `${named[0]} ` : ""}${defaults.label}`.trim();
  return validatePatternSpec({ motif, colors, background, arrangement, density, scale, label });
}

// ---- Placement ---------------------------------------------------------------
// One deterministic placement list drives both renderers, in slide inches
// (13.33 x 7.5, the export layout). The preview scales it to its viewBox.

const SLIDE_W = 13.33;
const SLIDE_H = 7.5;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function patternPlacements(spec) {
  const rand = seededRandom(1234567 + spec.motif.length * 977 + spec.density * 131);
  const base = 0.34 * spec.scale;
  const spots = [];
  const add = (x, y, sizeMul = 1, rot = 0) => {
    spots.push({
      x, y,
      size: base * sizeMul * (0.8 + rand() * 0.45),
      rot: rot + Math.round((rand() - 0.5) * 30),
      color: spots.length % spec.colors.length,
    });
  };
  const d = spec.density;
  if (spec.arrangement === "corner") {
    const n = 3 + d * 2;
    for (let i = 0; i < n; i += 1) {
      const t = i / Math.max(1, n - 1);
      add(SLIDE_W - 0.85 - t * 2.1, 0.6 + (i % 3) * 0.55 + t * 0.7, 1.15 - t * 0.4);
      add(0.85 + t * 2.1, SLIDE_H - 0.6 - (i % 3) * 0.55 - t * 0.7, 1.1 - t * 0.4);
    }
  } else if (spec.arrangement === "border") {
    const step = 1.55 - d * 0.16;
    for (let x = 0.55; x < SLIDE_W - 0.3; x += step) {
      add(x, 0.5, 0.9);
      add(x + step / 2, SLIDE_H - 0.5, 0.9);
    }
    for (let y = 1.5; y < SLIDE_H - 1.1; y += step) {
      add(0.5, y, 0.9);
      add(SLIDE_W - 0.5, y + step / 2, 0.9);
    }
  } else if (spec.arrangement === "grid") {
    const step = 2.3 - d * 0.26;
    let row = 0;
    for (let y = 0.8; y < SLIDE_H - 0.4; y += step, row += 1) {
      for (let x = 0.8 + (row % 2) * step * 0.5; x < SLIDE_W - 0.4; x += step) add(x, y, 0.95);
    }
  } else { // scatter
    const n = 10 + d * 9;
    for (let i = 0; i < n; i += 1) {
      add(0.5 + rand() * (SLIDE_W - 1), 0.5 + rand() * (SLIDE_H - 1), 0.9);
    }
  }
  return spots.slice(0, 160);
}

// Pattern ink must never fight the text: full-slide arrangements are faint,
// corner and border accents can be stronger because text sits between them.
export function patternOpacity(spec) {
  return spec.arrangement === "grid" || spec.arrangement === "scatter" ? 0.32 : 0.75;
}

// ---- Preview rendering (inline SVG) ------------------------------------------
// Built only from validated spec values (motif allowlist, hex colours,
// numbers), so the string is safe to parse into the page like diagram SVGs.

function motifSvg(spec, spot, opacity) {
  const c = `#${spec.colors[spot.color % spec.colors.length]}`;
  const c2 = `#${spec.colors[(spot.color + 1) % spec.colors.length]}`;
  const x = spot.x * 100;
  // Preview cards are taller than 16:9 slides, so placements spread over a
  // square viewBox (motifs themselves stay undistorted) and slice-cropping
  // keeps the pattern visible on both tall and short cards.
  const y = (spot.y / SLIDE_H) * 1333;
  const r = spot.size * 100;
  const open = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${spot.rot})" opacity="${opacity}">`;
  const close = "</g>";
  switch (spec.motif) {
    case "flowers": {
      let petals = "";
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        petals += `<circle cx="${(Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(Math.sin(a) * r * 0.62).toFixed(1)}" r="${(r * 0.55).toFixed(1)}" fill="${c}"/>`;
      }
      return `${open}${petals}<circle r="${(r * 0.38).toFixed(1)}" fill="${c2}"/>${close}`;
    }
    case "leaves":
      return `${open}<path d="M ${-r} 0 Q 0 ${-r * 1.1} ${r} 0 Q 0 ${r * 1.1} ${-r} 0 Z" fill="${c}"/><path d="M ${-r} 0 L ${r} 0" stroke="${c2}" stroke-width="${(r * 0.12).toFixed(1)}"/>${close}`;
    case "triangles":
    case "mountains":
      return `${open}<polygon points="0,${-r} ${r},${r * 0.8} ${-r},${r * 0.8}" fill="${c}"/>${close}`;
    case "waves":
      return `${open}<path d="M ${-r * 1.6} 0 Q ${-r * 0.8} ${-r * 0.9} 0 0 T ${r * 1.6} 0" fill="none" stroke="${c}" stroke-width="${(r * 0.32).toFixed(1)}" stroke-linecap="round"/>${close}`;
    case "dots":
      return `${open}<circle r="${(r * 0.55).toFixed(1)}" fill="${c}"/>${close}`;
    case "stripes":
      return `${open}<rect x="${-r * 0.28}" y="${-r * 1.5}" width="${(r * 0.56).toFixed(1)}" height="${(r * 3).toFixed(1)}" rx="${(r * 0.28).toFixed(1)}" fill="${c}"/>${close}`;
    case "stars": {
      let points = "";
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? r : r * 0.45;
        points += `${(Math.cos(a) * rad).toFixed(1)},${(Math.sin(a) * rad).toFixed(1)} `;
      }
      return `${open}<polygon points="${points.trim()}" fill="${c}"/>${close}`;
    }
    case "circuits":
      return `${open}<path d="M ${-r * 1.5} 0 H ${-r * 0.3} V ${-r * 0.9} H ${r * 1.2}" fill="none" stroke="${c}" stroke-width="${(r * 0.16).toFixed(1)}"/><circle cx="${-r * 1.5}" r="${(r * 0.3).toFixed(1)}" fill="${c2}"/><circle cx="${r * 1.2}" cy="${-r * 0.9}" r="${(r * 0.3).toFixed(1)}" fill="${c2}"/>${close}`;
    case "hexagons": {
      let points = "";
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        points += `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)} `;
      }
      return `${open}<polygon points="${points.trim()}" fill="${c}"/>${close}`;
    }
    case "diamonds":
      return `${open}<polygon points="0,${-r} ${r * 0.7},0 0,${r} ${-r * 0.7},0" fill="${c}"/>${close}`;
    case "rings":
      return `${open}<circle r="${(r * 0.8).toFixed(1)}" fill="none" stroke="${c}" stroke-width="${(r * 0.3).toFixed(1)}"/>${close}`;
    case "hearts":
      return `${open}<path d="M 0 ${r * 0.85} C ${-r * 1.3} ${-r * 0.1} ${-r * 0.55} ${-r * 1.05} 0 ${-r * 0.35} C ${r * 0.55} ${-r * 1.05} ${r * 1.3} ${-r * 0.1} 0 ${r * 0.85} Z" fill="${c}"/>${close}`;
    case "crosses":
      return `${open}<path d="M ${-r * 0.3} ${-r} H ${r * 0.3} V ${-r * 0.3} H ${r} V ${r * 0.3} H ${r * 0.3} V ${r} H ${-r * 0.3} V ${r * 0.3} H ${-r} V ${-r * 0.3} H ${-r * 0.3} Z" fill="${c}"/>${close}`;
    case "checker":
      return `${open}<rect x="${-r * 0.8}" y="${-r * 0.8}" width="${(r * 1.6).toFixed(1)}" height="${(r * 1.6).toFixed(1)}" fill="${c}"/>${close}`;
    case "rays":
      return `${open}<polygon points="0,0 ${r * 0.32},${-r * 1.7} ${-r * 0.32},${-r * 1.7}" fill="${c}"/>${close}`;
    case "snowflakes": {
      let arms = "";
      for (let i = 0; i < 3; i += 1) {
        arms += `<rect x="${-r * 0.11}" y="${-r}" width="${(r * 0.22).toFixed(1)}" height="${(r * 2).toFixed(1)}" rx="${(r * 0.11).toFixed(1)}" fill="${c}" transform="rotate(${i * 60})"/>`;
      }
      return `${open}${arms}${close}`;
    }
    case "moons":
      return `${open}<path d="M ${r * 0.75} ${-r} A ${r * 1.25} ${r * 1.25} 0 1 0 ${r * 0.75} ${r} A ${r} ${r} 0 1 1 ${r * 0.75} ${-r} Z" fill="${c}"/>${close}`;
    case "clouds":
      return `${open}<ellipse cx="${-r * 0.55}" cy="${r * 0.25}" rx="${(r * 0.75).toFixed(1)}" ry="${(r * 0.5).toFixed(1)}" fill="${c}"/><ellipse cx="${r * 0.35}" cy="0" rx="${(r * 0.9).toFixed(1)}" ry="${(r * 0.65).toFixed(1)}" fill="${c}"/><ellipse cx="${r * 0.75}" cy="${r * 0.3}" rx="${(r * 0.65).toFixed(1)}" ry="${(r * 0.45).toFixed(1)}" fill="${c}"/>${close}`;
    case "lightning":
      return `${open}<polygon points="${r * 0.35},${-r * 1.2} ${-r * 0.55},${r * 0.15} ${-r * 0.02},${r * 0.15} ${-r * 0.35},${r * 1.2} ${r * 0.55},${-r * 0.15} ${r * 0.02},${-r * 0.15}" fill="${c}"/>${close}`;
    default:
      return `${open}<circle r="${(r * 0.6).toFixed(1)}" fill="${c}"/>${close}`;
  }
}

export function patternSvg(spec) {
  const checked = validatePatternSpec(spec);
  if (!checked.ok) return "";
  const s = checked.spec;
  const opacity = patternOpacity(s);
  const body = patternPlacements(s).map((spot) => motifSvg(s, spot, opacity)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1333 1333" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
}

// ---- Export rendering (PptxGenJS shapes) -------------------------------------
// The same placements, drawn with preset shapes so the .pptx matches the
// preview. Transparency mirrors the preview opacity for text contrast.

const PPTX_SHAPES = {
  triangles: "triangle", mountains: "triangle", diamonds: "diamond",
  hexagons: "hexagon", hearts: "heart", crosses: "plus", stars: "star5",
  moons: "moon", clouds: "cloud", lightning: "lightningBolt", rings: "donut",
  checker: "rect", dots: "ellipse",
};

export function drawPatternPptx(slide, spec) {
  const checked = validatePatternSpec(spec);
  if (!checked.ok) return 0;
  const s = checked.spec;
  const transparency = Math.round((1 - patternOpacity(s)) * 100);
  let drawn = 0;
  const shape = (type, opts) => {
    slide.addShape(type, { line: { type: "none" }, ...opts });
    drawn += 1;
  };
  for (const spot of patternPlacements(s)) {
    const color = s.colors[spot.color % s.colors.length];
    const color2 = s.colors[(spot.color + 1) % s.colors.length];
    const r = spot.size;
    const fill = { color, transparency };
    if (s.motif === "flowers") {
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        shape("ellipse", {
          x: spot.x + Math.cos(a) * r * 0.62 - r * 0.55, y: spot.y + Math.sin(a) * r * 0.62 - r * 0.55,
          w: r * 1.1, h: r * 1.1, fill,
        });
      }
      shape("ellipse", { x: spot.x - r * 0.38, y: spot.y - r * 0.38, w: r * 0.76, h: r * 0.76, fill: { color: color2, transparency } });
    } else if (s.motif === "leaves") {
      shape("teardrop", { x: spot.x - r, y: spot.y - r * 0.6, w: r * 2, h: r * 1.2, rotate: spot.rot + 45, fill });
    } else if (s.motif === "waves") {
      shape("wave", { x: spot.x - r * 1.6, y: spot.y - r * 0.45, w: r * 3.2, h: r * 0.9, fill });
    } else if (s.motif === "stripes") {
      shape("rect", { x: spot.x - r * 0.28, y: spot.y - r * 1.5, w: r * 0.56, h: r * 3, rotate: spot.rot, fill });
    } else if (s.motif === "circuits") {
      shape("rect", { x: spot.x - r * 1.5, y: spot.y - r * 0.08, w: r * 1.2, h: r * 0.16, fill });
      shape("rect", { x: spot.x - r * 0.38, y: spot.y - r * 0.9, w: r * 0.16, h: r * 0.98, fill });
      shape("rect", { x: spot.x - r * 0.3, y: spot.y - r * 0.98, w: r * 1.5, h: r * 0.16, fill });
      shape("ellipse", { x: spot.x - r * 1.8, y: spot.y - r * 0.3, w: r * 0.6, h: r * 0.6, fill: { color: color2, transparency } });
      shape("ellipse", { x: spot.x + r * 0.9, y: spot.y - r * 1.2, w: r * 0.6, h: r * 0.6, fill: { color: color2, transparency } });
    } else if (s.motif === "rays") {
      shape("triangle", { x: spot.x - r * 0.32, y: spot.y - r * 1.7, w: r * 0.64, h: r * 1.7, rotate: spot.rot, fill });
    } else if (s.motif === "snowflakes") {
      for (let i = 0; i < 3; i += 1) {
        shape("rect", { x: spot.x - r * 0.11, y: spot.y - r, w: r * 0.22, h: r * 2, rotate: spot.rot + i * 60, fill });
      }
    } else {
      const type = PPTX_SHAPES[s.motif] || "ellipse";
      const w = s.motif === "clouds" ? r * 2.4 : r * 2;
      const h = s.motif === "clouds" ? r * 1.3 : r * 2;
      shape(type, { x: spot.x - w / 2, y: spot.y - h / 2, w, h, rotate: spot.rot, fill });
    }
  }
  return drawn;
}

// Ink that stays readable on a pattern background: whichever of the site ink
// or cream contrasts more. Used when a spec sets its own background colour.
export function readableInkOn(backgroundHex) {
  const hex = normHex(backgroundHex);
  if (!hex) return "2B1D12";
  const lum = (h) => {
    const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const bg = lum(hex);
  const dark = (bg + 0.05) / (lum("2B1D12") + 0.05);
  const light = (lum("FAF6EF") + 0.05) / (bg + 0.05);
  return dark >= light ? "2B1D12" : "FAF6EF";
}
