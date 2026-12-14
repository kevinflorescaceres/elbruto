/* global window, document */
// Pinta los peleones de hoy (exportados de art/svg.ts) en los [data-hoy].
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-hoy]').forEach((el) => {
    const p = window.PELEONES[el.dataset.hoy];
    const v = el.dataset.v || 'reposo';
    const g = el.hasAttribute('data-espejo') ? ' transform="scale(-1 1)"' : '';
    el.innerHTML = `<svg viewBox="-62 -146 124 152" role="img" aria-label="${p.nombre}" style="width:100%;height:100%;display:block;overflow:visible"><g${g}>${p[v]}</g></svg>`;
  });
});
