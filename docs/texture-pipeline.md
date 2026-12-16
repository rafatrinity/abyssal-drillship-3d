# Pipeline de texturas — KTX2 UASTC (issue #14)

## Estado atual

- Texturas reais CC0 (Poly Haven, `rusty_metal_04`, crédito visível no site)
  no casco submerso: `assets/textures/rusty_metal_04_{diff,nor_gl,rough}_1k.jpg`
  (~2,5 MB no total), carregadas em `js/builders.js` com repeat 14×3,
  anisotropy 8, diffuse em sRGB e normal/rough lineares.
- **ORM honesto:** não existe mapa de AO nem de metalness. O `rough` sozinho
  não é ORM completo; empacotar ORM de verdade exige gerar/obter AO e
  metalness — fora desta fatia, não fingir que existe.

## KTX2 opt-in

`initRustTextures(renderer)` em `js/builders.js`, chamado por `js/main.js`:

- Sem flag: no-op, o site segue exatamente nos JPG atuais.
- Com `?textures=ktx2`: importa dinamicamente o `KTX2Loader`
  (`three/addons/loaders/KTX2Loader.js`, resolvido pelo importmap), transcoder
  Basis do jsDelivr na mesma versão do three (0.170.0),
  `detectSupport(renderer)` e tenta carregar cada
  `rusty_metal_04_*_1k.ktx2`.
- **Fallback por mapa:** se um `.ktx2` não existir, o transcoder falhar ou o
  navegador não suportar, aquele mapa continua no JPG. Nada quebra a tela.
- Configuração idêntica à dos JPG: wrap repeat, repeat 14×3, anisotropy 8,
  diffuse sRGB, normal/rough lineares.

## Conversão (pendente de ferramentas)

Os assets `.ktx2` **ainda não foram gerados** — o ambiente atual não tem
`toktx` (KTX-Software) nem ImageMagick.

```sh
node scripts/convert-textures.mjs
```

- Requer `magick`/`convert` (JPG→PNG) e `toktx` (PNG→KTX2 UASTC com
  mipmaps), instalados manualmente; o script não baixa executáveis e para
  com erro explícito se algo faltar, sem gerar arquivo.
- OETF gravado no DFD por mapa: `diff` com `--assign_oetf srgb`;
  `nor_gl` e `rough` com `--assign_oetf linear --assign_primaries none`,
  para o `KTX2Loader` não decodificar mapa linear como sRGB. No loader, o
  `colorSpace` também é explícito por mapa (sRGB × `NoColorSpace`).
- Confira as flags com `toktx --help` da versão instalada antes da primeira
  conversão real (sintaxe pode variar entre versões do KTX-Software).
- Depois de gerar: testar `?textures=ktx2` no navegador (desktop + mobile),
  comparar qualidade/peso com o JPG e só então decidir tornar padrão.
