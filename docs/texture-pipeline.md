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

## Conversão (assets gerados em 2026-12-17)

Os assets `.ktx2` **existem** em `assets/textures/`, gerados com o
KTX-Software oficial **v4.4.2** (`toktx`, tarball Linux x86_64 do release
no GitHub, SHA1 conferido) a partir dos JPG atuais, via PNG intermediário
RGB (Pillow; o `rough`, originalmente 1 canal, foi expandido para RGB
porque o three lê `roughnessMap` pelo canal G):

```sh
toktx --t2 --encode uastc --genmipmap --assign_oetf srgb \
  assets/textures/rusty_metal_04_diff_1k.ktx2 rusty_metal_04_diff_1k.png
toktx --t2 --encode uastc --genmipmap --assign_oetf linear --assign_primaries none \
  assets/textures/rusty_metal_04_nor_gl_1k.ktx2 rusty_metal_04_nor_gl_1k.png
toktx --t2 --encode uastc --genmipmap --assign_oetf linear --assign_primaries none \
  assets/textures/rusty_metal_04_rough_1k.ktx2 rusty_metal_04_rough_1k.png
```

`node scripts/convert-textures.mjs` faz o mesmo fluxo quando ImageMagick e
`toktx` estão instalados (o script não baixa executáveis).

| Mapa | JPG | KTX2 UASTC | DFD |
|---|---:|---:|---|
| `diff` | 938.338 B | 1.398.624 B | sRGB, primárias BT.709 |
| `nor_gl` | 896.980 B | 1.398.624 B | linear, sem primárias |
| `rough` | 686.008 B | 1.398.624 B | linear, sem primárias |
| **Total** | **2.521.326 B** | **4.195.872 B** | |

- 1024×1024, 11 níveis de mipmap, `ktx2check` OK nos três, magic KTX2
  conferido. Sem supercompressão zstd (`KTX_SS_NONE`) por compatibilidade
  do transcoder Basis do three 0.170.0 — por isso cada arquivo é maior que
  o JPG: o ganho do UASTC é memória de GPU/upload e amostragem, não
  download. Continua **opt-in** (`?textures=ktx2`); tornar padrão exige
  teste visual desktop+mobile comparando qualidade e tempo de carga.
- No loader, o `colorSpace` também é explícito por mapa (sRGB ×
  `NoColorSpace`), além do OETF gravado no DFD.
- O import dinâmico do `KTX2Loader` usa o specifier puro do importmap
  (`three/addons/loaders/KTX2Loader.js`, sem `?v=`): query em specifier
  mapeado pode não resolver no navegador.
