// The site in a second language. The English pages and scripts are the source; the build writes a translated
// copy of each under /<lang>/ from the phrase books in src/i18n/<lang>/*.json.
//
// A phrase book maps one English phrase to its translation. A phrase is the text of one block (a paragraph, a
// heading, a button, a list item), with everything that is not text turned into numbered marks:
//   <1>…</1>   an inline element (a link, <strong>, a span) whose text is part of the phrase
//   <1/>       something kept as it is: <code>, an icon, a <br>, an element without letters
//   {1}        a value the script fills in (the ${…} of a template string)
// The translation carries the same marks, in any order, so tags, attributes, links and values are never typed
// by hand. `null` as the translation keeps the English on purpose (names, signed messages, technical words).
// A phrase with no entry stays in English and is reported (npm run i18n lists them).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse } from "acorn";

/* ---------- Phrase books ---------- */
export function loadBook(root, lang) {
  const dir = join(root, "src", "i18n", lang);
  const book = new Map();
  if (!existsSync(dir)) return book;
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".json")).sort())
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(join(dir, f), "utf8")))) {
      if (book.has(k) && book.get(k) !== v) throw new Error(`src/i18n/${lang}/${f}: "${k.slice(0, 80)}" is already translated differently in another file`);
      book.set(k, v);
    }
  return book;
}

/** Looks phrases up and records what was used and what is missing. */
export class Translator {
  constructor(book) {
    this.book = book;
    this.used = new Set();
    this.missing = new Map(); // phrase -> { where it was first seen, values: what each {n} stands for }
    this.where = "";
    this.describe = () => "";
  }
  get(key, vals = []) {
    if (this.book.has(key)) {
      this.used.add(key);
      return this.book.get(key);
    }
    if (!this.missing.has(key)) this.missing.set(key, { where: this.where, values: vals.map(this.describe) });
    return undefined;
  }
}

