/**
 * THE ORDER PAGE READS ITS SHAPE, TYPE AND COLOUR FROM TOKENS.
 *
 * The diner's side is on the shared token set (`tokens.css`), so a skin, a
 * built-in look and later the owner's theme move it by setting tokens: every
 * radius, type size, weight, face and colour in `juniper.css` and in the
 * order page's inline styles (every style object in its screens, the size and
 * corner bags they draw from, a tile's corner) reads one, and no colour is
 * typed anywhere in its screens. A literal typed in is a part of the look no
 * token reaches, and the next skin would draw beside it. This fails on one.
 *
 * Allowed without a token: `0`, `50%`, `inherit`, `transparent` and
 * `currentColor`; a size or a corner written as a step and an offset
 * (`calc(var(--text-xs) + 0.5px)`, `calc(var(--radius-control) + 2px)`): the
 * page draws half-pixel sizes and many corners near each step, and keeps every
 * one as it was while following the step a look sets; a heading's `clamp()`
 * between two of those; the kitchen's own sizes (the mark's, the 404's
 * numeral at its largest). `tokens.css` is where the values live, so it is not
 * scanned; nor are the kitchen's staff screens (no look reaches them). A dish's
 * hue is the dish's own data, handed to its tile as a number, never a colour.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SHEETS = ["src/styles/juniper.css", "src/diner/diner.css"];
/** The built-in skins' sheets (`src/diner/skins/`): their shared layout and each skin's rules, read the same way. */
const SKIN_SHEETS = ["src/diner/skins/base.css", ...["soft", "poster", "board"].map((id) => `src/diner/skins/${id}/${id}.css`)];
const tsx = (dir: string) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".tsx") && !f.includes(".test.")).map((f) => `${dir}/${f}`);
const SCREENS = [...tsx("src/diner"), ...tsx("src/components"), "src/app/DinerApp.tsx", ...(exists("src/diner/skin") ? tsx("src/diner/skin") : []), ...["src/diner/skins", "src/diner/skins/soft", "src/diner/skins/poster", "src/diner/skins/board"].filter(exists).flatMap(tsx)];

function exists(dir: string): boolean {
  try {
    readdirSync(join(ROOT, dir));
    return true;
  } catch {
    return false;
  }
}

interface Allowed {
  file: string;
  prop: string;
  value: string;
  why: string;
}

/** Every literal the order page may keep, each with why. Never widen one to let a new value through. */
const ALLOWED: Allowed[] = [];

const STEP = {
  radius: "--radius-(?:card|control|chip|pill|block)",
  size: "--text-(?:2xs|xs|sm|md|base|lg|xl|2xl|3xl|4xl)",
};
const exact = (step: string) => new RegExp(`^var\\(${step}\\)$`);
/** A step and an offset of at most `max` px, in halves. */
const offset = (step: string, max: number) => (v: string) => {
  const m = new RegExp(`^calc\\(var\\(${step}\\) [+-] (\\d+(?:\\.5)?)px\\)$`).exec(v);
  return m !== null && Number(m[1]) <= max;
};
/** A built-in skin's own size or corner, named in its `tokens.css` (`--sk-*`: Poster's huge name, Soft's largest corners). */
const SKIN_OWN = /^var\(--sk-[\w-]+\)$/;
const onSize = (v: string) => exact(STEP.size).test(v) || offset(STEP.size, 6)(v) || /^var\(--jn-(404-max|mark-text)\)$/.test(v) || SKIN_OWN.test(v);
const TOKEN = {
  radius: (v: string) => exact(STEP.radius).test(v) || offset(STEP.radius, 6)(v) || v === "var(--jn-mark-radius)" || SKIN_OWN.test(v),
  size: (v: string) => {
    const clamp = /^clamp\((.+), (\d+(?:\.\d+)?vw), (.+)\)$/.exec(v);
    return onSize(v) || (clamp !== null && onSize(clamp[1]!) && onSize(clamp[3]!));
  },
  weight: (v: string) => /^var\(--weight-(normal|medium|semibold|bold|heavy)\)$/.test(v),
  face: (v: string) => /^var\(--(font-display|font-heading|font-text|font-mono|app-font-text|app-font-mono)\)$/.test(v),
};
const FREE = new Set(["0", "0px", "50%", "inherit"]);

