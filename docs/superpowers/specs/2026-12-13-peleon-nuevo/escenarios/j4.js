/* global window, document */
// J3: escena de la ventana (cerros, ascensor, bahia), repisa de botellas y entradas animadas.
(function () {
  const casas = (y0, n, semilla, alto) => {
    const C = ['#b8574a', '#d9a14a', '#5f8f8a', '#6b7f5a', '#c9b79a', '#4f6f8f', '#8a6a3a', '#8aa07a'];
    let s = semilla, x = -10, out = '';
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < n; i++) {
      const w = 18 + r() * 16, h = alto * (0.6 + r() * 0.6), y = y0(x) - h;
      const c = C[Math.floor(r() * C.length)];
      out += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${(h + 40).toFixed(1)}" fill="${c}"/>` +
        `<path d="M${x.toFixed(1)},${y.toFixed(1)} l${(w / 2).toFixed(1)},-6 l${(w / 2).toFixed(1)},6 Z" fill="#3a3038" opacity=".55"/>`;
      if (r() > 0.35) out += `<rect class="luz" style="--d:${(r() * 4).toFixed(1)}s" x="${(x + w * 0.3).toFixed(1)}" y="${(y + 5).toFixed(1)}" width="4" height="5" fill="#ffd98a"/>`;
      x += w - 2;
      if (x > 410) break;
    }
    return out;
  };
  const lejos = (x) => 250 - 70 * Math.sin((x / 400) * Math.PI) - 20 * Math.sin(x / 37);
  const cerca = (x) => 320 - 50 * Math.sin(((x + 60) / 460) * Math.PI);
  window.ESCENA = `<svg class="bahia" viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--cielo1,#4f5866)"/><stop offset=".45" style="stop-color:var(--cielo2,#d9a05a)"/><stop offset=".75" style="stop-color:var(--cielo3,#f2d08e)"/></linearGradient>
  <linearGradient id="mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f6b80"/><stop offset="1" stop-color="#2c4152"/></linearGradient></defs>
  <rect width="400" height="420" fill="url(#cielo)"/>
  <circle class="astro" cx="300" cy="190" r="34" fill="#f7d9a0" opacity=".7"/>
  <g class="gaviotas" fill="none" stroke="#3a3038" stroke-width="2" stroke-linecap="round"><path d="M60,90 q6,-6 12,0 q6,-6 12,0"/><path d="M98,70 q5,-5 10,0 q5,-5 10,0"/></g>
  <path d="M0,${lejos(0)} ${Array.from({ length: 41 }, (_, i) => `L${i * 10},${lejos(i * 10).toFixed(1)}`).join(' ')} L400,420 L0,420 Z" fill="#5e5a50"/>
  <g opacity=".75">${casas(lejos, 40, 7, 18)}</g>
  <path d="M0,${cerca(0)} ${Array.from({ length: 41 }, (_, i) => `L${i * 10},${cerca(i * 10).toFixed(1)}`).join(' ')} L400,420 L0,420 Z" fill="#4a4640"/>
  <g>${casas(cerca, 40, 31, 26)}</g>
  <path d="M250,352 L322,250" stroke="#2c2428" stroke-width="3"/><path d="M256,352 L328,250" stroke="#2c2428" stroke-width="1.5"/>
  <g class="ascensor"><rect x="-9" y="-12" width="18" height="13" rx="2" fill="#c94f3d" stroke="#2c2428" stroke-width="2"/><rect x="-5" y="-9" width="4" height="4" fill="#ffe2a8"/><rect x="1" y="-9" width="4" height="4" fill="#ffe2a8"/></g>
  <rect y="352" width="400" height="70" fill="url(#mar)"/>
  <g class="olas" stroke="#cfe0e6" stroke-width="2" stroke-linecap="round" opacity=".5"><path d="M30,370 h26 M150,384 h18 M260,372 h30 M330,394 h20 M80,400 h24"/></g>
  <g class="barco" fill="#2c2428"><path d="M0,0 L70,0 L62,12 L8,12 Z"/><rect x="14" y="-14" width="30" height="14"/><rect x="48" y="-22" width="6" height="22"/></g>
  <g fill="none" stroke="#2c2428" stroke-width="3"><path d="M360,352 L360,300 L330,300 M360,300 L392,310 M360,312 L376,300"/></g>
</svg>`;
  window.REPISA = (n) => `<svg class="repisa" viewBox="0 0 ${n * 34} 60" preserveAspectRatio="xMinYMax meet" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    const c = ['#3e5c4a', '#6e2f3f', '#b4873d', '#33506e', '#7a5638', '#8e3b2e'][i % 6]; const x = i * 34 + 6; const t = i % 3;
    return t === 0 ? `<path d="M${x + 7},8 h8 v12 q8,4 8,14 v24 h-24 v-24 q0,-10 8,-14 Z" fill="${c}" stroke="#1b1512" stroke-width="2"/><rect x="${x + 4}" y="36" width="16" height="10" fill="#efe3c8"/>`
      : t === 1 ? `<path d="M${x + 8},2 h6 v18 q6,6 6,16 v22 h-18 v-22 q0,-10 6,-16 Z" fill="${c}" stroke="#1b1512" stroke-width="2"/>`
        : `<path d="M${x},28 h22 v30 h-22 Z" fill="${c}" stroke="#1b1512" stroke-width="2"/><path d="M${x + 22},34 q8,0 8,8 q0,8 -8,8" fill="none" stroke="#1b1512" stroke-width="3"/>`;
  }).join('')}<rect y="56" width="${n * 34}" height="4" fill="#3b2519"/></svg>`;

  document.addEventListener('DOMContentLoaded', () => {
    const q = new URLSearchParams(location.search).get('titulo') || '1';
    document.documentElement.classList.add('letra-a', 'titulo-' + q);
    document.querySelectorAll('.titulos a').forEach((a) => { if (a.getAttribute('href') === '?titulo=' + q) a.setAttribute('aria-current', 'true'); });
    const esc = new URLSearchParams(location.search).get('escena') || 'puerto'; document.documentElement.classList.add('escena-' + esc);
    document.querySelectorAll('[data-escena]').forEach((el) => { el.insertAdjacentHTML('afterbegin', esc === 'feria' && window.FERIA ? window.FERIA : window.ESCENA); });
    document.querySelectorAll('.rotulo').forEach((el) => { if (esc === 'feria') el.textContent = 'Recién llegado a la feria'; });
    document.querySelectorAll('[data-repisa]').forEach((el) => { el.innerHTML = window.REPISA(+el.dataset.repisa); });
    document.querySelectorAll('[data-escalon]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', i)));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { threshold: 0.15 });
    document.querySelectorAll('.aparece').forEach((el) => io.observe(el));
    requestAnimationFrame(() => document.body.classList.add('listo'));
  });
})();
