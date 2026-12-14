/* global window, document */
// Mock de la Fase 0.2, tercera tirada: peleon de fantasia medieval, de cero. No es el arte del juego.
// peleon2(o) devuelve un <g> en una caja de 200x280, mirando a la derecha a tres cuartos.
(function () {
  let n = 0;

  // Dos lineas de dibujo, una por direccion.
  const ESTILOS = {
    // Mesa de taberna: pirograbado (linea quemada) con aguadas de anilina sobre madera clara.
    piro: { linea: '#3a1d0e', ancho: 2.4, alfa: 0.72, trama: { paso: 3.4, grosor: 0.9, color: '#3a1d0e', op: 0.45 }, desfase: [0, 0] },
    // Baraja de taberna: contorno negro de taco y color a plantilla, corrido del contorno.
    naipe: { linea: '#1b1511', ancho: 3, alfa: 1, trama: { paso: 6, grosor: 1.3, color: '#1b1511', op: 0.55 }, desfase: [1.8, 1.4] },
  };

  const CUERPOS = {
    flaco: { s: 16, w: 12, h: 20, bf: 0, muslo: 15, canilla: 11, brazo: 11, ante: 9, mano: 6.5, cabeza: 1 },
    fornido: { s: 26, w: 18, h: 26, bf: 2, muslo: 21, canilla: 15, brazo: 16, ante: 13, mano: 8.5, cabeza: 1.02 },
    gordo: { s: 22, w: 25, h: 30, bf: 12, muslo: 20, canilla: 14, brazo: 14, ante: 11.5, mano: 8, cabeza: 1.05 },
  };

  // Poses: puntos del esqueleto (ya mirando a la derecha). incl gira el tronco sobre la cadera.
  const POSES = {
    guardia: {
      incl: 5, cab: -4,
      rodB: [80, 202], tobB: [64, 250], rodF: [132, 198], tobF: [142, 250],
      codB: [100, 116], munB: [118, 100], codF: [136, 118], munF: [154, 104], arma: -62,
      cara: 'firme',
    },
    golpe: {
      incl: 13, cab: 4,
      rodB: [76, 204], tobB: [52, 250], rodF: [140, 194], tobF: [156, 250],
      codB: [76, 108], munB: [66, 126], codF: [146, 86], munF: [174, 82], arma: 8,
      cara: 'grito',
    },
    recibe: {
      incl: -16, cab: -22,
      rodB: [86, 202], tobB: [80, 250], rodF: [120, 200], tobF: [130, 240],
      codB: [76, 98], munB: [70, 72], codF: [130, 98], munF: [132, 66], arma: -120,
      cara: 'dolor',
    },
  };

  const rot = (p, c, ang) => {
    const a = (ang * Math.PI) / 180, dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * Math.cos(a) - dy * Math.sin(a), c[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  const f = (x) => Math.round(x * 10) / 10;

  // Extremidad afilada: un tramo de a a b, de ancho w1 a w2, con puntas redondas.
  function tramo(a, b, w1, w2) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const p1 = [a[0] + nx * w1 / 2, a[1] + ny * w1 / 2], p2 = [b[0] + nx * w2 / 2, b[1] + ny * w2 / 2];
    const p3 = [b[0] - nx * w2 / 2, b[1] - ny * w2 / 2], p4 = [a[0] - nx * w1 / 2, a[1] - ny * w1 / 2];
    return `M${f(p1[0])},${f(p1[1])} L${f(p2[0])},${f(p2[1])} A${f(w2 / 2)},${f(w2 / 2)} 0 0 0 ${f(p3[0])},${f(p3[1])} L${f(p4[0])},${f(p4[1])} A${f(w1 / 2)},${f(w1 / 2)} 0 0 0 ${f(p1[0])},${f(p1[1])} Z`;
  }

  window.peleon2 = function (o) {
    const id = 'q' + n++;
    const E = ESTILOS[o.estilo || 'piro'];
    const C = CUERPOS[o.cuerpo || 'fornido'];
    const P = POSES[o.pose || 'guardia'];
    const L = E.linea, W = E.ancho;
    const mujer = !!o.mujer;
    const [dx, dy] = E.desfase;
    const clip = `clip-path="url(#c${id})"`;

    // Una pieza: color (corrido en el naipe), contorno y sombra en trama del lado de atras.
    const pieza = (d, color, sinSombra) =>
      (color ? `<path d="${d}" fill="${color}" fill-opacity="${E.alfa}"${dx || dy ? ` transform="translate(${dx} ${dy})"` : ''}/>` : '') +
      (sinSombra ? '' : `<path d="${d}" fill="url(#h${id})" ${clip}/>`) +
      `<path d="${d}" fill="none" stroke="${L}" stroke-width="${W}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const raya = (d, w = W * 0.7) => `<path d="${d}" fill="none" stroke="${L}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

    const cx = 102, cad = [100, 142];
    const s = mujer ? C.s * 0.86 : C.s, w = mujer ? C.w * 0.9 : C.w, h = mujer ? C.h * 1.12 : C.h, bf = C.bf;

    // Piernas: calzas y botas
    const pierna = (cadera, rod, tob, atras) => {
      const calza = o.calzas || '#5b5a3e';
      let g = pieza(tramo(cadera, rod, C.muslo, C.canilla + 2), calza, false) + pieza(tramo(rod, tob, C.canilla + 1, C.canilla - 1), calza, false);
      const [ax, ay] = tob;
      const bota = `M${ax - 7},${ay - 20} L${ax + 6},${ay - 20} L${ax + 7},${ay - 7} Q${ax + 19},${ay - 6} ${ax + 22},${ay + 2} L${ax + 21},${ay + 7} L${ax - 8},${ay + 7} Z`;
      g += pieza(bota, o.bota || '#4a3022', false) + raya(`M${ax - 7.5},${ay - 15} L${ax + 6.5},${ay - 15}`, W * 0.6);
      return atras ? `<g opacity="1">${g}</g>` : g;
    };
    const piernas = pierna([cx - 7, cad[1]], P.rodB, P.tobB, true) + pierna([cx + 7, cad[1]], P.rodF, P.tobF, false);

    // Tronco (se inclina): tunica con faldon, cinturon y escote.
    const r = (p) => rot(p, cad, P.incl);
    const T = (pts) => pts.map((p) => r(p).map(f).join(',')).join(' ');
    const hombroB = [cx - s + 4, 82], hombroF = [cx + s - 2, 84];
    const tun = `M${T([[cx - s, 86]])} Q${T([[cx - s - 1, 76]])} ${T([[cx - 6, 74]])} Q${T([[cx + 4, 80]])} ${T([[cx + 10, 74]])} Q${T([[cx + s + 2, 76]])} ${T([[cx + s + 1, 88]])}` +
      ` Q${T([[cx + s + bf + 4, 108]])} ${T([[cx + w + bf, 126]])} L${T([[cx + h + 6, 186]])} Q${T([[cx + 2, 191]])} ${T([[cx - h - 2, 186]])} L${T([[cx - w, 126]])} Q${T([[cx - s - 2, 106]])} ${T([[cx - s, 86]])} Z`;
    let tronco = pieza(tun, o.tunica || '#7a4a2a');
    tronco += raya(`M${T([[cx + 5, 189]])} L${T([[cx + 3, 160]])}`);
    const cin = `M${T([[cx - w - 1, 122]])} L${T([[cx + w + bf + 1, 120]])} L${T([[cx + w + bf + 1, 129]])} L${T([[cx - w - 1, 131]])} Z`;
    tronco += pieza(cin, o.cinturon || '#3b2416', true) + pieza(`M${T([[cx + 6, 120]])} L${T([[cx + 13, 120]])} L${T([[cx + 13, 130]])} L${T([[cx + 6, 130]])} Z`, '#b08a3e', true);
    if (o.bolsa) tronco += pieza(`M${T([[cx - w + 2, 130]])} Q${T([[cx - w - 4, 146]])} ${T([[cx - w + 6, 148]])} Q${T([[cx - w + 12, 146]])} ${T([[cx - w + 10, 130]])} Z`, '#6b4a2e');

    // Capa corta o caperuza sobre los hombros
    let capa = '';
    if (o.caperuza) {
      capa = pieza(`M${T([[cx - s - 3, 92]])} Q${T([[cx - s - 2, 72]])} ${T([[cx - 2, 68]])} Q${T([[cx + s + 4, 70]])} ${T([[cx + s + 4, 92]])} L${T([[cx + 14, 104]])} L${T([[cx + 6, 94]])} L${T([[cx - 4, 106]])} L${T([[cx - 12, 96]])} Z`, o.caperuza);
    }

    // Brazos y manos
    const brazo = (hombro, cod, mun, manga) => {
      const hr = r(hombro);
      return pieza(tramo(hr, cod, C.brazo + 2, C.ante + 2), manga, false) +
        pieza(tramo(cod, mun, C.ante, C.ante - 1.5), o.piel, false) +
        raya(`M${f(cod[0] + (mun[0] - cod[0]) * 0.18)},${f(cod[1] + (mun[1] - cod[1]) * 0.18)} l0,0`, 0) +
        pieza(`M${f(mun[0] - C.mano)},${f(mun[1])} a${C.mano},${C.mano} 0 1,0 ${C.mano * 2},0 a${C.mano},${C.mano} 0 1,0 ${-C.mano * 2},0`, o.piel, true);
    };
    const manga = o.tunica || '#7a4a2a';

    // Arma en la mano del frente
    const arma = () => {
      const [mx, my] = P.munF;
      const tipo = o.arma || 'hachuela';
      let g = '';
      if (tipo === 'hachuela') {
        g = pieza('M-3,10 L-2,-46 L3,-46 L3,10 Z', '#8a6a42', true) +
          pieza('M2,-44 Q20,-52 24,-38 Q20,-30 22,-22 Q10,-26 2,-28 Z', '#9aa0a3', true);
      } else if (tipo === 'porra') {
        g = pieza('M-3,10 L-4,-30 Q-8,-50 0,-54 Q9,-52 6,-30 L3,10 Z', '#7b5634', true) + raya('M-3,-36 l6,2 M-4,-26 l7,2');
      } else {
        g = pieza('M-2.5,8 L-2,-6 L2,-6 L2.5,8 Z', '#5a3a22', true) + pieza('M-8,-6 L8,-6 L8,-9 L-8,-9 Z', '#7a7f83', true) + pieza('M-3,-9 L-2,-56 L0,-62 L2,-56 L3,-9 Z', '#b9bdbf', true);
      }
      return `<g transform="translate(${mx} ${my}) rotate(${P.arma + 62})">${g}</g>`;
    };

    // Cabeza a tres cuartos, casi de perfil
    const K = C.cabeza * (mujer ? 0.95 : 1);
    const cabezaBase = r([cx - 1, 50]);
    const nz = o.nariz || 'recta';
    const narizPts = nz === 'gancho' ? 'L16,-6 Q27,0 23,7 Q20,9 16,8' : nz === 'chata' ? 'L16,-4 Q22,2 20,6 Q18,8 15,8' : 'L16,-6 L24,5 Q21,8 16,8';
    const craneo = `M-14,-2 C-16,-20 -2,-27 10,-22 Q16,-18 16,-10 ${narizPts} L16,11 Q17,13 16,15 Q${mujer ? 15 : 17},${mujer ? 19 : 22} ${mujer ? 10 : 12},${mujer ? 22 : 24} Q2,${mujer ? 25 : 27} -6,20 Q-13,14 -14,-2 Z`;
    const pelo = o.colorPelo || '#2b1d14';
    let tras = '', delante = '', cabezaG = '';
    const tipo = o.pelo || 'corto';
    if (tipo === 'capucha') {
      tras = pieza('M15,-14 C12,-36 -24,-36 -24,-4 C-24,14 -18,26 -8,32 L-30,40 Q-34,30 -26,22 L-12,26 Z', o.caperuza || '#5a6b52');
      delante = pieza('M15,-14 C10,-30 -18,-30 -20,-6 C-20,8 -14,20 -6,26 L-2,14 Q-10,4 -6,-10 Q2,-20 14,-12 Z', o.caperuza || '#5a6b52');
    } else if (tipo === 'trenza') {
      tras = pieza('M-12,-8 Q-24,6 -20,22 Q-22,34 -16,44 Q-12,40 -12,30 Q-8,18 -6,6 Z', pelo);
      delante = pieza('M14,-14 Q8,-30 -10,-24 Q-18,-18 -16,-2 Q-12,-8 -8,-6 Q-2,-14 6,-14 Q10,-12 14,-14 Z', pelo);
    } else if (tipo === 'melena') {
      tras = pieza('M-6,-24 Q-28,-16 -24,14 Q-22,30 -10,34 L-4,18 Z', pelo);
      delante = pieza('M15,-14 Q8,-30 -10,-25 Q-20,-20 -16,0 Q-10,-10 -4,-8 Q4,-16 15,-14 Z', pelo);
    } else if (tipo === 'cofia') {
      delante = pieza('M16,-12 Q10,-30 -10,-26 Q-20,-20 -18,2 Q-14,10 -8,12 L-6,4 Q-12,-6 -6,-12 Q4,-18 16,-12 Z', o.cofia || '#d9cfb6');
    } else if (tipo === 'rapado') {
      delante = `<path d="M14,-16 Q4,-28 -10,-24 Q-17,-19 -15,-4 Q-10,-12 0,-14 Q8,-16 14,-16 Z" fill="${pelo}" fill-opacity=".55"/>`;
    } else {
      delante = pieza('M15,-14 L12,-24 L6,-20 L2,-28 L-4,-21 L-10,-26 L-12,-18 L-18,-16 Q-18,-6 -15,0 Q-11,-10 -4,-10 Q4,-16 15,-14 Z', pelo);
    }
    const oreja = pieza('M-6,-2 Q-12,-6 -12,2 Q-12,9 -5,8 Z', o.piel, true);
    // Ojo de almendra con blanco y pupila, ceja gruesa; lee en cualquier piel.
    const cara = P.cara;
    const ojo = cara === 'dolor'
      ? raya('M5,-3 Q9,0 13,-3', W)
      : `<path d="M4.5,-3 Q9,-6.5 13,-3 Q9,-0.5 4.5,-3 Z" fill="#f3ead9" stroke="${L}" stroke-width="${W * 0.6}"/><circle cx="10.4" cy="-3.1" r="1.6" fill="${L}"/>`;
    const ojoLejos = cara === 'dolor' ? '' : `<path d="M16.5,-3.5 Q18.5,-5 19.5,-3.5" fill="none" stroke="${L}" stroke-width="${W * 0.6}"/>`;
    const ceja = cara === 'firme' || cara === 'grito' ? raya('M3,-9 Q9,-9 14.5,-6', W * 1.25) : raya('M3,-10 Q9,-12 14,-10', W * 1.1);
    const boca = cara === 'grito'
      ? pieza('M9,12 Q14,10 17,13 Q15,20 10,18 Z', '#5a1d1d', true)
      : cara === 'dolor' ? raya('M9,15 q3,-2 5,0 t4,-1', W * 0.8) : raya('M10,14 L16,13', W * 0.8);
    let barba = '';
    if (!mujer && o.barba === 'cerrada') barba = pieza('M-6,10 Q-4,24 4,28 Q12,30 17,22 Q17,17 15,15 Q10,17 9,13 Q2,14 -2,6 Z', pelo);
    if (!mujer && o.barba === 'bigote') barba = pieza('M9,10 Q14,7 19,10 Q17,14 13,12 Q10,15 8,14 Z', pelo);
    if (!mujer && o.barba === 'perilla') barba = pieza('M10,17 Q15,16 17,18 Q16,27 11,26 Q8,22 10,17 Z', pelo);
    const marca = o.marca === 'cicatriz' ? raya('M0,-6 L5,8', W * 0.7) : '';
    cabezaG = `<g transform="translate(${f(cabezaBase[0])} ${f(cabezaBase[1])}) rotate(${P.cab}) scale(${f(1.42 * K)})">` +
      tras + oreja + pieza(craneo, o.piel, true) + barba + delante + ojo + ojoLejos + ceja + boca + marca + '</g>';
    const cuello = pieza(tramo(r([cx + 2, 66]), r([cx + 1, 78]), 12, 13), o.piel, false);

    const atras = brazo(hombroB, P.codB, P.munB, manga);
    const frente = brazo(hombroF, P.codF, P.munF, manga);
    const sombra = `<ellipse cx="102" cy="256" rx="${48 + w}" ry="6" fill="${L}" fill-opacity=".18"/>`;
    const defs = `<defs><clipPath id="c${id}"><path d="M-60,-60 L${o.luz ?? 96},-60 L${(o.luz ?? 96) - 16},340 L-60,340 Z"/></clipPath>` +
      `<pattern id="h${id}" width="${E.trama.paso}" height="${E.trama.paso}" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="${E.trama.paso}" stroke="${E.trama.color}" stroke-opacity="${E.trama.op}" stroke-width="${E.trama.grosor}"/></pattern></defs>`;
    const delanteArma = P.arma > -90;
    return defs + sombra + atras + piernas + tronco + capa + cuello + cabezaG + (delanteArma ? frente + arma() : arma() + frente);
  };

  // Elenco medieval: oficios y complexiones, seis pieles.
  window.ELENCO2 = [
    { nombre: 'Matías Puñetas', cuerpo: 'fornido', piel: '#c89068', pelo: 'corto', colorPelo: '#2b1d14', nariz: 'gancho', barba: 'cerrada', tunica: '#7b3b2a', calzas: '#4d4b33', arma: 'hachuela', bolsa: true },
    { nombre: 'Rosca la Brava', mujer: true, cuerpo: 'flaco', piel: '#7c4b2f', pelo: 'trenza', colorPelo: '#1a120d', nariz: 'recta', tunica: '#3e5560', calzas: '#3a2f27', arma: 'espada' },
    { nombre: 'El Gordo Chirlo', cuerpo: 'gordo', piel: '#e2b08a', pelo: 'rapado', colorPelo: '#5a4535', nariz: 'chata', barba: 'bigote', tunica: '#8a6a3a', calzas: '#5a3b2a', arma: 'porra', caperuza: '#4f5a3c' },
    { nombre: 'Pancha la Capucha', mujer: true, cuerpo: 'fornido', piel: '#a8683f', pelo: 'capucha', caperuza: '#5e2f2b', nariz: 'gancho', tunica: '#55603f', calzas: '#2f2a24', arma: 'hachuela', marca: 'cicatriz' },
    { nombre: 'Flaco Ventolera', cuerpo: 'flaco', piel: '#4a2b1d', pelo: 'cofia', cofia: '#cfc3a6', nariz: 'gancho', barba: 'perilla', tunica: '#6b5a7a', calzas: '#3b3328', arma: 'porra' },
    { nombre: 'Chela del Molino', mujer: true, cuerpo: 'gordo', piel: '#efc6a3', pelo: 'melena', colorPelo: '#8e4a24', nariz: 'chata', tunica: '#2f4a6b', calzas: '#4b3424', arma: 'espada', bolsa: true },
  ];

  window.pintarPeleones2 = function (raiz) {
    (raiz || document).querySelectorAll('[data-p2]').forEach((el) => {
      const base = window.ELENCO2[Number(el.dataset.p2)];
      const extra = el.dataset.extra ? JSON.parse(el.dataset.extra) : {};
      const g = window.peleon2({ ...base, ...extra, pose: el.dataset.pose || 'guardia', estilo: el.dataset.estilo || 'piro' });
      const espejo = el.hasAttribute('data-espejo') ? ' transform="translate(200 0) scale(-1 1)"' : '';
      el.innerHTML = `<svg viewBox="-10 -10 220 280" role="img" aria-label="${base.nombre}" style="width:100%;height:100%;overflow:visible"><g${espejo}>${g}</g></svg>`;
    });
  };
  document.addEventListener('DOMContentLoaded', () => window.pintarPeleones2());
})();
