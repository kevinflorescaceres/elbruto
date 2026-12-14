/* global window */
// Escena «Feria de barrio»: toldos azules, cajones con fruta, letreros de precio y el carro escoces.
(function () {
  let s = 11;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const casas = () => {
    const C = ['#c9b79a', '#8a6a3a', '#5f8f8a', '#b8574a', '#d9a14a', '#6b7f5a', '#4f6f8f'];
    let x = -6, o = '';
    while (x < 410) {
      const w = 54 + r() * 40, h = 46 + r() * 40, c = C[Math.floor(r() * C.length)];
      o += `<rect x="${x.toFixed(1)}" y="${(200 - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h + 20}" fill="${c}"/>`;
      o += `<rect x="${(x + 10).toFixed(1)}" y="${(200 - h + 16).toFixed(1)}" width="14" height="18" fill="#2c2428" opacity=".55"/><rect class="luz" style="--d:${(r() * 4).toFixed(1)}s" x="${(x + w - 26).toFixed(1)}" y="${(200 - h + 16).toFixed(1)}" width="14" height="18" fill="#ffd98a" opacity=".8"/>`;
      o += `<rect x="${x.toFixed(1)}" y="${(200 - h - 4).toFixed(1)}" width="${(w + 2).toFixed(1)}" height="6" fill="#3a3038" opacity=".6"/>`;
      x += w;
    }
    return o;
  };
  const FRUTA = ['#b5483a', '#6b7f3a', '#d98a3a', '#d9c04a', '#8e3b2e', '#a3b55a'];
  const cajon = (x, y, color) => {
    let o = `<rect x="${x}" y="${y}" width="44" height="22" fill="#a07a4a" stroke="#2c2428" stroke-width="2"/><path d="M${x},${y + 8} h44 M${x},${y + 15} h44" stroke="#7a5638" stroke-width="1.5"/>`;
    for (let i = 0; i < 6; i++) o += `<circle cx="${x + 5 + i * 7}" cy="${y - 2 + (i % 2) * -3}" r="5" fill="${color}" stroke="#2c2428" stroke-width="1.5"/>`;
    return o;
  };
  const precio = (x, y, t, g) => `<g transform="translate(${x} ${y}) rotate(${g})"><rect x="-17" y="-10" width="34" height="18" fill="#f3ecd6" stroke="#2c2428" stroke-width="1.5"/><text x="0" y="3" text-anchor="middle" font-family="Courier Prime, monospace" font-weight="700" font-size="9" fill="#9a3a2c">${t}</text></g>`;
  const puesto = (x0, w) => {
    let o = `<path d="M${x0 + 6},186 L${x0 + w - 6},186 L${x0 + w + 12},236 L${x0 - 12},236 Z" fill="#4f6f8f"/><path d="M${x0 + 6},186 L${x0 - 12},236 M${x0 + w / 2},186 V236 M${x0 + w - 6},186 L${x0 + w + 12},236" stroke="#3b566e" stroke-width="2"/>`;
    for (let i = 0; i < w + 24; i += 16) o += `<path d="M${x0 - 12 + i},236 q8,9 16,0" fill="#4f6f8f"/>`;
    o += `<path d="M${x0 + 6},186 L${x0 + w - 6},186" stroke="#3b566e" stroke-width="3"/><path d="M${x0 - 6},236 V312 M${x0 + w + 6},236 V312" stroke="#2c2428" stroke-width="3"/>`;
    o += `<rect x="${x0 - 4}" y="288" width="${w + 8}" height="10" fill="#7a5638" stroke="#2c2428" stroke-width="2"/>`;
    for (let i = 0; i + 44 <= w; i += 48) o += cajon(x0 + i + 2, 266, FRUTA[Math.floor(r() * FRUTA.length)]);
    for (let i = 0; i < 3; i++) o += `<circle class="ampolleta" cx="${x0 + 10 + i * (w / 2.4)}" cy="244" r="3.5" fill="#f6d58f"/>`;
    return o;
  };
  window.FERIA = `<svg class="bahia" viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="cieloF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--cielo1,#4f5866)"/><stop offset=".55" style="stop-color:var(--cielo2,#d9a05a)"/><stop offset="1" style="stop-color:var(--cielo3,#f2d08e)"/></linearGradient>
  <pattern id="escoces" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#8e3b2e"/><path d="M0,3 h12 M3,0 v12" stroke="#2f4a5e" stroke-width="3"/><path d="M0,9 h12 M9,0 v12" stroke="#d9c04a" stroke-width="1"/></pattern></defs>
  <rect width="400" height="420" fill="url(#cieloF)"/>
  <circle class="astro" cx="300" cy="70" r="26" fill="#f7d9a0" opacity=".7"/>
  <g class="gaviotas" fill="none" stroke="#3a3038" stroke-width="2" stroke-linecap="round"><path d="M50,60 q6,-6 12,0 q6,-6 12,0"/></g>
  ${casas()}
  <path d="M0,120 Q100,140 200,118 T400,126" fill="none" stroke="#2c2428" stroke-width="1.5"/><rect x="196" y="40" width="6" height="190" fill="#3a3038"/>
  <g class="toldos">${puesto(-6, 130)}${puesto(150, 100)}${puesto(276, 136)}</g>
  ${precio(52, 254, '$990 kg', -4)}${precio(200, 252, '3 x $1.000', 3)}${precio(340, 254, 'PALTA', -2)}
  <g transform="translate(40 292) scale(1.3)"><rect x="0" y="0" width="30" height="40" rx="3" fill="url(#escoces)" stroke="#2c2428" stroke-width="2"/><path d="M28,2 L40,-14" stroke="#2c2428" stroke-width="3"/><circle cx="6" cy="44" r="5" fill="#2c2428"/><circle cx="26" cy="44" r="5" fill="#2c2428"/></g>
  <rect y="330" width="400" height="90" fill="#5a5650"/>
</svg>`;
})();