/** A colour written out: a hex, a colour function, or a colour's name. */
const NAMED =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(" ");
const COLOUR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(|(^|[\\s,(])(${NAMED.join("|")})(?=$|[\\s,);])`, "i");

interface Declaration {
  file: string;
  selector: string;
  prop: string;
  value: string;
}

/** Every declaration in a sheet, comments out, `@font-face` skipped. */
function declarations(file: string): Declaration[] {
  const css = readFileSync(join(ROOT, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Declaration[] = [];
  for (const block of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1]!.trim().split("\n").at(-1)!.trim();
    if (selector.startsWith("@font-face")) continue;
    for (const d of block[2]!.matchAll(/([\w-]+)\s*:\s*([^;]+?)\s*(?:!important)?\s*(?:;|$)/g)) out.push({ file, selector, prop: d[1]!, value: d[2]!.replace(/\s+/g, " ").trim() });
  }
  return out;
}

/** A style object's property, as CSS names it; null for one this guard does not read. */
const CSS_PROP: Record<string, string> = {
  fontSize: "font-size",
  fontWeight: "font-weight",
  fontFamily: "font-family",
  font: "font",
  borderRadius: "border-radius",
  borderStartStartRadius: "border-start-start-radius",
  borderStartEndRadius: "border-start-end-radius",
  borderEndStartRadius: "border-end-start-radius",
  borderEndEndRadius: "border-end-end-radius",
  borderTopLeftRadius: "border-top-left-radius",
  borderTopRightRadius: "border-top-right-radius",
  borderBottomLeftRadius: "border-bottom-left-radius",
  borderBottomRightRadius: "border-bottom-right-radius",
  color: "color",
  background: "background",
  backgroundColor: "background-color",
  backgroundImage: "background-image",
  border: "border",
  borderColor: "border-color",
  boxShadow: "box-shadow",
  textShadow: "text-shadow",
  outline: "outline",
  outlineColor: "outline-color",
  fill: "fill",
  stroke: "stroke",
  caretColor: "caret-color",
  accentColor: "accent-color",
  textDecorationColor: "text-decoration-color",
};
const cssProp = (name: string): string | null => CSS_PROP[name] ?? (/^border(Block|Inline)(Start|End)?(Color)?$/.test(name) ? name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`) : null);

/**
 * Every literal a screen styles with: each value a style property (or a tile's `radius`) can take, through the
 * branches of a condition; a value handed in (a variable, a call) is read where it is made. And every string in the
 * file that names a colour, wherever it sits.
 */
function inline(file: string): Declaration[] {
  return inlineIn(readFileSync(join(ROOT, file), "utf8"), file);
}