/* ---------- HTML ---------- */
const INLINE = new Set("a abbr b bdi bdo br cite code data dfn em i img kbd mark q s samp small span strong sub sup svg time u var wbr".split(" "));
const OPAQUE = new Set(["svg", "code", "kbd", "samp", "var", "img", "br", "wbr", "script", "style", "pre", "canvas", "video", "picture"]);
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const ATTRS = ["aria-label", "alt", "title", "placeholder", "aria-description", "aria-roledescription", "aria-valuetext"];
// data-* attributes the scripts show as text (a step's explanation, a file button's label).
const DATA_ATTRS = /^data-(?:detail|text|input|output|precaution|help|action|tab|note|button|empty|placeholder-short)$/;
// Marks a script value inside a string while it is being translated: one private-use character per value.
const MARK0 = 0xe000;
export const mark = (n) => String.fromCharCode(MARK0 + n);
const MARK = /[\ue000-\uf8ff]/;
const MARKS = /[\ue000-\uf8ff]/g;
const HAS_WORDS = (s) => /[A-Za-z]{2}|\b[AI]\b/.test(s.replace(/&#?\w+;/g, " "));

function tokenize(html) {
  const out = [];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;
  let at = 0;
  for (let m; (m = re.exec(html)); ) {
    if (m.index > at) out.push({ t: "text", s: html.slice(at, m.index) });
    if (!m[2]) out.push({ t: "raw", s: m[0] });
    else {
      const name = m[2].toLowerCase();
      if (m[1]) out.push({ t: "close", name, s: m[0] });
      else {
        const self = VOID.has(name) || /\/\s*$/.test(m[3]);
        out.push({ t: self ? "void" : "open", name, s: m[0], attrs: m[3] });
        if (!self && ["script", "style"].includes(name)) {
          const end = html.toLowerCase().indexOf(`</${name}`, re.lastIndex);
          const stop = end < 0 ? html.length : end;
          if (stop > re.lastIndex) out.push({ t: "raw", s: html.slice(re.lastIndex, stop) });
          re.lastIndex = stop;
        }
      }
    }
    at = re.lastIndex;
  }
  if (at < html.length) out.push({ t: "text", s: html.slice(at) });
  return out;
}

// Balanced tokens -> nodes; null when an inline run opens or closes something outside it.
function toNodes(tokens) {
  const top = [];
  const stack = [{ kids: top }];
  for (const k of tokens) {
    const here = stack[stack.length - 1];
    if (k.t === "text" || k.t === "raw") here.kids.push({ text: k.s, raw: k.t === "raw" });
    else if (k.t === "void") here.kids.push({ name: k.name, open: k.s, close: "", kids: [] });
    else if (k.t === "open") {
      const n = { name: k.name, open: k.s, close: "", kids: [] };
      here.kids.push(n);
      stack.push(n);
    } else {
      if (stack.length < 2 || here.name !== k.name) return null;
      here.close = k.s;
      stack.pop();
    }
  }
  return stack.length === 1 ? top : null;
}
const plain = (n) => (n.text !== undefined ? (n.raw ? "" : n.text) : OPAQUE.has(n.name) ? "" : n.kids.map(plain).join(""));
const source = (n) => (n.text !== undefined ? n.text : n.open + n.kids.map(source).join("") + n.close);
const opaque = (n) => n.text === undefined && (OPAQUE.has(n.name) || /\btranslate="no"/.test(n.open) || !HAS_WORDS(plain(n)));

export function translateHtml(html, tr) {
  const attrs = (tag) =>
    tag.replace(/(\s)([\w-]+)=("([^"]*)"|'([^']*)')/g, (m, sp, name, q, a, b) => {
      const value = a ?? b;
      if (!ATTRS.includes(name.toLowerCase()) && !(DATA_ATTRS.test(name) && /^[A-Z]/.test(value))) return m;
      const done = phraseText(value, tr);
      return done === value ? m : `${sp}${name}=${q[0]}${done}${q[0]}`;
    });
  // An opaque element keeps its text, but its labels are translated.
  const keep = (n) => (n.text !== undefined ? n.text : attrs(n.open) + n.kids.map(keep).join("") + n.close);

  function run(tokens) {
    const nodes = toNodes(tokens);
    if (nodes) return level(nodes);
    // Not balanced on its own (a script joins it with other pieces): each text by itself.
    return tokens.map((k) => (k.t === "text" ? phraseText(k.s, tr) : k.t === "raw" || k.t === "close" ? k.s : attrs(k.s))).join("");
  }
  function level(nodes) {
    // Icons, numbers and spaces at either end stay outside the phrase.
    let a = 0;
    let b = nodes.length;
    const edge = (n) => (n.text !== undefined ? n.raw || !HAS_WORDS(n.text) && !MARK.test(n.text) : opaque(n) && n.name !== "code");
    if (nodes.some((n) => n.text !== undefined && !n.raw && HAS_WORDS(n.text))) {
      while (a < b && edge(nodes[a])) a++;
      while (b > a && edge(nodes[b - 1]) && !(nodes[b - 1].text !== undefined && /[^\s]/.test(nodes[b - 1].text))) b--;
      return nodes.slice(0, a).map(keep).join("") + phrase(nodes.slice(a, b)) + nodes.slice(b).map(keep).join("");
    }
    return nodes.map((n) => (n.text !== undefined ? n.text : opaque(n) ? keep(n) : attrs(n.open) + level(n.kids) + n.close)).join("");
  }
  function phrase(nodes) {
    const parts = []; // tag mark number -> { open, close } or { whole }
    const vals = []; // value mark number -> the private-use character
    const ser = (n) => {
      if (n.text !== undefined) return n.raw ? "" : n.text.replace(MARKS, (c) => `{${vals.push(c)}}`);
      if (opaque(n)) return `<${parts.push({ whole: keep(n) })}/>`;
      const id = parts.push({ open: attrs(n.open), close: n.close });
      return `<${id}>${n.kids.map(ser).join("")}</${id}>`;
    };
    const src = nodes.map(ser).join("");
    const lead = src.match(/^\s*/)[0];
    const tail = src.length > lead.length ? src.match(/\s*$/)[0] : "";
    const key = src.trim().replace(/\s+/g, " ");
    const got = tr.get(key, vals);
    if (got === undefined || got === null) return nodes.map(keep).join("");
    return lead + fill(key, got, parts, vals) + tail;
  }

  let out = "";
  let pending = [];
  const flush = () => {
    if (pending.length) out += run(pending);
    pending = [];
  };
  let skip = 0; // inside <pre> or translate="no" blocks
  for (const k of tokenize(html)) {
    const block = k.name && !INLINE.has(k.name);
    if (skip) {
      if (k.t === "open") skip++;
      else if (k.t === "close") skip--;
      out += k.s;
    } else if (block) {
      flush();
      out += k.t === "close" ? k.s : attrs(k.s);
      if (k.t === "open" && (OPAQUE.has(k.name) || /\btranslate="no"/.test(k.s))) skip = 1;
    } else if (k.t === "raw") {
      flush();
      out += k.s;
    } else pending.push(k);
  }
  flush();
  return out;
}

