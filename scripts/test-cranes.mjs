import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOGISTICS_PATH = path.join(ROOT, 'js', 'systems', 'deck-logistics.js');
const NAV_ZONES_PATH = path.join(ROOT, 'js', 'nav-zones.js');
const JS_DIR = path.join(ROOT, 'js');

const EXPECTED_OBSTACLES = [
  { id: 'crane-aft-port', x: -38, z: -17.2, r: 2.0 },
  { id: 'crane-aft-starboard', x: -38, z: 17.2, r: 2.0 },
  { id: 'crane-forward-port', x: 38, z: -17.2, r: 2.0 },
  { id: 'crane-ahc-forward-starboard', x: 38, z: 17.2, r: 2.4 },
];

const EXPECTED_PLATES = ['SWL 165 t', 'SWL 100 t'];
const EPS = 1e-6;

function fail(msg) {
  console.error(`FAIL test-cranes: ${msg}`);
  process.exit(1);
}

function skipQuoted(src, startIdx) {
  const quote = src[startIdx];
  let i = startIdx + 1;
  const n = src.length;
  while (i < n) {
    if (src[i] === '\\') {
      i += 2;
      continue;
    }
    if (src[i] === quote) return i + 1;
    i += 1;
  }
  return n;
}

function skipRegexLiteral(src, startIdx) {
  let i = startIdx + 1;
  const n = src.length;
  let inClass = false;
  while (i < n) {
    const c = src[i];
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    else if (c === '/' && !inClass) {
      i += 1;
      while (i < n && /[a-z]/i.test(src[i])) i += 1;
      return i;
    } else if (c === '\n') {
      return startIdx + 1;
    }
    i += 1;
  }
  return n;
}

function isRegexStart(prevToken, prevChar) {
  if (!prevChar) return true;
  if ('(=,:[!&|?{};~^+-*%<>'.includes(prevChar)) return true;
  return /^(return|throw|case|in|of|typeof|void|delete|new|else|do|yield|await)$/.test(
    prevToken
  );
}

/**
 * Strip JS comments while preserving string literals (', ", `) and regex
 * literals (/.../) so quotes inside regexes or '//' inside URLs do not corrupt parsing.
 */
function stripComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let prevChar = '';
  let prevToken = '';
  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === "'" || ch === '"' || ch === '`') {
      const end = skipQuoted(src, i);
      out += src.slice(i, end);
      prevChar = ch;
      prevToken = '';
      i = end;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < n && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }
    if (ch === '/' && isRegexStart(prevToken, prevChar)) {
      const end = skipRegexLiteral(src, i);
      if (end > i + 1) {
        out += src.slice(i, end);
        prevChar = '/';
        prevToken = '';
        i = end;
        continue;
      }
    }
    out += ch;
    if (/\w|\$/.test(ch)) {
      prevToken = /\w|\$/.test(prevChar) ? prevToken + ch : ch;
      prevChar = ch;
    } else if (!/\s/.test(ch)) {
      prevChar = ch;
      prevToken = '';
    }
    i += 1;
  }
  return out;
}

function collectJsFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectJsFiles(full));
    else if (/\.(m?js)$/i.test(entry.name)) files.push(full);
  }
  return files.sort();
}

function readBalanced(src, openIdx, openChar, closeChar) {
  let depth = 0;
  let i = openIdx;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i = skipQuoted(src, i);
      continue;
    }
    if (ch === openChar) depth += 1;
    else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return -1;
}

function splitTopLevelArgs(argStr) {
  const args = [];
  let start = 0;
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  let i = 0;
  const n = argStr.length;
  while (i < n) {
    const ch = argStr[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i = skipQuoted(argStr, i);
      continue;
    }
    if (ch === '(') paren += 1;
    else if (ch === ')') paren -= 1;
    else if (ch === '{') brace += 1;
    else if (ch === '}') brace -= 1;
    else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket -= 1;
    else if (ch === ',' && paren === 0 && brace === 0 && bracket === 0) {
      const part = argStr.slice(start, i).trim();
      if (part) args.push(part);
      start = i + 1;
    }
    i += 1;
  }
  const tail = argStr.slice(start).trim();
  if (tail) args.push(tail);
  return args;
}


