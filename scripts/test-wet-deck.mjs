// Issue #118 (fatia da #81) — gate anti-regressão do convés molhado:
// poças junto aos imbornais, material dielétrico (metalness 0), filete de
// escoamento, grelha dos imbornais e contagens de chuva/spray.
// Fontes lidas como texto, sem dependências externas, comentários removidos
// antes dos checks (lexer leve preservando strings).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failures = 0;
const fail = (msg) => { failures++; console.error('FAIL', msg); };

// Remove comentários // e /* */ sem corromper strings (inclui template
// literals com interpolação simples), preservando quebras de linha.
function stripComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === '/' && next === '/') {
      while (i < n && src[i] !== '\n') { out += ' '; i++; }
      continue;
    }
    if (ch === '/' && next === '*') {
      out += '  '; i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      if (i < n) { out += '  '; i += 2; }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      out += ch; i++;
      while (i < n) {
        const c = src[i];
        out += c; i++;
        if (c === '\\' && i < n) { out += src[i]; i++; continue; }
        if (c === quote) break;
        if (quote !== '`' && c === '\n') break;
      }
      continue;
    }
    out += ch; i++;
  }
  return out;
}

function readCode(rel) {
  return stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function walkJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walkJs(full);
    return e.name.endsWith('.js') ? [full] : [];
  });
}

// Extrai bloco { ... } a partir do índice da chave de abertura, ignorando
// chaves dentro de strings.
function extractBraceBlock(code, openIdx) {
  if (openIdx < 0 || code[openIdx] !== '{') return null;
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < code.length; i++) {
    const c = code[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return code.slice(openIdx, i + 1);
    }
  }
  return null;
}

const weather = readCode('js/systems/weather.js');

