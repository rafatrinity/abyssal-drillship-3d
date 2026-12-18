// Texturas procedurais de telas/mostradores/etiquetas (issue #72).
//
// Conteúdo gerado em canvas: sem asset externo, sem licença e sem custo na
// visão geral (o módulo só é importado por uma zona de detalhe). O THREE é
// injetado por quem chama para usar exatamente a instância da cena e para
// permitir harness em Node com canvas/THREE falsos.
//
// Classificação do conteúdo: arranjos de tela REFERÊNCIA TÍPICA de ponte
// DP/offshore; valores e desenho são HIPÓTESE visual, exceto DP3 e os seis
// azimutais, que são características documentadas do NS Abissal no projeto.

const SCREEN_KINDS = new Set(['dp', 'ecdis', 'radar', 'conning', 'cctv', 'alarm']);

function clampSize(size, fallback) {
  const value = Number.isFinite(size) ? Math.round(size) : fallback;
  return Math.max(128, Math.min(1024, value));
}

function createCanvas(width, height, createCanvasFn) {
  if (createCanvasFn) return createCanvasFn(width, height);
  if (typeof document === 'undefined') {
    throw new Error('screen-textures: document indisponível; injete createCanvas');
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeTextureHandle({ THREE, canvas, draw, anisotropy = 1 }) {
  if (!THREE?.CanvasTexture) {
    throw new TypeError('screen-textures: injete THREE com CanvasTexture');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('screen-textures: contexto 2D indisponível');
  const texture = new THREE.CanvasTexture(canvas);
  if (THREE.SRGBColorSpace !== undefined) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, Math.min(8, Number.isFinite(anisotropy) ? anisotropy : 1));
  texture.generateMipmaps = true;
  if (THREE.LinearMipmapLinearFilter !== undefined) {
    texture.minFilter = THREE.LinearMipmapLinearFilter;
  }
  if (THREE.LinearFilter !== undefined) texture.magFilter = THREE.LinearFilter;
  let disposed = false;

  function redraw(state = {}) {
    if (disposed) return false;
    draw(ctx, canvas.width, canvas.height, state);
    texture.needsUpdate = true;
    return true;
  }
  redraw();
  return {
    texture,
    canvas,
    redraw,
    dispose() {
      if (disposed) return;
      disposed = true;
      texture.dispose?.();
    },
    get disposed() { return disposed; },
  };
}

function panel(ctx, w, h, title, accent = '#35d3f4') {
  ctx.fillStyle = '#06131d';
  ctx.fillRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(53,211,244,.16)');
  grad.addColorStop(.45, 'rgba(8,35,52,.05)');
  grad.addColorStop(1, 'rgba(0,0,0,.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(126,211,238,.28)';
  ctx.lineWidth = Math.max(1, w / 256);
  const step = w / 8;
  for (let x = step; x < w; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = step; y < h; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(3,18,28,.88)';
  ctx.fillRect(0, 0, w, h * .11);
  ctx.fillStyle = accent;
  ctx.font = `700 ${Math.round(h * .052)}px Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w * .045, h * .056);
  ctx.fillStyle = '#b8e7f5';
  ctx.font = `600 ${Math.round(h * .034)}px Arial, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('NS ABISSAL', w * .955, h * .056);
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, w / 170);
  ctx.strokeRect(1, 1, w - 2, h - 2);
}

function text(ctx, value, x, y, size, color = '#d7f3fb', align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${Math.round(size)}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function bars(ctx, x, y, w, h, values, color = '#35d3f4') {
  const gap = w * .025;
  const bw = (w - gap * (values.length - 1)) / values.length;
  values.forEach((value, i) => {
    const bx = x + i * (bw + gap);
    ctx.fillStyle = 'rgba(126,211,238,.16)';
    ctx.fillRect(bx, y, bw, h);
    ctx.fillStyle = color;
    const bh = h * Math.max(0, Math.min(1, value));
    ctx.fillRect(bx, y + h - bh, bw, bh);
    text(ctx, String(i + 1), bx + bw / 2, y + h + h * .16, h * .18, '#9fd8ea', 'center');
  });
}

function drawDp(ctx, w, h, state) {
  panel(ctx, w, h, 'DP · POSIÇÃO', '#ff4fd8');
  const cx = w * .42, cy = h * .52;
  ctx.strokeStyle = 'rgba(255,79,216,.75)';
  ctx.lineWidth = Math.max(2, w / 180);
  for (const [rx, ry] of [[.30, .22], [.22, .16], [.14, .10]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, w * rx, h * ry, -.25, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-.18);
  ctx.fillStyle = '#d9f6ff';
  ctx.beginPath();
  ctx.moveTo(w * .13, 0); ctx.lineTo(w * .05, -h * .045); ctx.lineTo(-w * .13, -h * .045);
  ctx.lineTo(-w * .16, 0); ctx.lineTo(-w * .13, h * .045); ctx.lineTo(w * .05, h * .045);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#7CFC00';
  ctx.beginPath(); ctx.arc(cx + w * .035, cy - h * .025, w * .014, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'DP3', w * .78, h * .25, h * .11, '#ff8ce8', 'center', 800);
  text(ctx, '6 AZIMUTAIS', w * .78, h * .36, h * .04, '#d7f3fb', 'center');
  text(ctx, 'FOOTPRINT', w * .78, h * .47, h * .034, '#9fd8ea', 'center');
  bars(ctx, w * .65, h * .56, w * .27, h * .20,
    state.thrusters || [.42, .55, .38, .61, .47, .52], '#ff4fd8');
  text(ctx, 'POSIÇÃO CONTROLADA', w * .5, h * .92, h * .04, '#7CFC00', 'center', 700);
}

function drawEcdis(ctx, w, h) {
  panel(ctx, w, h, 'ECDIS · CARTA', '#35d3f4');
  ctx.fillStyle = '#0a2d3d';
  ctx.fillRect(0, h * .11, w, h * .89);
  ctx.fillStyle = '#173d2c';
  ctx.beginPath();
  ctx.moveTo(0, h * .18); ctx.lineTo(w * .34, h * .18); ctx.lineTo(w * .48, h * .38);
  ctx.lineTo(w * .38, h * .62); ctx.lineTo(w * .55, h * .82); ctx.lineTo(w * .42, h);
  ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(126,211,238,.55)';
  ctx.lineWidth = Math.max(1, w / 300);
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(w * (.48 + i * .07), h * .16);
    ctx.bezierCurveTo(w * (.62 + i * .05), h * .38, w * (.48 + i * .06), h * .62,
      w * (.62 + i * .05), h * .96);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(3, w / 150);
  ctx.setLineDash([w * .025, w * .018]);
  ctx.beginPath(); ctx.moveTo(w * .18, h * .86); ctx.lineTo(w * .58, h * .58);
  ctx.lineTo(w * .82, h * .34); ctx.stroke();
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(w * .58, h * .58); ctx.rotate(-.65);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(w * .055, 0); ctx.lineTo(-w * .04, -h * .028);
  ctx.lineTo(-w * .025, 0); ctx.lineTo(-w * .04, h * .028); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N ↑', w * .91, h * .2, h * .055, '#d7f3fb', 'center', 800);
  ctx.fillStyle = '#d7f3fb';
  ctx.fillRect(w * .68, h * .9, w * .2, h * .018);
  text(ctx, '1 NM', w * .78, h * .945, h * .034, '#d7f3fb', 'center');
}

function drawRadar(ctx, w, h, state) {
  panel(ctx, w, h, 'RADAR · PPI', '#7CFC00');
  const cx = w * .5, cy = h * .56, r = Math.min(w, h) * .36;
  ctx.fillStyle = '#04140c';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(124,252,0,.65)';
  ctx.lineWidth = Math.max(1, w / 260);
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath(); ctx.arc(cx, cy, r * i / 4, 0, Math.PI * 2); ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * .92, cy + Math.sin(a) * r * .92);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  const sweep = state.sweep ?? -.7;
  const grad = ctx.createConicGradient?.(sweep, cx, cy);
  if (grad) {
    grad.addColorStop(0, 'rgba(124,252,0,.42)');
    grad.addColorStop(.12, 'rgba(124,252,0,0)');
    grad.addColorStop(1, 'rgba(124,252,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#b6ff7a';
  ctx.lineWidth = Math.max(2, w / 170);
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweep) * r, cy + Math.sin(sweep) * r); ctx.stroke();
  ctx.fillStyle = '#eaffd0';
  for (const [dx, dy, s] of [[.42, -.28, .025], [-.55, .18, .035], [.18, .58, .02], [-.25, -.62, .018]]) {
    ctx.beginPath(); ctx.arc(cx + dx * r, cy + dy * r, w * s, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, '6 NM', w * .88, h * .9, h * .045, '#b6ff7a', 'center', 700);
}

function drawConning(ctx, w, h, state) {
  panel(ctx, w, h, 'CONNING', '#ffd166');
  text(ctx, 'PROA', w * .25, h * .23, h * .04, '#9fd8ea', 'center');
  text(ctx, state.heading || '138°', w * .25, h * .34, h * .13, '#ffffff', 'center', 800);
  text(ctx, 'VENTO', w * .72, h * .23, h * .04, '#9fd8ea', 'center');
  text(ctx, state.wind || 'NE 12 kn', w * .72, h * .34, h * .07, '#ffd166', 'center', 800);
  ctx.strokeStyle = 'rgba(255,209,102,.7)';
  ctx.lineWidth = Math.max(2, w / 200);
  ctx.beginPath(); ctx.moveTo(w * .08, h * .5); ctx.lineTo(w * .92, h * .5); ctx.stroke();
  for (let i = 0; i <= 12; i++) {
    const x = w * (.08 + i * .07);
    ctx.beginPath(); ctx.moveTo(x, h * .47); ctx.lineTo(x, h * .53); ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(w * .5, h * .43); ctx.lineTo(w * .47, h * .5);
  ctx.lineTo(w * .53, h * .5); ctx.closePath(); ctx.fill();
  text(ctx, 'AZIMUTAIS', w * .5, h * .61, h * .04, '#9fd8ea', 'center');
  bars(ctx, w * .14, h * .68, w * .72, h * .17,
    state.thrusters || [.38, .5, .44, .57, .41, .49], '#ffd166');
}

function drawCctv(ctx, w, h) {
  panel(ctx, w, h, 'CCTV · CONVÉS', '#b8e7f5');
  const horizon = h * .42;
  ctx.fillStyle = '#10283a'; ctx.fillRect(0, h * .11, w, horizon - h * .11);
  ctx.fillStyle = '#24483a'; ctx.fillRect(0, horizon, w, h - horizon);
  ctx.strokeStyle = 'rgba(215,243,251,.55)';
  ctx.lineWidth = Math.max(1, w / 280);
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(w * .5 + i * w * .05, horizon);
    ctx.lineTo(w * .5 + i * w * .22, h); ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const y = horizon + (h - horizon) * (i / 4) ** 1.6;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.fillStyle = '#d95d14'; ctx.fillRect(w * .12, h * .55, w * .2, h * .16);
  ctx.fillStyle = '#2c5f8a'; ctx.fillRect(w * .66, h * .52, w * .22, h * .19);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, w / 220);
  const cx = w * .5, cy = h * .56, r = w * .07;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r * 1.5, cy); ctx.lineTo(cx + r * 1.5, cy);
  ctx.moveTo(cx, cy - r * 1.5); ctx.lineTo(cx, cy + r * 1.5); ctx.stroke();
  text(ctx, 'CAM 04', w * .08, h * .9, h * .045, '#ffffff', 'left', 800);
  ctx.fillStyle = '#ff3355';
  ctx.beginPath(); ctx.arc(w * .9, h * .9, w * .018, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'REC', w * .94, h * .9, h * .04, '#ffffff', 'right', 800);
}

function drawAlarm(ctx, w, h) {
  panel(ctx, w, h, 'ALARMES · STATUS', '#ff8a5c');
  const rows = [
    ['DP', 'NORMAL', '#7CFC00'],
    ['INCÊNDIO', 'NORMAL', '#7CFC00'],
    ['LASTRO', 'NORMAL', '#7CFC00'],
    ['ENERGIA', 'NORMAL', '#7CFC00'],
    ['FLARE', 'PILOTOS', '#ffd166'],
  ];
  rows.forEach(([label, status, color], i) => {
    const y = h * (.22 + i * .145);
    ctx.fillStyle = i % 2 ? 'rgba(126,211,238,.08)' : 'rgba(126,211,238,.14)';
    ctx.fillRect(w * .07, y - h * .052, w * .86, h * .104);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(w * .14, y, w * .022, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, w * .21, y, h * .045, '#d7f3fb', 'left', 700);
    text(ctx, status, w * .88, y, h * .045, color, 'right', 800);
  });
}

const SCREEN_DRAWERS = {
  dp: drawDp,
  ecdis: drawEcdis,
  radar: drawRadar,
  conning: drawConning,
  cctv: drawCctv,
  alarm: drawAlarm,
};

export function makeScreenTexture(kind, options = {}) {
  if (!SCREEN_KINDS.has(kind)) throw new TypeError(`tipo de tela desconhecido: ${kind}`);
  const size = clampSize(options.size, 512);
  const canvas = createCanvas(size, size, options.createCanvas);
  return makeTextureHandle({
    THREE: options.THREE,
    canvas,
    anisotropy: options.anisotropy,
    draw: SCREEN_DRAWERS[kind],
  });
}

export function makeGaugeTexture(options = {}) {
  const size = clampSize(options.size, 256);
  const canvas = createCanvas(size, size, options.createCanvas);
  const label = options.label || 'PRESSÃO';
  const unit = options.unit || 'bar';
  const min = Number.isFinite(options.min) ? options.min : 0;
  const max = Number.isFinite(options.max) ? options.max : 100;
  return makeTextureHandle({
    THREE: options.THREE,
    canvas,
    anisotropy: options.anisotropy,
    draw(ctx, w, h, state) {
      ctx.fillStyle = '#101820'; ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, r = Math.min(w, h) * .42;
      ctx.fillStyle = '#eef4f6';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#263746'; ctx.lineWidth = Math.max(3, w / 64);
      ctx.stroke();
      const start = Math.PI * .75, sweep = Math.PI * 1.5;
      for (let i = 0; i <= 10; i++) {
        const a = start + sweep * i / 10;
        const inner = r * (i % 5 === 0 ? .78 : .86);
        ctx.strokeStyle = i >= 8 ? '#c0392b' : '#263746';
        ctx.lineWidth = Math.max(2, w / (i % 5 === 0 ? 72 : 110));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * r * .94, cy + Math.sin(a) * r * .94);
        ctx.stroke();
      }
      const fraction = Number.isFinite(state.fraction) ? state.fraction : .62;
      const needle = start + sweep * Math.max(0, Math.min(1, fraction));
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = Math.max(4, w / 52);
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needle) * r * .78, cy + Math.sin(needle) * r * .78); ctx.stroke();
      ctx.fillStyle = '#263746';
      ctx.beginPath(); ctx.arc(cx, cy, r * .09, 0, Math.PI * 2); ctx.fill();
      text(ctx, label, cx, cy + r * .38, h * .075, '#263746', 'center', 800);
      text(ctx, unit, cx, cy + r * .56, h * .065, '#526878', 'center', 700);
      text(ctx, String(min), cx - r * .62, cy + r * .62, h * .06, '#263746', 'center');
      text(ctx, String(max), cx + r * .62, cy + r * .62, h * .06, '#263746', 'center');
    },
  });
}

export function makeLabelTexture(label, options = {}) {
  const size = clampSize(options.size, 256);
  const canvas = createCanvas(size, Math.round(size / 2), options.createCanvas);
  const fg = options.fg || '#10202c';
  const bg = options.bg || '#f2c230';
  return makeTextureHandle({
    THREE: options.THREE,
    canvas,
    anisotropy: options.anisotropy,
    draw(ctx, w, h, state) {
      const value = String(state.text ?? label ?? '');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = fg; ctx.lineWidth = Math.max(4, w / 64);
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
      let fontSize = h * .42;
      ctx.font = `800 ${Math.round(fontSize)}px Arial, sans-serif`;
      while (ctx.measureText(value).width > w * .86 && fontSize > 10) {
        fontSize *= .9;
        ctx.font = `800 ${Math.round(fontSize)}px Arial, sans-serif`;
      }
      text(ctx, value, w / 2, h / 2, fontSize, fg, 'center', 800);
    },
  });
}