function unquoteExact(token) {
  const m = token.trim().match(/^(['"`])([^'"`]*)\1$/);
  return m ? m[2] : null;
}

/**
 * Find real call expressions fnName(...) skipping occurrences inside string literals.
 */
function findCalls(src, fnName) {
  const calls = [];
  let i = 0;
  const n = src.length;
  let prevChar = '';
  let prevToken = '';
  while (i < n) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i = skipQuoted(src, i);
      prevChar = ch;
      prevToken = '';
      continue;
    }
    if (ch === '/' && isRegexStart(prevToken, prevChar)) {
      const end = skipRegexLiteral(src, i);
      if (end > i + 1) {
        i = end;
        prevChar = '/';
        prevToken = '';
        continue;
      }
    }
    if (src.startsWith(fnName, i)) {
      const before = i > 0 ? src[i - 1] : '';
      const afterIdx = i + fnName.length;
      const after = afterIdx < n ? src[afterIdx] : '';
      const validBefore = !/[\w$.]/.test(before);
      const validAfter = !/[\w$]/.test(after);
      if (validBefore && validAfter) {
        let j = afterIdx;
        while (j < n && /\s/.test(src[j])) j += 1;
        if (src[j] === '(') {
          const closeIdx = readBalanced(src, j, '(', ')');
          if (closeIdx !== -1) {
            const rawArgs = src.slice(j + 1, closeIdx);
            calls.push({ rawArgs, args: splitTopLevelArgs(rawArgs), index: i });
          }
          prevChar = '(';
          prevToken = '';
          i = j + 1;
          continue;
        }
      }
    }
    if (/\w|\$/.test(ch)) {
      prevToken = /\w|\$/.test(prevChar) ? prevToken + ch : ch;
      prevChar = ch;
    } else if (!/\s/.test(ch)) {
      prevChar = ch;
      prevToken = '';
    }
    i += 1;
  }
  return calls;
}

function parseCranePositions(logisticsSrc) {
  const re = /for\s*\(\s*const\s*\[\s*x\s*,\s*z\s*,\s*dx\s*,\s*ahc\s*\]\s*of\s*\[/g;
  const matches = [...logisticsSrc.matchAll(re)];
  if (matches.length !== 1) {
    fail(
      `esperada exatamente 1 tabela for (const [x,z,dx,ahc] of [...]) em deck-logistics.js, encontrada(s): ${matches.length}`
    );
  }
  const openBracket = logisticsSrc.indexOf('[', matches[0].index + matches[0][0].length - 1);
  const closeBracket = readBalanced(logisticsSrc, openBracket, '[', ']');
  if (closeBracket === -1) {
    fail('tabela de guindastes malformada (colchete não fechado) em deck-logistics.js');
  }
  const body = logisticsSrc.slice(openBracket + 1, closeBracket);
  const rowRe = /\[([^\]]+)\]/g;
  const rows = [];
  let rm;
  while ((rm = rowRe.exec(body)) !== null) {
    const parts = rm[1].split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length !== 4) {
      fail(`linha de guindaste inválida em deck-logistics.js: [${rm[1]}] (esperados 4 campos)`);
    }
    const x = Number(parts[0]);
    const z = Number(parts[1]);
    const dx = Number(parts[2]);
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(dx)) {
      fail(`valores numéricos inválidos na tabela de guindastes: [${rm[1]}]`);
    }
    if (parts[3] !== 'true' && parts[3] !== 'false') {
      fail(`flag ahc inválida na tabela de guindastes: [${rm[1]}]`);
    }
    rows.push({ x, z, dx, ahc: parts[3] === 'true' });
  }
  return rows;
}

