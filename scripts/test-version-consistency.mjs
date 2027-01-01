// Gate de consistência de versão/cache (issue #104):
// Confere o badge #version em index.html, ?v= em CSS/JS do index.html,
// imports estáticos relativos e three/addons/... em js/**/*.js, e
// imports dinâmicos relativos usando ${ctx.versionQuery}.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INDEX_PATH = path.join(ROOT, 'index.html');
const JS_DIR = path.join(ROOT, 'js');
const KNOWN_DYNAMIC_EXCEPTIONS = new Set([
  'js/builders.js::three/addons/loaders/KTX2Loader.js',
]);

function toPosix(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join('/');
}

function lineAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function listJsFiles(dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listJsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(full);
    }
  }
  return results;
}

// Remove comentários HTML preservando quebras de linha.
function stripHtmlComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
}

// Remove comentários JS preservando quebras de linha e registra faixas de strings
// para que regexes de import não disparem dentro de literais de texto.
function scanJs(code) {
  let out = '';
  const stringRanges = [];
  const braceStack = []; // 'block' | 'object'
  let lastClosedBrace = null;
  const modeStack = []; // 'template' (texto literal) | 'interp' (${...} código)
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    if (modeStack[modeStack.length - 1] === 'template') {
      // Texto literal do template: faixa ignorada; ${...} volta a ser código (REV-003).
      const start = i;
      while (i < n) {
        if (code[i] === '\\' && i + 1 < n) { out += code[i] + code[i + 1]; i += 2; continue; }
        if (code[i] === '`' || (code[i] === '$' && code[i + 1] === '{')) break;
        out += code[i]; i++;
      }
      if (i > start) stringRanges.push([start, i]);
      if (code[i] === '`') { out += '`'; i++; modeStack.pop(); }
      else if (i < n) { out += '${'; i += 2; braceStack.push('interp'); modeStack.push('interp'); }
      continue;
    }

    if (ch === '/' && next === '/') {
      out += '  ';
      i += 2;
      while (i < n && code[i] !== '\n') {
        out += ' ';
        i++;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      out += '  ';
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        out += code[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) {
        out += '  ';
        i += 2;
      }
      continue;
    }

    if (ch === '/') {
      // Regex literal vs divisão: regex só onde um valor é esperado
      // (após operador/abertura/keyword), nunca após identificador,
      // número, string, ) ] } (REV-001: aspa dentro de regex não abre string).
      const prev = out.replace(/\s+$/, '');
      const prevWord = prev.match(/([A-Za-z_$][\w$]*)$/)?.[1];
      let regexAllowed = !prev || /[(,=:[!&|?;{+\-*%<>^~]$/.test(prev) ||
        (prev.endsWith('}') && lastClosedBrace === 'block') ||
        ['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'instanceof', 'else', 'do'].includes(prevWord);
      if (!regexAllowed && prev.endsWith(')')) {
        // Corpo de if/while/for/with/switch/catch: regex abre expressão.
        let depth = 0;
        for (let j = prev.length - 1; j >= 0; j--) {
          if (prev[j] === ')') depth++;
          else if (prev[j] === '(' && --depth === 0) {
            const kw = prev.slice(0, j).match(/([A-Za-z_$][\w$]*)\s*$/)?.[1];
            regexAllowed = ['if', 'while', 'for', 'with', 'switch', 'catch'].includes(kw);
            break;
          }
        }
      }
      if (regexAllowed) {
        const start = i;
        out += ' ';
        i++;
        let inClass = false;
        while (i < n && code[i] !== '\n') {
          const c = code[i];
          out += ' ';
          i++;
          if (c === '\\' && i < n) { out += ' '; i++; continue; }
          if (c === '[') inClass = true;
          else if (c === ']') inClass = false;
          else if (c === '/' && !inClass) break;
        }
        while (i < n && /[a-z]/i.test(code[i])) { out += ' '; i++; } // flags
        stringRanges.push([start, i]);
        continue;
      }
    }

    if (ch === '`') {
      stringRanges.push([i, i + 1]);
      out += ch; i++;
      modeStack.push('template');
      continue;
    }

    if (ch === "'" || ch === '"') {
      const start = i;
      const quote = ch;
      out += ch;
      i++;
      while (i < n) {
        const c = code[i];
        out += c;
        if (c === '\\' && i + 1 < n) {
          out += code[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          break;
        }
        i++;
      }
      stringRanges.push([start, i]);
      continue;
    }

    if (ch === '{') {
      const prev = out.replace(/\s+$/, '');
      const prevWord = prev.match(/([A-Za-z_$][\w$]*)$/)?.[1];
      const isObject = /[(,=:[!&|?+\-*%<>^~]$/.test(prev) ||
        ['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'instanceof'].includes(prevWord);
      braceStack.push(isObject ? 'object' : 'block');
    } else if (ch === '}') {
      lastClosedBrace = braceStack.pop() ?? 'block';
      if (lastClosedBrace === 'interp') modeStack.pop();
    }
    out += ch;
    i++;
  }
  return { code: out, stringRanges };
}

function isInsideString(index, stringRanges) {
  let lo = 0;
  let hi = stringRanges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const [start, end] = stringRanges[mid];
    if (index < start) hi = mid - 1;
    else if (index >= end) lo = mid + 1;
    else return true;
  }
  return false;
}

function getQueryVersion(spec) {
  const qIdx = spec.indexOf('?');
  if (qIdx === -1) return null;
  const params = new URLSearchParams(spec.slice(qIdx + 1));
  return params.get('v');
}

function isLocalAsset(ref) {
  return (
    !ref.startsWith('data:') &&
    !ref.startsWith('http://') &&
    !ref.startsWith('https://') &&
    !ref.startsWith('//') &&
    /\.(css|m?js)(?:[?#]|$)/i.test(ref)
  );
}

const errors = [];
let indexChecked = 0;
let staticChecked = 0;
let dynamicChecked = 0;
let exceptionsSkipped = 0;

if (!fs.existsSync(INDEX_PATH)) {
  console.error('test-version-consistency: index.html não encontrado');
  process.exit(1);
}

const rawIndex = fs.readFileSync(INDEX_PATH, 'utf8');
const cleanIndex = stripHtmlComments(rawIndex);

const badgeMatch = cleanIndex.match(/<span\s+id=["']version["'][^>]*>\s*v(\d+\.\d+\.\d+)\s*<\/span>/i);
if (!badgeMatch) {
  console.error('index.html:1: badge <span id="version">vX.Y.Z</span> não encontrado ou inválido');
  process.exit(1);
}
const expectedVersion = badgeMatch[1];

// Confere href/src de <link> e <script> locais em index.html.
const tagRe = /<(link|script)\b[^>]*\b(?:href|src)\s*=\s*(["'])([^"']+)\2[^>]*>/gi;
for (const match of cleanIndex.matchAll(tagRe)) {
  const ref = match[3];
  if (!isLocalAsset(ref)) continue;
  const line = lineAt(cleanIndex, match.index);
  const v = getQueryVersion(ref);
  indexChecked++;
  if (v === null) {
    errors.push(`index.html:${line}: asset sem ?v=${expectedVersion}: ${ref}`);
  } else if (v !== expectedVersion) {
    errors.push(`index.html:${line}: ?v=${v} diverge do badge v${expectedVersion}: ${ref}`);
  }
}

if (!fs.existsSync(JS_DIR)) {
  console.error('test-version-consistency: diretório js/ não encontrado');
  process.exit(1);
}

const jsFiles = listJsFiles(JS_DIR);
const staticFromRe = /(?:^|\n|;)[ \t]*(?:import|export)\s+(?:type\s+)?[^;]*?\bfrom\s*(["'])([^"'\r\n]+)\1/g;
const sideEffectRe = /(?:^|\n|;)[ \t]*import\s*(["'])([^"'\r\n]+)\1/g;
const dynamicRe = /\bimport\s*\(\s*(?:`((?:\\.|[^`])*)`|'((?:\\.|[^'])*)'|"((?:\\.|[^"])*)")\s*\)/g;
const versionQueryTplRe = /\$\{\s*ctx\.versionQuery(?:\s*\|\|\s*['"]{2})?\s*\}/;

for (const file of jsFiles) {
  const rel = toPosix(file);
  const { code, stringRanges } = scanJs(fs.readFileSync(file, 'utf8'));

  for (const re of [staticFromRe, sideEffectRe]) {
    re.lastIndex = 0;
    for (const match of code.matchAll(re)) {
      const kwOffset = match[0].search(/\b(?:import|export)\b/);
      if (isInsideString(match.index + kwOffset, stringRanges)) continue;
      const spec = match[2];
      const base = spec.split('?')[0];
      if (base === 'three') continue;
      if (base.startsWith('./') || base.startsWith('../') || base.startsWith('three/addons/')) {
        const line = lineAt(code, match.index + match[0].indexOf(spec));
        const v = getQueryVersion(spec);
        staticChecked++;
        if (v === null) {
          errors.push(`${rel}:${line}: import estático sem ?v=${expectedVersion}: ${spec}`);
        } else if (v !== expectedVersion) {
          errors.push(`${rel}:${line}: import estático ?v=${v} diverge de ${expectedVersion}: ${spec}`);
        }
      }
    }
  }

  dynamicRe.lastIndex = 0;
  for (const match of code.matchAll(dynamicRe)) {
    if (isInsideString(match.index, stringRanges)) continue;
    // Não confundir chamadas a métodos/propriedades `.import()` com
    // o operador de importação dinâmica (inclui `obj?.import()`).
    if (code.slice(0, match.index).trimEnd().endsWith('.')) continue;

    const isTemplate = match[1] !== undefined;
    const spec = match[1] ?? match[2] ?? match[3];
    const line = lineAt(code, match.index);

    if (KNOWN_DYNAMIC_EXCEPTIONS.has(`${rel}::${spec}`)) {
      exceptionsSkipped++;
      continue;
    }
    if (spec === 'three') continue;

    if (spec.startsWith('./') || spec.startsWith('../')) {
      dynamicChecked++;
      if (!isTemplate || !versionQueryTplRe.test(spec)) {
        errors.push(`${rel}:${line}: import dinâmico relativo sem \${ctx.versionQuery}: ${spec}`);
      }
    }
  }
}

if (errors.length > 0) {
  for (const err of errors) {
    console.error(err);
  }
  process.exit(1);
}

console.log(
  `test-version-consistency OK — v${expectedVersion} (${jsFiles.length} arquivos js, ` +
  `index: ${indexChecked}, estáticos: ${staticChecked}, dinâmicos: ${dynamicChecked}, ` +
  `exceções: ${exceptionsSkipped})`
);