function inlineIn(src: string, file: string): Declaration[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: Declaration[] = [];
  const leaves = (expr: ts.Expression, prop: string, selector: string) => {
    if (ts.isParenthesizedExpression(expr) || ts.isAsExpression(expr)) return leaves(expr.expression, prop, selector);
    if (ts.isConditionalExpression(expr)) {
      leaves(expr.whenTrue, prop, selector);
      leaves(expr.whenFalse, prop, selector);
      return;
    }
    if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) return leaves(expr.right, prop, selector);
    if (ts.isNumericLiteral(expr)) out.push({ file, selector, prop, value: prop === "font-weight" ? expr.text : expr.text === "0" ? "0" : `${expr.text}px` });
    else if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) out.push({ file, selector, prop, value: expr.text.replace(/\s+/g, " ").trim() });
    else if (ts.isTemplateExpression(expr)) {
      const text = [expr.head.text, ...expr.templateSpans.map((s) => s.literal.text)].join("${}");
      for (const s of expr.templateSpans) leaves(s.expression, prop, selector);
      out.push({ file, selector, prop, value: text.replace(/\s+/g, " ").trim() });
    }
  };
  const visit = (n: ts.Node) => {
    const line = () => `l.${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
    if (ts.isPropertyAssignment(n) && ts.isObjectLiteralExpression(n.parent)) {
      const name = n.name.getText(sf).replace(/["']/g, "");
      const prop = name.startsWith("--") ? name : cssProp(name);
      if (prop !== null) leaves(n.initializer, prop, line());
    }
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === "radius" && n.initializer !== undefined) {
      if (ts.isStringLiteral(n.initializer)) out.push({ file, selector: line(), prop: "border-radius", value: n.initializer.text });
      else if (ts.isJsxExpression(n.initializer) && n.initializer.expression !== undefined) leaves(n.initializer.expression, "border-radius", line());
    }
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && COLOUR.test(n.text)) {
      if (!(ts.isImportDeclaration(n.parent) || ts.isExportDeclaration(n.parent))) out.push({ file, selector: line(), prop: "a string", value: n.text });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

/** A value's words at the top level: a space inside parentheses does not split. */
function words(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let word = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === " " && depth === 0) {
      if (word !== "") out.push(word);
      word = "";
    } else word += ch;
  }
  return word === "" ? out : [...out, word];
}

const allowed = (d: Declaration) => ALLOWED.some((a) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value);

/** What is wrong with a declaration, or null when it reads its token. */
function problem(d: Declaration): string | null {
  if (allowed(d)) return null;
  const { prop, value } = d;
  if (prop === "a string") return "a colour typed in: give it a token in src/styles/tokens.css";
  // The contract button's own tokens, which the kit's guard reads, set per state: on tokens too.
  // Its corners are locked: the kitchen's own (`--jn-contract-radius*`), which no skin sets.
  if (prop === "--app-contract-radius") return TOKEN.radius(value) || /^var\(--jn-contract-radius(-again)?\)$/.test(value) ? null : "the contract button's corner not on --radius-*";
  if (/^--app-contract-(bg|fg|edge|ring)$/.test(prop)) return COLOUR.test(value) ? "a colour not on a token" : null;
  // A custom property set on an element: the dish's own hues, a number each.
  if (prop.startsWith("--")) return /^--jn-hue(-2|-3)?$/.test(prop) && !COLOUR.test(value) ? null : "a custom property: give it its value in src/styles/tokens.css";
  if (prop === "border-radius") return words(value).every((v) => FREE.has(v) || TOKEN.radius(v)) ? null : "a radius not on --radius-*";
  if (/^border-(start|end|top|bottom)-(start|end|left|right)-radius$/.test(prop)) return FREE.has(value) || TOKEN.radius(value) ? null : "a corner not on --radius-*";
  if (prop.endsWith("radius")) return "a radius written another way: write border-radius on --radius-*";
  if (prop === "font-size") return FREE.has(value) || TOKEN.size(value) ? null : "a size not on --text-*";
  if (prop === "font-weight") return FREE.has(value) || TOKEN.weight(value) ? null : "a weight not on --weight-*";
  if (prop === "font-family") return FREE.has(value) || TOKEN.face(value) ? null : "a face not on --font-* or --app-font-*";
  if (prop === "font") return value === "inherit" ? null : "the font shorthand: set its parts on tokens";
  if (COLOUR.test(value)) return "a colour not on a token";
  return null;
}

const list = (ds: Declaration[]) =>
  ds
    .map((d) => ({ d, why: problem(d) }))
    .filter((x) => x.why !== null)
    .map(({ d, why }) => `${d.file} ${d.selector} { ${d.prop}: ${d.value} } — ${why}`);

describe("the order page's sheet", () => {
  it("is scanned", () => {
    expect(SHEETS.flatMap(declarations).length).toBeGreaterThan(200);
  });
  for (const file of SHEETS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(declarations(file))).toEqual([]);
    });
  }
});

describe("the built-in skins' sheets", () => {
  it("are scanned", () => {
    expect(SKIN_SHEETS.flatMap(declarations).length).toBeGreaterThan(400);
  });
  for (const file of SKIN_SHEETS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(declarations(file))).toEqual([]);
    });
  }
});

describe("the order page's inline styles", () => {
  it("are scanned", () => {
    const found = SCREENS.flatMap(inline);
    expect(found.length).toBeGreaterThan(1000);
    expect(found.filter((d) => d.prop === "font-size").length).toBeGreaterThan(200);
    expect(found.filter((d) => d.prop === "border-radius").length).toBeGreaterThan(100);
  });
  for (const file of SCREENS) {
    it(`${file} reads every radius, size, weight, face and colour from a token`, () => {
      expect(list(inline(file))).toEqual([]);
    });
  }
});

describe("the allow-list", () => {
  it("uses every allowed literal at least once, so a stale entry is deleted", () => {
    const all = [...SHEETS.flatMap(declarations), ...SKIN_SHEETS.flatMap(declarations), ...SCREENS.flatMap(inline)];
    expect(ALLOWED.filter((a) => !all.some((d) => (a.file === "*" || a.file === d.file) && a.prop === d.prop && a.value === d.value))).toEqual([]);
  });
});

describe("the guard itself", () => {
  const check = (prop: string, value: string) => problem({ file: "src/diner/x.tsx", selector: "l.1", prop, value });
  it("catches each kind of literal", () => {
    expect(check("border-radius", "12px")).not.toBeNull();
    expect(check("border-radius", "var(--radius-card) 4px")).not.toBeNull();
    expect(check("border-radius", "calc(var(--radius-card) + 12px)")).not.toBeNull();
    expect(check("border-start-start-radius", "16px")).not.toBeNull();
    expect(check("border-top-left-radius", "8px")).not.toBeNull();
    expect(check("font-size", "13.5px")).not.toBeNull();
    expect(check("font-size", "calc(var(--text-xl) + 8px)")).not.toBeNull();
    expect(check("font-size", "calc(var(--radius-card) + 1px)")).not.toBeNull();
    expect(check("font-size", "clamp(28px, 4vw, 44px)")).not.toBeNull();
    expect(check("font-size", "clamp(var(--text-2xl), 4vw, 44px)")).not.toBeNull();
    expect(check("font-weight", "700")).not.toBeNull();
    expect(check("font-family", "Manrope, sans-serif")).not.toBeNull();
    expect(check("font-family", "var(--mono)")).not.toBeNull();
    expect(check("font", "600 13px Manrope")).not.toBeNull();
    expect(check("color", "#fff")).not.toBeNull();
    expect(check("color", "rgba(255,255,255,.7)")).not.toBeNull();
    expect(check("background", "hsl(${} 78% 84% / .95)")).not.toBeNull();
    expect(check("box-shadow", "0 14px 34px rgba(20,20,35,.2)")).not.toBeNull();
    expect(check("color", "white")).not.toBeNull();
    expect(check("--tint", "#8b9096")).not.toBeNull();
    expect(check("--jn-hue", "#8b9096")).not.toBeNull();
    expect(check("a string", "rgba(0,0,0,.045)")).not.toBeNull();
    expect(check("--app-contract-radius", "13px")).not.toBeNull();
    expect(check("--app-contract-bg", "#e11d48")).not.toBeNull();
  });
  it("lets the tokens and the free values through", () => {
    expect(check("border-radius", "calc(var(--radius-control) - 1px)")).toBeNull();
    expect(check("border-start-start-radius", "var(--radius-card)")).toBeNull();
    expect(check("border-radius", "50%")).toBeNull();
    expect(check("border-radius", "var(--jn-mark-radius)")).toBeNull();
    expect(check("font-size", "calc(var(--text-xs) + 0.5px)")).toBeNull();
    expect(check("font-size", "clamp(calc(var(--text-2xl) + 4px), 4vw, calc(var(--text-3xl) + 6px))")).toBeNull();
    expect(check("font-size", "clamp(var(--text-4xl), 11vw, var(--jn-404-max))")).toBeNull();
    expect(check("font-weight", "var(--weight-heavy)")).toBeNull();
    expect(check("font-family", "var(--app-font-mono)")).toBeNull();
    expect(check("background", "var(--jn-tile)")).toBeNull();
    expect(check("border", "1px solid transparent")).toBeNull();
    expect(check("border-inline-end-color", "transparent")).toBeNull();
    expect(check("--jn-hue", "${}")).toBeNull();
    expect(check("--app-contract-radius", "var(--radius-control)")).toBeNull();
    expect(check("--app-contract-bg", "var(--surface-3)")).toBeNull();
  });
  it("reads numbers through a condition's branches, a tile's corner, and a colour in any string", () => {
    const src = 'const a = { fontSize: lg ? 12 : "var(--text-sm)", borderRadius: (on ? 9 : 0), fontWeight: 700 }; const b = <Tile radius={lg ? 13 : 11} />; const c = "rgba(0,0,0,.2)"; const d = { color: `hsl(${h} 1% 2%)` };';
    expect(list(inlineIn(src, "y.tsx")).map((l) => l.replace(/ — .*/, ""))).toEqual([
      "y.tsx l.1 { font-size: 12px }",
      "y.tsx l.1 { border-radius: 9px }",
      "y.tsx l.1 { font-weight: 700 }",
      "y.tsx l.1 { border-radius: 13px }",
      "y.tsx l.1 { border-radius: 11px }",
      "y.tsx l.1 { a string: rgba(0,0,0,.2) }",
      "y.tsx l.1 { color: hsl(${} 1% 2%) }",
      "y.tsx l.1 { a string: hsl( }",
    ]);
  });
});