// 1) puddleMat: água dielétrica — metalness 0, roughness 0.05,
//    envMapIntensity 1.7, polygonOffset -3/-3 (sem oval preto/z-fighting)
const matDecl = weather.match(/\bconst\s+puddleMat\s*=\s*new\s+THREE\.MeshStandardMaterial\s*\(/);
const matBlock = matDecl
  ? extractBraceBlock(weather, weather.indexOf('{', matDecl.index + matDecl[0].length))
  : null;
if (!matBlock) {
  fail('puddleMat (MeshStandardMaterial) não encontrado em js/systems/weather.js');
} else {
  const num = (name) => {
    const m = matBlock.match(new RegExp(`\\b${name}\\s*:\\s*(-?[0-9]*\\.?[0-9]+)`));
    return m ? Number(m[1]) : null;
  };
  const expected = {
    metalness: 0,
    roughness: 0.05,
    envMapIntensity: 1.7,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  };
  for (const [name, want] of Object.entries(expected)) {
    const got = num(name);
    if (got !== want) fail(`puddleMat.${name} divergente: ${got} (esperado ${want})`);
  }
  if (!/\bpolygonOffset\s*:\s*true\b/.test(matBlock)) {
    fail('puddleMat sem polygonOffset: true');
  }
  if (!/\btransparent\s*:\s*true\b/.test(matBlock) || !/\bdepthWrite\s*:\s*false\b/.test(matBlock)) {
    fail('puddleMat sem transparent: true / depthWrite: false');
  }
}

// 2) Poças: centros z=±18.7 nos sx [-84,-60,-36,36,60] (alinhados aos
//    imbornais, encostados na borda — nunca aleatórias no centro)
const spotsM = weather.match(
  /for\s*\(\s*const\s+side\s+of\s*\[\s*-1\s*,\s*1\s*\]\s*\)\s*for\s*\(\s*const\s+sx\s+of\s*\[([0-9.,\s-]+)\]\s*\)\s*puddleSpots\.push\(\[\s*sx\s*\+\s*\(rand\(\)\s*-\s*0\.5\)\s*\*\s*3\s*,\s*side\s*\*\s*([0-9.]+)\s*,/);
if (!spotsM) {
  fail('puddleSpots.push com side * 18.7 não encontrado em js/systems/weather.js');
} else {
  const sxList = spotsM[1].split(',').map((s) => Number(s.trim()));
  const expectedSx = [-84, -60, -36, 36, 60];
  if (JSON.stringify(sxList) !== JSON.stringify(expectedSx)) {
    fail(`sx das poças divergente: [${sxList.join(', ')}] (esperado [${expectedSx.join(', ')}])`);
  }
  if (Number(spotsM[2]) !== 18.7) {
    fail(`centro z das poças divergente: side * ${spotsM[2]} (esperado side * 18.7, junto ao imbornal)`);
  }
}

// Poças e filetes construídos com puddleMat e anexados ao grupo
if (!/new\s+THREE\.Mesh\(\s*new\s+THREE\.CircleGeometry\(\s*1\s*,\s*28\s*\)\s*,\s*puddleMat\s*\)/.test(weather)) {
  fail('mesh da poça (CircleGeometry(1, 28), puddleMat) não encontrado');
}
if (!/\bpuddles\.add\(\s*m\s*\)/.test(weather)) {
  fail('poça não anexada ao grupo (puddles.add(m))');
}
// A coordenada validada em puddleSpots precisa chegar ao mesh renderizado.
// Sem este vínculo, mudar apenas m.position para side * 14 passa pelo gate.
if (!/\bm\.position\.set\(\s*x\s*,\s*DECK_Y\s*\+\s*0\.14\s*,\s*z\s*\)/.test(weather)) {
  fail('posição efetiva da poça deve usar z derivado de puddleSpots (m.position.set(x, DECK_Y + 0.14, z))');
}
if (!/new\s+THREE\.Mesh\(\s*new\s+THREE\.PlaneGeometry\(\s*0\.55\s*,\s*1\.9\s*\)\s*,\s*puddleMat\s*\)/.test(weather)) {
  fail('filete de escoamento (PlaneGeometry(0.55, 1.9), puddleMat) não encontrado');
}
if (!/\bpuddles\.add\(\s*streak\s*\)/.test(weather)) {
  fail('filete não anexado ao grupo (puddles.add(streak))');
}

// 3) Filete em z=±19.75 (escoamento poça -> imbornal)
const streakM = weather.match(/\bstreak\.position\.set\(\s*sx\s*,\s*DECK_Y\s*\+\s*0\.145\s*,\s*side\s*\*\s*([0-9.]+)\s*\)/);
if (!streakM) {
  fail('streak.position.set(sx, DECK_Y + 0.145, side * 19.75) não encontrado');
} else if (Number(streakM[1]) !== 19.75) {
  fail(`z do filete divergente: side * ${streakM[1]} (esperado side * 19.75)`);
}

// 4) Imbornais: loop x=-84..84 passo 24 nos dois bordos, caixa/boca em
//    z=±20.35, grelha de 5 barras (b=-2..2) anexada ao grupo
if (!/for\s*\(\s*const\s+side\s+of\s*\[\s*-1\s*,\s*1\s*\]\s*\)\s*\{\s*for\s*\(\s*let\s+x\s*=\s*-84\s*;\s*x\s*<=\s*84\s*;\s*x\s*\+=\s*24\s*\)/.test(weather)) {
  fail('loop de imbornais (side ±1, x=-84..84 passo 24) não encontrado');
}
for (const [label, re] of [
  ['caixa do imbornal', /\bdrains\.add\(\s*box\(\s*1\.7\s*,\s*0\.28\s*,\s*0\.55\s*,\s*M\.steelDark\s*,\s*x\s*,\s*DECK_Y\s*\+\s*0\.14\s*,\s*side\s*\*\s*([0-9.]+)\s*\)\s*\)/],
  ['boca escura do imbornal', /\bdrains\.add\(\s*box\(\s*1\.5\s*,\s*0\.05\s*,\s*0\.42\s*,\s*M\.rubber\s*,\s*x\s*,\s*DECK_Y\s*\+\s*0\.29\s*,\s*side\s*\*\s*([0-9.]+)\s*\)\s*\)/],
]) {
  const m = weather.match(re);
  if (!m) fail(`${label} em side * 20.35 não encontrada`);
  else if (Number(m[1]) !== 20.35) fail(`${label} divergente: side * ${m[1]} (esperado side * 20.35)`);
}
if (!/for\s*\(\s*let\s+b\s*=\s*-2\s*;\s*b\s*<=\s*2\s*;\s*b\+\+\s*\)\s*grateBarMats\.push\(\[\s*x\s*\+\s*b\s*\*\s*0\.3\s*,\s*side\s*\*\s*20\.35\s*\]\)/.test(weather)) {
  fail('grelha de 5 barras (b=-2..2, side * 20.35) não encontrada');
}
if (!/\bdrains\.add\(\s*grate\s*\)/.test(weather)) {
  fail('grelha não anexada ao grupo (drains.add(grate))');
}

// 5) Chuva/spray: contagens publicadas (1 draw call cada)
for (const [name, want] of [['DROPS', 5200], ['SPRAY', 1500]]) {
  const m = weather.match(new RegExp(`\\bconst\\s+${name}\\s*=\\s*([0-9]+)\\s*;`));
  if (!m) fail(`const ${name} = ${want} não encontrado em js/systems/weather.js`);
  else if (Number(m[1]) !== want) fail(`${name} divergente: ${m[1]} (esperado ${want})`);
}

// 6) Fichas únicas wet-deck e deck-drains em js/ (id: '...' uma só vez)
const allJs = walkJs(path.join(ROOT, 'js'))
  .map((f) => stripComments(fs.readFileSync(f, 'utf8')))
  .join('\n');
for (const id of ['wet-deck', 'deck-drains']) {
  const hits = allJs.match(new RegExp(`\\bid\\s*:\\s*['"]${id}['"]`, 'g')) || [];
  if (hits.length !== 1) {
    fail(`ficha id: '${id}' deveria ser única em js/ (encontradas ${hits.length})`);
  }
}

if (failures) {
  console.error(`${failures} falha(s)`);
  process.exit(1);
}
console.log('ok test-wet-deck: puddleMat metalness=0/roughness=0.05/env=1.7/offset=-3 poças z=±18.7 sx=[-84,-60,-36,36,60] filete z=±19.75 imbornais x=-84..84/24 z=±20.35 grelha=5 DROPS=5200 SPRAY=1500 fichas únicas');
