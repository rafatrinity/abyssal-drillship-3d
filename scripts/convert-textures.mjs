#!/usr/bin/env node
// Converte as texturas JPG do casco submerso para KTX2 UASTC (issue #14).
//
// Requer ferramentas externas (NÃO são baixadas por este script):
//   - ImageMagick (`magick` ou `convert`) — JPG -> PNG intermediário
//   - KTX-Software (`toktx`) — PNG -> KTX2 UASTC com mipmaps
// Se alguma faltar, o script para com erro explícito e não gera arquivo.
//
// Uso: node scripts/convert-textures.mjs
// Saída: assets/textures/rusty_metal_04_{diff,nor_gl,rough}_1k.ktx2
// O site só usa os .ktx2 com ?textures=ktx2 (fallback JPG por mapa);
// ver docs/texture-pipeline.md. Confira as flags com `toktx --help` da
// versão instalada antes da primeira conversão real.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const texDir = join(root, 'assets', 'textures');
// OETF por mapa no DFD do KTX2: diffuse é sRGB; normal/rough são lineares
// (sem primárias) para o loader não aplicar decodificação indevida.
const maps = [
  ['diff', ['--assign_oetf', 'srgb']],
  ['nor_gl', ['--assign_oetf', 'linear', '--assign_primaries', 'none']],
  ['rough', ['--assign_oetf', 'linear', '--assign_primaries', 'none']],
];

const which = (cmd) => spawnSync('which', [cmd], { encoding: 'utf8' }).status === 0;
const magick = which('magick') ? 'magick' : (which('convert') ? 'convert' : null);
const missing = [];
if (!magick) missing.push('ImageMagick (magick/convert)');
if (!which('toktx')) missing.push('KTX-Software (toktx)');
if (missing.length) {
  console.error(`ERRO: ferramenta(s) ausente(s): ${missing.join(', ')}.`);
  console.error('Instale manualmente (o script não baixa executáveis) e rode de novo.');
  console.error('Nenhum arquivo foi gerado; o site segue nos JPG atuais.');
  process.exit(1);
}

for (const [name] of maps) {
  const jpg = join(texDir, `rusty_metal_04_${name}_1k.jpg`);
  if (!existsSync(jpg)) {
    console.error(`ERRO: entrada não encontrada: ${jpg}`);
    process.exit(1);
  }
}

const tmp = mkdtempSync(join(tmpdir(), 'ns-abissal-ktx2-'));
try {
  for (const [name, oetf] of maps) {
    const jpg = join(texDir, `rusty_metal_04_${name}_1k.jpg`);
    const png = join(tmp, `rusty_metal_04_${name}_1k.png`);
    const ktx2 = join(texDir, `rusty_metal_04_${name}_1k.ktx2`);
    let r = spawnSync(magick, [jpg, png], { stdio: 'inherit' });
    if (r.status !== 0) { console.error(`ERRO: ${magick} falhou em ${name}`); process.exit(1); }
    r = spawnSync('toktx', ['--t2', '--encode', 'uastc', '--genmipmap', ...oetf, ktx2, png],
      { stdio: 'inherit' });
    if (r.status !== 0) { console.error(`ERRO: toktx falhou em ${name}`); process.exit(1); }
    console.log(`OK: ${ktx2}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log('Conversão concluída. Teste com ?textures=ktx2 e compare com o JPG.');
