// Issue #116 (fatia da #80) — gate anti-regressão das dimensões offshore
// DNV 2.7-1 / EN 12079 (contêineres, cestas, placa MGW, proibição de
// twistlock como ferragem instalada) e do guarda-corpo IMO/LR.
// Fontes lidas como texto, sem dependências externas, comentários removidos
// antes dos checks.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL', msg); };

/**
 * Lexer leve que remove comentários (// e /* *\/) sem corromper strings
 * contendo '//' ou '/*', preservando offsets e linhas 1:1 entre `code` e
 * `noStrings`:
 * - code: comentários substituídos por espaços (strings intactas)
 * - noStrings: igual a `code`, porém conteúdo de strings vira espaços
 * - strings: literais de string com valor, linha (1-indexed) e prefixo
 */
function lex(src) {
  let code = '';
  let noStrings = '';
  const strings = [];
  let i = 0;
  let line = 1;
  const n = src.length;

  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];

    // Comentário de linha
    if (ch === '/' && next === '/') {
      const start = i;
      i += 2;
      while (i < n && src[i] !== '\n') i++;
      const blank = ' '.repeat(i - start);
      code += blank;
      noStrings += blank;
      continue;
    }

    // Comentário de bloco
    if (ch === '/' && next === '*') {
      let blank = '  ';
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') { line++; blank += '\n'; }
        else blank += ' ';
        i++;
      }
      if (i < n) { blank += '  '; i += 2; }
      code += blank;
      noStrings += blank;
      continue;
    }

    // Literal de string ('...', "...", `...`)
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      const start = i;
      const startLine = line;
      let val = '';
      let masked = quote;
      i++;
      while (i < n) {
        const c = src[i];
        if (c === '\\') {
          if (i + 1 < n) {
            if (src[i + 1] === '\n') { line++; masked += ' \n'; }
            else masked += '  ';
            val += c + src[i + 1];
            i += 2;
            continue;
          }
          val += c;
          masked += ' ';
          i++;
          continue;
        }
        if (c === '\n') { line++; masked += '\n'; }
        else if (c === quote) { masked += quote; i++; break; }
        else masked += ' ';
        val += c;
        i++;
      }
      const raw = src.slice(start, i);
      const before = code.slice(Math.max(0, code.length - 40));
      code += raw;
      noStrings += masked;
      strings.push({ value: val, line: startLine, quote, before });
      continue;
    }

    if (ch === '\n') line++;
    code += ch;
    noStrings += ch;
    i++;
  }

  return { code, noStrings, strings };
}

function readLex(rel) {
  return lex(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function walkJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walkJs(full);
    return e.name.endsWith('.js') ? [full] : [];
  });
}

// Extrai o corpo de um bloco { ... } guiado por `noStrings` (offsets 1:1 com
// `code`), evitando erro quando strings contêm '{' ou '}'.
function extractBraceBlock(parsed, openIdx) {
  const { code, noStrings } = parsed;
  if (openIdx < 0 || noStrings[openIdx] !== '{') return null;
  let depth = 0;
  for (let i = openIdx; i < noStrings.length; i++) {
    if (noStrings[i] === '{') depth++;
    else if (noStrings[i] === '}') {
      depth--;
      if (depth === 0) return code.slice(openIdx, i + 1);
    }
  }
  return null;
}

const ship = readLex('js/ship.js');
const builders = readLex('js/builders.js');

// 1) CONT = { L: 6.06, W: 2.44, H: 2.59 } exato em js/ship.js
const contM = ship.noStrings.match(/\bconst\s+CONT\s*=\s*\{\s*L\s*:\s*([0-9.]+)\s*,\s*W\s*:\s*([0-9.]+)\s*,\s*H\s*:\s*([0-9.]+)\s*\}/);
if (!contM) {
  fail('CONT = { L: 6.06, W: 2.44, H: 2.59 } não encontrado em js/ship.js');
} else {
  const [L, W, H] = contM.slice(1).map(Number);
  if (L !== 6.06 || W !== 2.44 || H !== 2.59) {
    fail(`CONT divergente em js/ship.js: { L: ${L}, W: ${W}, H: ${H} } (esperado { L: 6.06, W: 2.44, H: 2.59 })`);
  }
}