function parseNavObstacles(navSrc) {
  const found = [];
  const idRe = /(['"`])(crane-[a-z0-9-]+)\1/g;
  let m;
  while ((m = idRe.exec(navSrc)) !== null) {
    const id = m[2];
    let back = m.index - 1;
    let braceDepth = 0;
    let parenDepth = 0;
    let bracketDepth = 0;
    let containerStart = -1;
    let containerType = null;
    while (back >= 0) {
      const c = navSrc[back];
      if (c === '}') braceDepth += 1;
      else if (c === ')') parenDepth += 1;
      else if (c === ']') bracketDepth += 1;
      else if (c === '{') {
        if (braceDepth === 0 && parenDepth === 0 && bracketDepth === 0) {
          containerStart = back;
          containerType = 'obj';
          break;
        }
        if (braceDepth > 0) braceDepth -= 1;
      } else if (c === '(') {
        if (parenDepth === 0 && braceDepth === 0 && bracketDepth === 0) {
          containerStart = back;
          containerType = 'call';
          break;
        }
        if (parenDepth > 0) parenDepth -= 1;
      } else if (c === '[') {
        if (bracketDepth === 0 && braceDepth === 0 && parenDepth === 0) {
          containerStart = back;
          containerType = 'arr';
          break;
        }
        if (bracketDepth > 0) bracketDepth -= 1;
      }
      back -= 1;
    }
    if (containerStart === -1) {
      fail(`obstáculo ${id} em nav-zones.js sem bloco/chamada/tupla envolvente reconhecível`);
    }
    const openChar = containerType === 'obj' ? '{' : containerType === 'arr' ? '[' : '(';
    const closeChar = containerType === 'obj' ? '}' : containerType === 'arr' ? ']' : ')';
    const containerEnd = readBalanced(navSrc, containerStart, openChar, closeChar);
    if (containerEnd === -1) {
      fail(`obstáculo ${id} em nav-zones.js com delimitador não fechado`);
    }
    const snippet = navSrc.slice(containerStart + 1, containerEnd);

    // Referências em tuplas de sobreposição conhecida (KNOWN_OVERLAPS) não são
    // definições de obstáculo: só objetos { id: 'crane-*', x, z, r } contam.
    if (containerType !== 'obj' || !/\bid\s*:/.test(snippet)) continue;
    if (containerType === 'obj') {
      const xM = snippet.match(/\b(?:x|cx)\s*:\s*([+-]?(?:\d+\.?\d*|\.\d+))/);
      const zM = snippet.match(/\b(?:z|cz)\s*:\s*([+-]?(?:\d+\.?\d*|\.\d+))/);
      const rM = snippet.match(/\b(?:r|radius)\s*:\s*([+-]?(?:\d+\.?\d*|\.\d+))/);
      if (!xM || !zM || !rM) {
        fail(`obstáculo ${id} em nav-zones.js sem campos x/z/r válidos: {${snippet.trim()}}`);
      }
      found.push({ id, x: Number(xM[1]), z: Number(zM[1]), r: Number(rM[1]) });
    } else {
      const args = splitTopLevelArgs(snippet);
      const idIdx = args.findIndex((a) => unquoteExact(a) === id);
      const nums = args
        .slice(idIdx + 1)
        .map((a) => {
          const nm = a.match(/^([+-]?(?:\d+\.?\d*|\.\d+))$/);
          return nm ? Number(nm[1]) : null;
        })
        .filter((v) => v !== null);
      if (nums.length < 3) {
        fail(
          `obstáculo ${id} em nav-zones.js sem 3 valores numéricos (x, z, r): ${openChar}${snippet.trim()}${closeChar}`
        );
      }
      found.push({ id, x: nums[0], z: nums[1], r: nums[2] });
    }
  }
  return found;
}

if (!fs.existsSync(LOGISTICS_PATH)) fail(`arquivo ausente: ${LOGISTICS_PATH}`);
if (!fs.existsSync(NAV_ZONES_PATH)) fail(`arquivo ausente: ${NAV_ZONES_PATH}`);

const logisticsSrc = stripComments(fs.readFileSync(LOGISTICS_PATH, 'utf8'));
const navSrc = stripComments(fs.readFileSync(NAV_ZONES_PATH, 'utf8'));

// 1. Validate crane table positions and AHC count
const positions = parseCranePositions(logisticsSrc);
if (positions.length !== 4) {
  fail(`esperadas 4 posições de guindaste em deck-logistics.js, encontradas: ${positions.length}`);
}
const ahcCount = positions.filter((p) => p.ahc).length;
if (ahcCount !== 1) {
  fail(`esperado exatamente 1 guindaste AHC em deck-logistics.js, encontrados: ${ahcCount}`);
}
const seenCoords = new Set();
for (const p of positions) {
  const key = `${p.x},${p.z}`;
  if (seenCoords.has(key)) {
    fail(`coordenada duplicada na tabela de guindastes: (${p.x}, ${p.z})`);
  }
  seenCoords.add(key);
}

// 2. Validate nav-zones obstacles
const obstacles = parseNavObstacles(navSrc);
const obstacleMap = new Map();
for (const obs of obstacles) {
  if (obstacleMap.has(obs.id)) {
    fail(`obstáculo duplicado em nav-zones.js: ${obs.id}`);
  }
  obstacleMap.set(obs.id, obs);
}
for (const exp of EXPECTED_OBSTACLES) {
  const actual = obstacleMap.get(exp.id);
  if (!actual) {
    fail(`obstáculo ausente em nav-zones.js: ${exp.id}`);
  }
  if (
    Math.abs(actual.x - exp.x) > EPS ||
    Math.abs(actual.z - exp.z) > EPS ||
    Math.abs(actual.r - exp.r) > EPS
  ) {
    fail(
      `obstáculo divergente ${exp.id}: esperado (${exp.x}, ${exp.z}, r=${exp.r}), obtido (${actual.x}, ${actual.z}, r=${actual.r})`
    );
  }
}
if (obstacles.length !== EXPECTED_OBSTACLES.length) {
  const extras = obstacles
    .map((o) => o.id)
    .filter((id) => !EXPECTED_OBSTACLES.some((e) => e.id === id));
  fail(`obstáculo(s) inesperado(s) de guindaste em nav-zones.js: ${extras.join(', ')}`);
}
// Cross-check table coordinates match obstacles and AHC radius
for (const p of positions) {
  const match = obstacles.find(
    (o) => Math.abs(o.x - p.x) <= EPS && Math.abs(o.z - p.z) <= EPS
  );
  if (!match) {
    fail(`posição (${p.x}, ${p.z}) de deck-logistics.js sem obstáculo correspondente em nav-zones.js`);
  }
  const expectedR = p.ahc ? 2.4 : 2.0;
  if (Math.abs(match.r - expectedR) > EPS) {
    fail(
      `raio inconsistente para (${p.x}, ${p.z}) ahc=${p.ahc}: esperado r=${expectedR}, obtido r=${match.r}`
    );
  }
}

// 3. Scan all js/ files for legacy id 'cranes' and count meta('deck-cranes', ...)
const jsFiles = collectJsFiles(JS_DIR);
let deckCranesMetaCount = 0;
const legacyHits = [];

for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  const src = stripComments(fs.readFileSync(file, 'utf8'));

  for (const call of findCalls(src, 'meta')) {
    const firstId = call.args.length > 0 ? unquoteExact(call.args[0]) : null;
    if (firstId === 'cranes') {
      legacyHits.push(`${rel}: meta('cranes')`);
    }
    if (firstId === 'deck-cranes') {
      deckCranesMetaCount += 1;
      if (
        !/(?<!\d)3\s*[×xX]\s*100\s*t(?!\w)/.test(call.rawArgs) ||
        !/\bAHC\s*165\s*t(?!\w)/.test(call.rawArgs)
      ) {
        fail(
          `ficha meta('deck-cranes', ...) em ${rel} sem especificação esperada (3×100 t + AHC 165 t)`
        );
      }
    }
  }

  for (const call of findCalls(src, 'registerPart')) {
    const hasLegacyArg = call.args.some((a) => unquoteExact(a) === 'cranes');
    const hasLegacyObjId = call.args.some((a) => /\bid\s*:\s*(['"`])cranes\1/.test(a));
    if (hasLegacyArg || hasLegacyObjId) {
      legacyHits.push(`${rel}: registerPart(..., id='cranes')`);
    }
  }
}

if (legacyHits.length > 0) {
  fail(`id legado 'cranes' encontrado: ${legacyHits.join('; ')}`);
}
if (deckCranesMetaCount !== 1) {
  fail(`esperada exatamente 1 ficha meta('deck-cranes', ...), encontradas: ${deckCranesMetaCount}`);
}

// 4. Validate SWL plates are created and attached to the crane slew group.
// Merely finding the labels in the source is insufficient: a missing
// slew.add(plate) would leave the plates detached from the rendered cranes.
const plateLoopRe =
  /for\s*\(\s*const\s+sx\s+of\s*\[\s*-1\s*,\s*1\s*\]\s*\)\s*\{/g;
const plateLoops = [...logisticsSrc.matchAll(plateLoopRe)];

if (plateLoops.length !== 1) {
  fail(
    `esperado exatamente 1 loop de placas SWL (for const sx of [-1, 1]), encontrados: ${plateLoops.length}`
  );
}

const plateLoopOpen = logisticsSrc.indexOf(
  '{',
  plateLoops[0].index + plateLoops[0][0].length - 1
);
const plateLoopClose = readBalanced(logisticsSrc, plateLoopOpen, '{', '}');

if (plateLoopClose === -1) {
  fail('loop de placas SWL malformado em deck-logistics.js');
}

const plateLoopBody = logisticsSrc.slice(plateLoopOpen + 1, plateLoopClose);

const plateCalls = findCalls(plateLoopBody, 'swlPlate');
if (
  plateCalls.length !== 1 ||
  !/\bconst\s+plate\s*=\s*swlPlate\s*\(/.test(plateLoopBody)
) {
  fail(
    `esperada exatamente 1 declaração const plate = swlPlate(...) no loop de placas, encontradas: ${plateCalls.length}`
  );
}

for (const plate of EXPECTED_PLATES) {
  const plateRe = new RegExp(
    `(['"\`])${plate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`
  );
  if (!plateRe.test(plateCalls[0].rawArgs)) {
    fail(`placa SWL ausente na chamada swlPlate(): '${plate}'`);
  }
}

const attachCalls = findCalls(plateLoopBody, 'slew.add');
if (
  attachCalls.length !== 1 ||
  attachCalls[0].args.length !== 1 ||
  attachCalls[0].args[0].trim() !== 'plate'
) {
  fail(
    `esperada exatamente 1 chamada slew.add(plate) no loop SWL, encontradas: ${attachCalls.length}`
  );
}

const foundPlates = EXPECTED_PLATES.length;

console.log(
  `ok test-cranes: positions=${positions.length} ahc=${ahcCount} obstacles=${obstacles.length} legacy=${legacyHits.length} meta=${deckCranesMetaCount} plates=${foundPlates}`
);
