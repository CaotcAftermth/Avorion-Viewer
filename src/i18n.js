// Interface localization. English source strings are the keys, so untranslated text
// falls back to English and existing code keeps working without per-string IDs.
// Translation tables live in ./i18n/<code>.js and load on demand.
export const LANGUAGES = [
  ['en', 'English'],
  ['de', 'Deutsch'],
  ['es', 'Español'],
  ['fr', 'Français'],
  ['ja', '日本語'],
  ['pl', 'Polski'],
  ['pt-BR', 'Português (Brasil)'],
  ['ru', 'Русский'],
  ['zh', '中文（简体）']
];
// Language names stay in their own language so a user can always find theirs.
export const LANGUAGE_OPTIONS = [['auto', 'Automatic'], ...LANGUAGES];
const NATIVE_NAMES = new Set(LANGUAGES.map(([, name]) => name));

let active = 'en', table = {};
const tables = { en: {} };
const listeners = new Set();

export function resolveLanguage(code, preferred = globalThis.navigator?.languages || []) {
  if (code && code !== 'auto') return LANGUAGES.some(([id]) => id === code) ? code : 'en';
  for (const tag of preferred) {
    const lower = String(tag).toLowerCase();
    if (lower === 'pt-br' || lower.startsWith('pt')) return 'pt-BR';
    const base = lower.split('-')[0];
    const match = LANGUAGES.find(([id]) => id.toLowerCase() === base);
    if (match) return match[0];
  }
  return 'en';
}

export async function loadLanguage(code) {
  if (!tables[code]) tables[code] = (await import(`./i18n/${code}.js`)).default;
  return tables[code];
}

export async function setLanguage(code) {
  const next = resolveLanguage(code);
  let loaded;
  try { loaded = await loadLanguage(next); } catch { loaded = null; }
  const resolved = loaded ? next : 'en';
  if (resolved === active && table === (tables[resolved] || {})) return active;
  active = resolved; table = tables[resolved] || {};
  if (globalThis.document) document.documentElement.lang = active;
  listeners.forEach(listener => listener(active));
  return active;
}

export const currentLanguage = () => active;
export function onLanguageChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }

// Translate one English UI string. Menu check marks are kept outside the key so
// "✓  Outliner" reuses the plain entry. Text built from a template, such as
// "Textures · 135", is matched against keys like "Textures · {0}"; a captured value
// that is itself a key ("Top") is translated too.
export function t(text) {
  if (active === 'en' || typeof text !== 'string' || !text || NATIVE_NAMES.has(text)) return text;
  if (Object.hasOwn(table, text)) return table[text];
  const mark = /^(✓\s+)(.+)$/.exec(text);
  if (mark) return mark[1] + t(mark[2]);
  return fromTemplate(text) ?? text;
}

const templateCache = new WeakMap();
const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function templatesFor(current) {
  let entry = templateCache.get(current);
  if (entry) return entry;
  const templates = [];
  for (const key of Object.keys(current)) {
    if (!/\{\d+\}/.test(key)) continue;
    const literal = key.replace(/\{\d+\}/g, '');
    // A template needs a word of its own, so "{0} · {1}" never captures user text.
    if (!/\p{L}{2}/u.test(literal)) continue;
    const order = [];
    const pattern = key.split(/(\{\d+\})/).map(part => {
      const slot = /^\{(\d+)\}$/.exec(part);
      if (!slot) return escapeRegex(part);
      order.push(Number(slot[1]));
      return '(.+?)';
    }).join('');
    templates.push({ key, order, regex: new RegExp(`^${pattern}$`, 's'), weight: literal.length });
  }
  templates.sort((a, b) => b.weight - a.weight);
  templateCache.set(current, entry = { templates, results: new Map() });
  return entry;
}
function fromTemplate(text) {
  if (text.length > 400 || !/\p{L}/u.test(text)) return null;
  const entry = templatesFor(table);
  if (entry.results.has(text)) return entry.results.get(text);
  let result = null;
  for (const { key, order, regex } of entry.templates) {
    const match = regex.exec(text);
    if (!match) continue;
    const values = [];
    order.forEach((slot, i) => { const value = match[i + 1]; values[slot] = Object.hasOwn(table, value) ? table[value] : value; });
    result = table[key].replace(/\{(\d+)\}/g, (_, i) => values[Number(i)] ?? '');
    break;
  }
  if (entry.results.size > 4000) entry.results.clear();
  entry.results.set(text, result);
  return result;
}

// Translate a template such as 'Already assigned to {0}. Clear that binding first.'
export function tf(template, ...values) {
  return t(template).replace(/\{(\d+)\}/g, (_, i) => values[Number(i)] ?? '');
}

// Rendered text is translated in place. The English original is remembered per node;
// if code later replaces the text, the new text becomes the source. Switching
// languages, or back to English, therefore works.
const sources = new WeakMap();
function remember(node, slot, current) {
  let slots = sources.get(node);
  if (!slots) sources.set(node, slots = {});
  const entry = slots[slot];
  if (!entry || entry.written !== current) slots[slot] = { source: current, written: current };
  return slots[slot];
}
// User content (file names, block names, typed text) carries data-no-translate.
// Elements marked data-i18n-html hold inline markup (<b>, <code>) and translate as one
// HTML string; only trusted static markup from index.html uses it.
const SKIP = 'script,style,code,kbd,pre,textarea,[contenteditable=""],[contenteditable="true"],[data-no-translate],[data-i18n-html]';
const ATTRIBUTES = ['title', 'aria-label', 'placeholder'];
function translateText(node) {
  const value = node.nodeValue;
  if (!value || !value.trim() || node.parentElement?.closest(SKIP)) return;
  const entry = remember(node, 'text', value), core = entry.source.trim();
  const next = entry.source.replace(core, t(core));
  entry.written = next;
  if (next !== value) node.nodeValue = next;
}
function translateAttribute(node, name) {
  const value = node.getAttribute(name);
  if (value == null || node.closest('[data-no-translate]')) return;
  const entry = remember(node, name, value), next = t(entry.source);
  entry.written = next;
  if (next !== value) node.setAttribute(name, next);
}
function translateElement(node) {
  if (node.hasAttribute('data-i18n-html') && !node.closest('[data-no-translate]')) {
    const entry = remember(node, 'html', node.innerHTML), next = t(entry.source.trim());
    if (next !== node.innerHTML) node.innerHTML = next;
    entry.written = node.innerHTML;
  }
  for (const name of ATTRIBUTES) if (node.hasAttribute(name)) translateAttribute(node, name);
}
export function translateDom(root) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) { translateText(root); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.currentNode; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) translateText(node);
    else translateElement(node);
  }
}

// Keep a subtree translated as code renders into it, so editors and panels need no
// per-string t() calls: any text or title matching a table key is translated.
// Writes are skipped when nothing changes, so the observer never feeds itself.
export function observeDom(root) {
  if (!root || typeof MutationObserver === 'undefined') return () => {};
  translateDom(root);
  const observer = new MutationObserver(records => {
    if (active === 'en') return;
    for (const record of records) {
      if (record.type === 'characterData') translateText(record.target);
      else if (record.type === 'attributes') { if (record.target.isConnected) translateAttribute(record.target, record.attributeName); }
      else for (const node of record.addedNodes) if (node.isConnected) translateDom(node);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  const stop = onLanguageChange(() => translateDom(root));
  return () => { observer.disconnect(); stop(); };
}