// Puts the translation's marks back; every mark of the phrase must be there once.
function fill(key, text, parts, vals) {
  const bad = (why) => {
    throw new Error(`Translation of "${key.slice(0, 160)}": ${why}\n  ${text.slice(0, 200)}`);
  };
  const seen = new Set();
  let out = text.replace(/<(\/?)(\d+)(\/?)>|\{(\d+)\}/g, (m, close, id, whole, val) => {
    if (val) {
      if (!vals[val - 1]) bad(`no value ${m} in the phrase`);
      if (seen.has(m)) bad(`${m} appears twice`);
      seen.add(m);
      return vals[val - 1];
    }
    const p = parts[id - 1];
    if (!p) bad(`no element ${m} in the phrase`);
    if (seen.has(m)) bad(`${m} appears twice`);
    seen.add(m);
    if (whole ? p.whole === undefined : p.whole !== undefined) bad(`${m} is the wrong kind of mark`);
    return whole ? p.whole : close ? p.close : p.open;
  });
  parts.forEach((p, i) => {
    const need = p.whole !== undefined ? [`<${i + 1}/>`] : [`<${i + 1}>`, `</${i + 1}>`];
    for (const n of need) if (!seen.has(n)) bad(`${n} is missing`);
  });
  vals.forEach((c, i) => {
    if (!seen.has(`{${i + 1}}`)) out += `\uf8ff${c}`; // told to the script translator, which allows it for plurals only
  });
  return out;
}

/** One text without tags (an attribute, a plain string). */
// A sentence added after another (" The next one.") needs no space in Chinese; code only knows this for scripts.
export function phraseText(text, tr, joined = false) {
  if (!HAS_WORDS(text)) return text;
  const vals = [];
  const src = text.replace(MARKS, (c) => `{${vals.push(c)}}`);
  const key = src.trim().replace(/\s+/g, " ");
  if (!/[A-Za-z]/.test(key.replace(/\{\d+\}/g, ""))) return text;
  const got = tr.get(key, vals);
  if (got === undefined || got === null) return text;
  const lead = joined && (/^[，。；：、（“！？]/.test(got) || (/^[\u3400-\u9fff]/.test(got) && /^[A-Z]/.test(key))) ? "" : src.match(/^\s*/)[0];
  return lead + fill(key, got, [], vals) + src.match(/\s*$/)[0];
}

/* ---------- Scripts ----------
   Only text inside string and template literals changes. A phrase built with + or ${…} is one phrase, so the
   translation can put its values in another order. */
const isText = (n) => (n.type === "Literal" && typeof n.value === "string") || n.type === "TemplateLiteral";
const isConcat = (n) => n.type === "BinaryExpression" && n.operator === "+";