// 2) Ficha (pipe-deck) com dimensões de contêineres e cestas
const pipeDeckIdx = ship.code.search(/id\s*:\s*['"]pipe-deck['"]/);
const pipeDeckStart = pipeDeckIdx >= 0 ? ship.noStrings.lastIndexOf('{', pipeDeckIdx) : -1;
const pipeDeckBlock = pipeDeckStart >= 0 ? extractBraceBlock(ship, pipeDeckStart) : null;
if (!pipeDeckBlock) {
  fail("ficha id: 'pipe-deck' não encontrada em js/ship.js");
} else {
  const contText = 'Contêineres 6,06 × 2,44 × 2,59 m (MGW 12.000 kg)';
  const basketText = 'cestas 6,0 × 2,4 × 1,2 m';
  if (!pipeDeckBlock.includes(contText)) {
    fail(`ficha 'pipe-deck' sem texto exato '${contText}'`);
  }
  if (!pipeDeckBlock.includes(basketText)) {
    fail(`ficha 'pipe-deck' sem texto exato '${basketText}'`);
  }
}

// 3) cargoBasket com const L = 6.0, W = 2.4, H = 1.2
const basketDeclM = ship.noStrings.match(/\bconst\s+cargoBasket\s*=\s*\([^)]*\)\s*=>\s*\{/);
const basketBlock = basketDeclM
  ? extractBraceBlock(ship, basketDeclM.index + basketDeclM[0].length - 1)
  : null;
if (!basketBlock) {
  fail('função cargoBasket não encontrada em js/ship.js');
} else {
  const dimM = basketBlock.match(/\bconst\s+L\s*=\s*([0-9.]+)\s*,\s*W\s*=\s*([0-9.]+)\s*,\s*H\s*=\s*([0-9.]+)\s*;/);
  if (!dimM) {
    fail('declaração const L = 6.0, W = 2.4, H = 1.2 não encontrada em cargoBasket');
  } else {
    const [L, W, H] = dimM.slice(1).map(Number);
    if (L !== 6.0 || W !== 2.4 || H !== 1.2) {
      fail(`cargoBasket dimensões divergentes: L=${L}, W=${W}, H=${H} (esperado 6.0, 2.4, 1.2)`);
    }
  }
}

// 4) Placa DNV 2.7-1 · EN 12079 e MGW ${mgw} kg em plateMat
const plateDeclM = ship.noStrings.match(/\bconst\s+plateMat\s*=\s*\([^)]*\)\s*=>\s*\{/);
const plateBlock = plateDeclM
  ? extractBraceBlock(ship, plateDeclM.index + plateDeclM[0].length - 1)
  : null;
if (!plateBlock) {
  fail('função plateMat não encontrada em js/ship.js');
} else {
  if (!/fillText\(\s*['"]DNV 2\.7-1 · EN 12079['"]\s*,/.test(plateBlock)) {
    fail("plateMat sem fillText('DNV 2.7-1 · EN 12079', ...) em js/ship.js");
  }
  if (!/fillText\(\s*`MGW \$\{mgw\} kg\b/.test(plateBlock)) {
    fail('plateMat sem fillText(`MGW ${mgw} kg...`, ...) em js/ship.js');
  }
}

// Confere que offshoreContainer passa MGW '12 000' para plateMat (coerente com a ficha)
const offContDeclM = ship.noStrings.match(/\bconst\s+offshoreContainer\s*=\s*\([^)]*\)\s*=>\s*\{/);
const offContBlock = offContDeclM
  ? extractBraceBlock(ship, offContDeclM.index + offContDeclM[0].length - 1)
  : null;
if (!offContBlock) {
  fail('função offshoreContainer não encontrada em js/ship.js');
} else if (!/\bplateMat\s*\([^,]+,\s*['"]12 000['"]\s*\)/.test(offContBlock)) {
  fail("offshoreContainer não passa MGW '12 000' para plateMat em js/ship.js");
}

// 5) Twistlock: nunca como geometria/chamada/identificador em js/**/*.js;
//    só permitido em comentário (já removido) ou texto explicativo de proibição.
const TWIST_RE = /twist[\s_-]*lock/i;
const NEGATION_RE = /\b(n[aã]o\s+(?:[eé]\s+)?usad[oa]|sem\s+twist[\s_-]*lock|proibid[oa]|no\s+twist[\s_-]*lock|never\s+use[sd]?)\b/i;
const NON_PROSE_BEFORE_RE = /(?:\b(?:id|name)\s*:|\b(?:fillText|meta|registerPart|registerCatalogEntry)\s*\()\s*$/;
let explanatoryTwistCount = 0;

for (const file of walkJs(path.join(ROOT, 'js'))) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const parsed = lex(fs.readFileSync(file, 'utf8'));

  // Fora de strings e comentários: qualquer ocorrência é código/geometria/chamada
  const codeHit = parsed.noStrings.match(TWIST_RE);
  if (codeHit) {
    const line = parsed.noStrings.slice(0, codeHit.index).split('\n').length;
    fail(`twistlock em código/geometria proibido em ${rel}:${line} ('${codeHit[0]}')`);
  }

  // Dentro de strings: proibido em id/name/fillText/meta/registerPart;
  // em prosa, exige negação explícita.
  for (const s of parsed.strings) {
    if (!TWIST_RE.test(s.value)) continue;
    if (NON_PROSE_BEFORE_RE.test(s.before)) {
      const preview = s.value.slice(0, 60).replace(/\s+/g, ' ');
      fail(`twistlock em identificador/rótulo de peça proibido em ${rel}:${s.line} ('${preview}')`);
    } else if (NEGATION_RE.test(s.value)) {
      explanatoryTwistCount++;
    } else {
      const preview = s.value.slice(0, 60).replace(/\s+/g, ' ');
      fail(`twistlock em string não explicativa/sem negação em ${rel}:${s.line} ('${preview}')`);
    }
  }
}

// 6) Altura física dos montantes: o cilindro instanciado precisa alcançar o trilho superior.
const postGeoM = builders.noStrings.match(/\\bconst\\s+_postGeo\\s*=\\s*new\\s+THREE\\.CylinderGeometry\\(\\s*([0-9.]+)\\s*,\\s*([0-9.]+)\\s*,\\s*([0-9.]+)\\s*,\\s*([0-9]+)\\s*\\)/);
if (!postGeoM) {
  fail('geometria _postGeo (CylinderGeometry) não encontrada em js/builders.js');
} else if (Number(postGeoM[1]) !== 0.035 || Number(postGeoM[2]) !== 0.035 || Number(postGeoM[3]) !== 1.1) {
  fail(`dimensões de _postGeo divergentes: radiusTop=${postGeoM[1]}, radiusBottom=${postGeoM[2]}, height=${postGeoM[3]} (esperado 0.035, 0.035, 1.1)`);
}

// 6) Guarda-corpo em js/builders.js: trilhos [1.1, .72, .36], toe plate .15,
//    montantes Math.ceil(len / 1.5)
const railDeclM = builders.noStrings.match(/\bexport\s+function\s+railing\s*\([^)]*\)\s*\{/);
const railBlock = railDeclM
  ? extractBraceBlock(builders, railDeclM.index + railDeclM[0].length - 1)
  : null;
if (!railBlock) {
  fail('export function railing(...) não encontrada em js/builders.js');
} else {
  // Trilhos [1.1, .72, .36]
  const railsM = railBlock.match(/\bfor\s*\(\s*const\s+h\s+of\s*\[([0-9.,\s]+)\]\s*\)/);
  if (!railsM) {
    fail('loop de altura dos trilhos (for (const h of [...])) não encontrado em railing()');
  } else {
    const heights = railsM[1].split(',').map((s) => Number(s.trim()));
    const expected = [1.1, 0.72, 0.36];
    if (JSON.stringify(heights) !== JSON.stringify(expected)) {
      fail(`alturas de trilhos divergentes em railing(): [${heights.join(', ')}] (esperado [1.1, 0.72, 0.36])`);
    }
  }

  // Toe plate .15
  const toeM = railBlock.match(/\bconst\s+toe\s*=\s*box\(\s*len\s*,\s*([0-9.]+)\s*,\s*[0-9.]+\s*,/);
  if (!toeM) {
    fail('toe plate (const toe = box(len, .15, ...)) não encontrada em railing()');
  } else if (Number(toeM[1]) !== 0.15) {
    fail(`altura do toe plate divergente em railing(): ${toeM[1]} (esperado 0.15)`);
  }

  // Montantes Math.ceil(len / 1.5)
  const postM = railBlock.match(/\bMath\.ceil\(\s*len\s*\/\s*([0-9.]+)\s*\)/);
  if (!postM) {
    fail('espaçamento de montantes (Math.ceil(len / 1.5)) não encontrado em railing()');
  } else if (Number(postM[1]) !== 1.5) {
    fail(`espaçamento de montantes divergente em railing(): len / ${postM[1]} (esperado len / 1.5)`);
  }
}

if (failures) {
  console.error(`${failures} falha(s)`);
  process.exit(1);
}
console.log(`ok test-cargo-railing: CONT=6.06x2.44x2.59 cesta=6.0x2.4x1.2 placa=DNV/EN/MGW twistlock_explicativo=${explanatoryTwistCount} railing=[1.1,.72,.36]/toe=.15/step=1.5`);