// Strings the browser or the code reads, not people.
const CODE_CALLS = /^(?:querySelector(?:All)?|closest|matches|getElementById|getElementsBy\w+|createElement(?:NS)?|addEventListener|removeEventListener|dispatchEvent|getAttribute|hasAttribute|removeAttribute|toggleAttribute|getItem|setItem|removeItem|getPropertyValue|setProperty|getContext|matchMedia|postMessage|startsWith|endsWith|includes|indexOf|split|join|localeCompare|getRandomValues|importKey|deriveKey|deriveBits|encrypt|decrypt|digest|rpc|request|\$|\$\$|require|import|replace|replaceAll|padStart|padEnd|toLocaleString|toLocaleDateString|toLocaleTimeString|Intl|animate|on|off|get|has|delete|append|searchParams)$/;
export const looksHuman = (s) => {
  const t = s.replace(/<[^>]*>/g, " ").replace(MARKS, " ").replace(/&#?\w+;/g, " ").trim();
  if (!/[A-Za-z]{2}/.test(t)) return false;
  if (/</.test(s) && />/.test(s)) return true;
  if (/^[\ue000-\uf8ff](?: [a-z]{3,}){1,3}[.…:]?(?:\s*[\ue000-\uf8ff]\.?)?$|^[a-z]{3,} [\ue000-\uf8ff]$|^[A-Z][a-z]{2,}(?: [a-z]+)?: [\ue000-\uf8ff]/.test(s.trim())) return true; // "{1} transactions sent", "identity {1}", "Level: {1}"
  if (/^[a-z][\w.:/#-]*$/.test(t)) return false; // identifier, class, path
  if (/^[\w-]+(?:\s+[\w-]+)*$/.test(t) && t === t.toLowerCase() && !/\s\w+\s\w+/.test(t) && !/^(?:in|of|and|to|the|by|at|on|for|from) |\s(?:ago|left|gas|bytes|days?|hours?|minutes?|seconds?)$/.test(t)) return false;
  if (/^(?:https?:|\/|\.|#|0x|--|@)/.test(t) && !/\s/.test(t)) return false;
  if (/^[#.[\w-][^A-Z]*[{:;>=\]]/.test(t) && !/[.!?]$/.test(t) && !/\s\w+\s\w+\s/.test(t) && !/^[A-Z][a-z]+ [a-z]/.test(t)) return false; // selectors and CSS
  return true;
};

//
// Two marks in the source steer it: /*en*/ before a string keeps it in English (a word the code compares or
// saves), /*tr*/ translates a string that would be left alone (an object key or a comparison with a word that is
// shown). The words passed to plural() and count() are always translated.
// errors: only the text of Error objects and marked strings (for the library, which is full of protocol strings).
export function translateJs(src, tr, { file = "", module = false, errors = false } = {}) {
  const how = { ecmaVersion: "latest", sourceType: module ? "module" : "script", allowHashBang: true };
  const ast = parse(src, how);
  const marked = (n) => src.slice(Math.max(0, n.start - 12), n.start).match(/\/\*(en|tr)\*\/\s*$/)?.[1];
  const raw = (n) => src.slice(n.start, n.end);

  // The value of a string expression with a mark for each inner expression.
  function flatten(n, exprs) {
    if (n.type === "Literal" && typeof n.value === "string") return n.value;
    if (n.type === "TemplateLiteral") return n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? mark(exprs.push(n.expressions[i]) - 1) : "")).join("");
    if (isConcat(n) && joins(n)) return flatten(n.left, exprs) + flatten(n.right, exprs);
    return mark(exprs.push(n) - 1);
  }
  // a + b is text (not a sum) when either side is text for certain.
  const joins = (n) => isText(n.left) || isText(n.right) || (isConcat(n.left) && joins(n.left)) || (isConcat(n.right) && joins(n.right));

  function write(text, exprs) {
    let out = "`";
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      const code = text.charCodeAt(i);
      if (code >= MARK0 && code <= 0xf8ff) out += "${" + emit(exprs[code - MARK0]) + "}";
      else if (c === "`" || c === "\\") out += "\\" + c;
      else if (c === "$" && text[i + 1] === "{") out += "\\$";
      else if (c === "\r") out += "\\r";
      else out += c;
    }
    return out + "`";
  }
  // Runs fn with the place in the source noted, for the list of missing phrases.
  function at(node, fn) {
    const before = tr.where;
    tr.where = `${file}:${src.slice(0, node.start).split("\n").length}`;
    const out = fn();
    tr.where = before;
    return out;
  }
  const plural = (n) => n.type === "ConditionalExpression" && [n.consequent, n.alternate].every((x) => x.type === "Literal" && typeof x.value === "string");

  // The source of a node with the strings inside it translated.
  function emit(node, ctx = {}) {
    const sign = marked(node);
    if (sign === "en") return raw(node);
    if (sign === "tr") ctx = { force: true };
    if (ctx.force && node.type === "Identifier") return JSON.stringify(at(node, () => phraseText(node.name, tr)));
    if (isText(node) || (isConcat(node) && joins(node))) {
      const exprs = [];
      const text = flatten(node, exprs);
      if (exprs.length < 0x18f0 && (ctx.force || (!ctx.code && (!errors || ctx.error) && looksHuman(text)))) {
        tr.describe = (c) => (plural(exprs[c.charCodeAt(0) - MARK0]) ? "plural " : "") + raw(exprs[c.charCodeAt(0) - MARK0]);
        let done = at(node, () => (/<[a-z!/]/i.test(text) ? translateHtml(text, tr) : phraseText(text, tr, true)));
        if (done !== text) {
          done = done.replace(/\uf8ff([\ue000-\uf8fe])/g, (m, c) => {
            const e = exprs[c.charCodeAt(0) - MARK0];
            if (!plural(e)) throw new Error(`${file}: a translation leaves out \${${raw(e).slice(0, 80)}}, in "${text.replace(MARKS, "{}").slice(0, 120)}"`);
            return "";
          });
          if (node.type === "Literal" && !/[`\\\n]/.test(done)) return JSON.stringify(done);
          return write(done, exprs);
        }
      }
    }
    // Otherwise copy the source and go into the children.
    let out = "";
    let pos = node.start;
    for (const [child, c] of children(node, ctx)) {
      if (child.start < pos) continue;
      out += src.slice(pos, child.start) + emit(child, c);
      pos = child.end;
    }
    return out + src.slice(pos, node.end);
  }
  function children(node, ctx) {
    const kids = [];
    const add = (n, c = {}) => n && kids.push([n, c]);
    if (node.type === "Property") {
      if (node.computed) add(node.key, { code: true });
      else if (marked(node.key) === "tr") add(node.key, { force: true });
      if (!node.shorthand) add(node.value, /^(?:method|type|event|cache|mode|credentials|kind|key|icon|cls|className|class|route|href|url|src|id|selector|name_|format|hash|namedCurve|weekday|month|day|year|hour|minute|timeZone\w*|lang)$/.test(node.key.name ?? node.key.value ?? "") ? { code: true } : {});
    } else if (node.type === "CallExpression" || node.type === "NewExpression") {
      const callee = node.callee;
      const name = callee.type === "Identifier" ? callee.name : callee.type === "MemberExpression" && !callee.computed ? callee.property.name : "";
      add(callee, ctx);
      const list = callee.type === "MemberExpression" && callee.object.type === "MemberExpression" && callee.object.property?.name === "classList";
      const code = CODE_CALLS.test(name) || list;
      const words = callee.type === "Identifier" && /^(?:plural|count)$/.test(name);
      const error = /^(?:Error|TypeError|RangeError|fail)$/.test(name);
      node.arguments.forEach((a, i) => add(a, words && isText(a) ? { force: true } : error && i === 0 ? { error: true } : code && !["FunctionExpression", "ArrowFunctionExpression"].includes(a.type) && !(name === "replace" && i === 1 && a.type !== "Literal") ? { code: true } : name === "setAttribute" && i === 0 ? { code: true } : {}));
    } else if (node.type === "MemberExpression") {
      add(node.object, ctx);
      if (node.computed) add(node.property, { code: true });
    } else if (node.type === "SwitchCase") {
      add(node.test, { code: true });
      node.consequent.forEach((n) => add(n));
    } else if (node.type === "BinaryExpression" && /^(?:===?|!==?|in)$/.test(node.operator)) {
      add(node.left, { code: true });
      add(node.right, { code: true });
    } else if (node.type === "ExpressionStatement" && node.directive) {
      return [];
    } else if (node.type === "TemplateLiteral") {
      node.expressions.forEach((e) => add(e, ctx.code || ctx.error ? ctx : {}));
    } else if (node.type === "TaggedTemplateExpression") {
      node.quasi.expressions.forEach((e) => add(e));
    } else {
      for (const [k, v] of Object.entries(node)) {
        if (k === "type" || k === "start" || k === "end" || k === "regex") continue;
        for (const n of Array.isArray(v) ? v : [v]) if (n && typeof n.type === "string") add(n, (ctx.code || (ctx.error && node.type === "ConditionalExpression")) && node.type !== "ArrowFunctionExpression" && node.type !== "FunctionExpression" ? ctx : {});
      }
    }
    return kids.sort((x, y) => x[0].start - y[0].start);
  }
  const out = emit(ast);
  parse(src.slice(0, ast.start) + out + src.slice(ast.end), how); // still a valid script
  return src.slice(0, ast.start) + out + src.slice(ast.end);
}

// esbuild: the site's own library files with their text translated. The signer frame is all interface; the library
// holds the strings the contracts and the backup files are built from, so only its error messages change.
export const translatePlugin = (tr) => ({
  name: "translate",
  setup(b) {
    b.onLoad({ filter: /[\\/]src[\\/]lib[\\/][\w-]+\.js$/ }, ({ path }) => {
      const file = path.split(/[\\/]/).pop();
      return { contents: translateJs(readFileSync(path, "utf8"), tr, { file, module: true, errors: file !== "signer.js" }), loader: "js" };
    });
  },
});
