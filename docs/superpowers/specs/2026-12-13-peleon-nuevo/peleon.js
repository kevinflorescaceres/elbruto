/* global window */
// Mock de la Fase 0.2: peleon caricaturesco generado en SVG. Solo exploracion, no es el arte del juego.
// peleon(o) devuelve un <g> en una caja de 200x280 mirando a la derecha (a tres cuartos).
(function () {
  let n = 0;

  const ESTILOS = {
    // Tira de humor grafico: tinta a pincel y trama de lineas en la sombra.
    tinta: { linea: '#14110f', ancho: 3.4, sombra: (id) => `url(#h${id})`, opSombra: 1 },
    // Micro de regiones: pegatina troquelada, sombra plana de rotulista.
    pegatina: { linea: '#16201f', ancho: 2.6, sombra: () => '#0b1a2a', opSombra: 0.26, troquel: true },
    // Picada: pintura con sombra calida, como cartel pintado a mano.
    pintura: { linea: '#33191a', ancho: 3, sombra: () => '#5a1630', opSombra: 0.3 },
    // Feria: plumon negro sobre cartulina, sombra a rayas gruesas de plumon.
    plumon: { linea: '#111111', ancho: 4.2, sombra: (id) => `url(#h${id})`, opSombra: 0.9, trama: [7, 2.4], corrido: [3, 2.5] },
    // Lira popular: grabado en madera a una tinta sobre papel de color; el tono sale de la tinta.
    grabado: { linea: '#121010', ancho: 3.8, sombra: (id) => `url(#h${id})`, opSombra: 1, trama: [4.2, 2], mono: true },
  };

  const CUERPOS = {
    flaco: { sw: 46, ww: 36, bw: 36, bf: 0, pierna: 13, brazo: 11, puno: 9.5, esc: [0.9, 1.07] },
    macizo: { sw: 100, ww: 52, bw: 56, bf: 0, pierna: 24, brazo: 21, puno: 14.5, esc: [1.08, 0.98] },
    guaton: { sw: 70, ww: 66, bw: 108, bf: 34, pierna: 21, brazo: 15, puno: 12, esc: [1.06, 0.93] },
  };

  const POSES = {
    guardia: {
      incl: 7, cabeza: -5,
      pies: [[70, 262], [136, 262]], rodillas: [[80, 222], [130, 220]],
      atras: { codo: [120, 152], puno: [140, 116], delante: true },
      frente: { codo: [150, 144], puno: [170, 104] },
      boca: 'dientes', ojos: 'ceno',
    },
    golpe: {
      incl: 14, cabeza: 2,
      pies: [[58, 262], [146, 262]], rodillas: [[74, 224], [140, 214]],
      atras: { codo: [80, 150], puno: [98, 128], delante: false },
      frente: { codo: [160, 112], puno: [198, 102] },
      boca: 'grito', ojos: 'ceno',
    },
    recibe: {
      incl: -17, cabeza: -20,
      pies: [[80, 262], [124, 262]], rodillas: [[88, 222], [120, 224]],
      atras: { codo: [66, 118], puno: [56, 86], delante: false },
      frente: { codo: [142, 120], puno: [154, 82] },
      boca: 'chueca', ojos: 'apretados',
    },
    reposo: {
      incl: 0, cabeza: -3,
      pies: [[84, 262], [120, 262]], rodillas: [[86, 222], [118, 222]],
      atras: { codo: [62, 142], puno: [76, 168], delante: false },
      frente: { codo: [144, 142], puno: [128, 168] },
      boca: 'sonrisa', ojos: 'normal',
    },
  };

  function oscurecer(hex, f) {
    const v = parseInt(hex.slice(1), 16);
    const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => Math.round(x * f));
    return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  window.peleon = function (o) {
    const id = 'p' + n++;
    const idG = id;
    const E = ESTILOS[o.estilo || 'tinta'];
    if (E.mono) {
      // Cada color pasa a una mezcla de papel y tinta segun lo oscuro que es: el grabado no tiene color.
      const papel = o.papel || '#f2c4cf';
      const tono = (hex) => {
        const v = parseInt(hex.slice(1), 16);
        const l = (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
        if (l > 0.62) return papel;
        if (l > 0.42) return `url(#g1${idG})`;
        if (l > 0.2) return `url(#g2${idG})`;
        return '#121010';
      };
      o = { ...o, labio: o.labio || '#9a2c3a' };
      for (const k of ['piel', 'polera', 'pantalon', 'zapa', 'labio', 'franja']) if (o[k]) o[k] = tono(o[k]);
      // La piel nunca va a tinta llena: los rasgos tienen que leerse.
      if (o.piel === '#121010') o.piel = `url(#g2${idG})`;
      o.colorPelo = '#121010';
      o.papelGrabado = papel;
    }
    const C = { ...CUERPOS[o.cuerpo || 'macizo'] };
    const P = POSES[o.pose || 'guardia'];
    const L = E.linea, W = E.ancho;
    const mujer = !!o.mujer;
    if (mujer) { C.sw *= 0.84; C.ww *= 0.86; C.brazo *= 0.86; C.puno *= 0.9; }
    const piel = o.piel, pelo = o.colorPelo || '#2a1d17';
    const sombraFill = E.sombra(id), opS = E.opSombra;
    const clip = `clip-path="url(#c${id})"`;

    const corrido = E.corrido ? ` transform="translate(${E.corrido.join(' ')})"` : '';
    const forma = (d, fill, extra = '') => (E.corrido
      ? `<path d="${d}" fill="${fill}"${corrido}/><path d="${d}" fill="none" stroke="${L}" stroke-width="${W}" stroke-linejoin="round" ${extra}/>`
      : `<path d="${d}" fill="${fill}" stroke="${L}" stroke-width="${W}" stroke-linejoin="round" ${extra}/>`) +
      `<path d="${d}" fill="${sombraFill}" fill-opacity="${opS}" ${clip}/>`;
    const miembro = (pts, w, color) => {
      const d = 'M' + pts.map((p) => p.join(',')).join(' L');
      return `<path d="${d}" fill="none" stroke="${L}" stroke-width="${w + W * 2}" stroke-linecap="round" stroke-linejoin="round"/>` +
        (E.corrido ? `<path d="${d}" fill="none" stroke="${o.fondoPlumon || '#fff'}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${corrido}/>` +
        `<path d="${d}" fill="none" stroke="${sombraFill}" stroke-opacity="${opS}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${clip}/>`;
    };
    const circulo = (x, y, r, fill) => (E.corrido
      ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.fondoPlumon || '#fff'}" stroke="${L}" stroke-width="${W}"/><circle cx="${x}" cy="${y}" r="${r - W / 2}" fill="${fill}"${corrido}/>`
      : `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${L}" stroke-width="${W}"/>`) +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${sombraFill}" fill-opacity="${opS}" ${clip}/>`;

    const zapa = (fx, fy) => {
      const d = `M${fx - 14},${fy + 2} Q${fx - 15},${fy - 13} ${fx - 1},${fy - 14} Q${fx + 17},${fy - 13} ${fx + 23},${fy - 2} L${fx + 23},${fy + 3} L${fx - 14},${fy + 3} Z`;
      return forma(d, o.zapa || '#e9e4da') +
        `<path d="M${fx - 13},${fy - 2} L${fx + 22},${fy - 2}" stroke="${L}" stroke-width="${W * 0.6}"/>` +
        `<path d="M${fx + 2},${fy - 12} L${fx + 8},${fy - 5}" stroke="${o.franja || '#c8352b'}" stroke-width="3" stroke-linecap="round"/>`;
    };

    const hip = 176;
    const caderas = [[100 - C.ww / 4, hip], [100 + C.ww / 4, hip]];
    const piernaAtras = miembro([caderas[0], P.rodillas[0], [P.pies[0][0], P.pies[0][1] - 10]], C.pierna, o.pantalon) + zapa(...P.pies[0]);
    const piernaFrente = miembro([caderas[1], P.rodillas[1], [P.pies[1][0], P.pies[1][1] - 10]], C.pierna, o.pantalon) + zapa(...P.pies[1]);
    const anchoCadera = mujer ? C.ww + 10 : C.ww + 4;
    const pantalon = forma(`M${100 - C.ww / 2 - 1},164 L${100 + C.ww / 2 + 1},164 L${100 + anchoCadera / 2},186 L${100 - anchoCadera / 2},186 Z`, o.pantalon);

    const sw = C.sw, ww = C.ww, bw = C.bw, bf = C.bf;
    const torsoD = `M${100 - sw / 2},${114} Q${100 - sw / 2},100 ${100 - sw / 4},99 L${100 + sw / 4},99 Q${100 + sw / 2},100 ${100 + sw / 2},${114}` +
      ` C${100 + sw / 2 + bf * 0.4},132 ${100 + bw / 2 + bf * 0.4},150 ${100 + ww / 2},172 L${100 - ww / 2},172 C${100 - ww / 2 - 2},150 ${100 - sw / 2},134 ${100 - sw / 2},114 Z`;
    let torso = forma(torsoD, o.polera);
    if (o.estampa) torso += `<text x="${100 + bf * 0.3}" y="146" font-family="${o.fuenteEstampa || 'sans-serif'}" font-size="${C.sw * 0.2}" font-weight="900" fill="${o.colorEstampa || '#fff'}" text-anchor="middle">${o.estampa}</text>`;
    if (o.cuerpo === 'guaton') torso += `<path d="M${100 + bw / 2 - 6},150 Q${100 + bw / 2 - 14},160 ${100 + bw / 2 - 26},158" fill="none" stroke="${L}" stroke-width="${W * 0.6}" stroke-linecap="round"/>`;

    const hombros = [[100 - sw / 2 + 9, 113], [100 + sw / 2 - 9, 113]];
    const manga = (s, e) => {
      const m = [s[0] + (e[0] - s[0]) * 0.5, s[1] + (e[1] - s[1]) * 0.5];
      return `<path d="M${s.join(',')} L${m.join(',')}" stroke="${L}" stroke-width="${C.brazo + 6 + W * 2}" stroke-linecap="round"/>` +
        `<path d="M${s.join(',')} L${m.join(',')}" stroke="${o.polera}" stroke-width="${C.brazo + 6}" stroke-linecap="round"/>` +
        `<path d="M${s.join(',')} L${m.join(',')}" stroke="${sombraFill}" stroke-opacity="${opS}" stroke-width="${C.brazo + 6}" stroke-linecap="round" ${clip}/>`;
    };
    const puno = (x, y) => circulo(x, y, C.puno, piel) +
      `<path d="M${x + C.puno * 0.15},${y - C.puno * 0.6} Q${x + C.puno * 0.55},${y} ${x + C.puno * 0.15},${y + C.puno * 0.6}" fill="none" stroke="${L}" stroke-width="${W * 0.55}" stroke-linecap="round"/>`;
    const brazo = (s, a) => miembro([s, a.codo, a.puno], C.brazo, piel) + (o.sinMangas ? '' : manga(s, a.codo)) + puno(...a.puno);
    const brazoAtras = brazo(hombros[0], P.atras);
    const brazoFrente = brazo(hombros[1], P.frente);

    // Cabeza
    const hx = 106, hy = 62;
    let craneo;
    if (o.cuerpo === 'flaco') craneo = `M${hx - 26},${hy - 4} Q${hx - 27},${hy - 38} ${hx},${hy - 38} Q${hx + 27},${hy - 38} ${hx + 27},${hy - 6} Q${hx + 28},${hy + 24} ${hx + 14},${hy + 38} Q${hx},${hy + 46} ${hx - 12},${hy + 34} Q${hx - 26},${hy + 20} ${hx - 26},${hy - 4} Z`;
    else if (o.cuerpo === 'guaton') craneo = `M${hx - 31},${hy} Q${hx - 32},${hy - 34} ${hx},${hy - 34} Q${hx + 32},${hy - 34} ${hx + 32},${hy - 2} Q${hx + 33},${hy + 30} ${hx + 6},${hy + 34} Q${hx - 28},${hy + 34} ${hx - 31},${hy} Z`;
    else craneo = `M${hx - 30},${hy - 2} Q${hx - 30},${hy - 36} ${hx},${hy - 36} Q${hx + 30},${hy - 36} ${hx + 30},${hy - 4} L${hx + 31},${hy + 22} Q${hx + 30},${hy + 36} ${hx + 12},${hy + 38} L${hx - 14},${hy + 36} Q${hx - 30},${hy + 30} ${hx - 30},${hy - 2} Z`;
    if (mujer) craneo = `M${hx - 27},${hy - 2} Q${hx - 28},${hy - 36} ${hx},${hy - 36} Q${hx + 28},${hy - 36} ${hx + 28},${hy - 4} Q${hx + 29},${hy + 24} ${hx + 10},${hy + 34} Q${hx - 4},${hy + 40} ${hx - 16},${hy + 30} Q${hx - 27},${hy + 20} ${hx - 27},${hy - 2} Z`;

    let atrasPelo = '';
    const tipo = o.pelo || 'chasca';
    if (tipo === 'melena') atrasPelo = forma(`M${hx - 28},${hy - 16} Q${hx - 50},${hy + 30} ${hx - 40},${hy + 62} Q${hx - 22},${hy + 70} ${hx - 6},${hy + 56} L${hx - 2},${hy + 20} Z`, pelo);
    if (tipo === 'cole') atrasPelo = forma(`M${hx - 24},${hy - 22} Q${hx - 62},${hy - 22} ${hx - 58},${hy + 18} Q${hx - 54},${hy + 40} ${hx - 44},${hy + 50} Q${hx - 46},${hy + 20} ${hx - 22},${hy - 4} Z`, pelo);
    if (tipo === 'mono') atrasPelo = circulo(hx - 16, hy - 38, 14, pelo);

    const oreja = forma(`M${hx - 22},${hy - 4} Q${hx - 34},${hy - 8} ${hx - 32},${hy + 6} Q${hx - 30},${hy + 16} ${hx - 20},${hy + 12} Z`, piel);

    let delantePelo = '';
    if (tipo === 'chasca') delantePelo = forma(`M${hx - 30},${hy + 6} L${hx - 35},${hy - 14} L${hx - 25},${hy - 20} L${hx - 28},${hy - 36} L${hx - 12},${hy - 31} L${hx - 7},${hy - 47} L${hx + 4},${hy - 33} L${hx + 17},${hy - 42} L${hx + 19},${hy - 29} L${hx + 32},${hy - 27} Q${hx + 14},${hy - 20} ${hx - 4},${hy - 22} Q${hx - 18},${hy - 14} ${hx - 20},${hy + 6} Z`, pelo);
    if (tipo === 'rapado') delantePelo = `<path d="M${hx - 29},${hy + 2} Q${hx - 33},${hy - 34} ${hx + 2},${hy - 34} Q${hx + 26},${hy - 33} ${hx + 29},${hy - 18} Q${hx + 8},${hy - 22} ${hx - 12},${hy - 18} Q${hx - 21},${hy - 10} ${hx - 21},${hy + 4} Z" fill="${pelo}" fill-opacity=".7"/>`;
    if (tipo === 'pelado') delantePelo = `<path d="M${hx - 12},${hy - 28} Q${hx},${hy - 34} ${hx + 12},${hy - 30}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M${hx - 30},${hy + 4} Q${hx - 32},${hy - 10} ${hx - 26},${hy - 16} L${hx - 20},${hy - 6} Z" fill="${pelo}"/>`;
    if (tipo === 'melena' || tipo === 'cole' || tipo === 'mono') delantePelo = forma(`M${hx - 28},${hy + 8} Q${hx - 34},${hy - 40} ${hx + 2},${hy - 38} Q${hx + 30},${hy - 37} ${hx + 31},${hy - 12} Q${hx + 20},${hy - 24} ${hx + 6},${hy - 20} Q${hx + 10},${hy - 14} ${hx + 2},${hy - 12} Q${hx - 14},${hy - 18} ${hx - 18},${hy - 4} Z`, pelo);
    if (tipo === 'chasquilla') delantePelo = forma(`M${hx - 30},${hy + 4} Q${hx - 34},${hy - 40} ${hx + 2},${hy - 39} Q${hx + 32},${hy - 38} ${hx + 32},${hy - 10} L${hx + 22},${hy - 18} L${hx + 18},${hy - 8} L${hx + 10},${hy - 18} L${hx + 4},${hy - 8} L${hx - 4},${hy - 20} Q${hx - 18},${hy - 14} ${hx - 20},${hy + 4} Z`, pelo);

    // Ojos: blanco con contorno, para que se lean en cualquier piel.
    const ojo = (x, y, rx, ry) => {
      let s = `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fbf8f2" stroke="${L}" stroke-width="${W * 0.8}"/>`;
      if (P.ojos === 'apretados') return `<path d="M${x - rx},${y - 2} Q${x},${y + 4} ${x + rx},${y - 3}" fill="none" stroke="${L}" stroke-width="${W}" stroke-linecap="round"/>`;
      s += `<circle cx="${x + rx * 0.35}" cy="${y + 1}" r="${rx * 0.48}" fill="${L}"/>`;
      if (P.ojos === 'ceno') s += `<path d="M${x - rx - 1.5},${y - ry * 0.1} Q${x},${y - ry * 0.55} ${x + rx + 1.5},${y - ry * 0.3} L${x + rx + 1.5},${y - ry - 1.5} L${x - rx - 1.5},${y - ry - 1.5} Z" fill="${piel}" stroke="${L}" stroke-width="${W * 0.8}" stroke-linejoin="round"/>`;
      if (mujer) s += `<path d="M${x + rx * 0.7},${y - ry * 0.7} l4,-4" stroke="${L}" stroke-width="${W * 0.7}" stroke-linecap="round"/>`;
      return s;
    };
    const cejaColor = pelo.startsWith('#') ? oscurecer(pelo, 0.8) : L;
    const ceja = (x1, y1, x2, y2) => `<path d="M${x1},${y1} L${x2},${y2}" stroke="${cejaColor}" stroke-width="${o.cejas === 'finas' ? 3 : 5.5}" stroke-linecap="round"/>`;
    const enojado = P.ojos === 'ceno';
    const cejas = ceja(hx - 4, hy - 18, hx + 12, enojado ? hy - 11 : hy - 17) + ceja(hx + 18, enojado ? hy - 12 : hy - 17, hx + 28, hy - 17);

    let nariz;
    const nz = o.nariz || 'papa';
    if (nz === 'papa') nariz = circulo(hx + 31, hy + 8, 11, piel) + `<circle cx="${hx + 34}" cy="${hy + 4}" r="2.6" fill="#fff" fill-opacity=".55"/>`;
    else if (nz === 'aguilena') nariz = forma(`M${hx + 20},${hy - 8} Q${hx + 46},${hy} ${hx + 40},${hy + 16} Q${hx + 32},${hy + 20} ${hx + 24},${hy + 14} Z`, piel);
    else nariz = `<ellipse cx="${hx + 30}" cy="${hy + 10}" rx="9" ry="6.5" fill="${piel}" stroke="${L}" stroke-width="${W}"/>`;

    const labio = mujer ? (o.labio || '#9a2c3a') : (piel.startsWith('#') ? oscurecer(piel, 0.62) : L);
    let boca;
    const mx = hx + 20, my = hy + 26;
    if (P.boca === 'dientes') boca = `<rect x="${mx - 9}" y="${my - 4}" width="18" height="8" rx="2" fill="#fbf8f2" stroke="${mujer ? labio : L}" stroke-width="${W * 0.9}"/><path d="M${mx - 3},${my - 4} v8 M${mx + 3},${my - 4} v8 M${mx - 9},${my} h18" stroke="${L}" stroke-width="1.2"/>`;
    else if (P.boca === 'grito') boca = `<path d="M${mx - 10},${my - 5} Q${mx + 4},${my - 9} ${mx + 12},${my - 4} Q${mx + 10},${my + 12} ${mx - 2},${my + 12} Q${mx - 10},${my + 6} ${mx - 10},${my - 5} Z" fill="#5b1620" stroke="${L}" stroke-width="${W * 0.9}" stroke-linejoin="round"/><path d="M${mx - 8},${my - 4} L${mx + 10},${my - 4} L${mx + 9},${my - 1} L${mx - 7},${my - 1} Z" fill="#fbf8f2"/>`;
    else if (P.boca === 'chueca') boca = `<path d="M${mx - 10},${my} q4,-5 8,0 t8,0 t6,-3" fill="none" stroke="${L}" stroke-width="${W}" stroke-linecap="round"/>`;
    else boca = `<path d="M${mx - 9},${my} Q${mx},${my + 4} ${mx + 10},${my - 4}" fill="none" stroke="${mujer ? labio : L}" stroke-width="${W * 1.1}" stroke-linecap="round"/>`;

    let barba = '';
    if (!mujer) {
      if (o.barba === 'bigote') barba = forma(`M${hx + 12},${hy + 21} Q${hx + 24},${hy + 13} ${hx + 40},${hy + 20} Q${hx + 32},${hy + 26} ${hx + 26},${hy + 22} Q${hx + 20},${hy + 27} ${hx + 12},${hy + 21} Z`, pelo);
      if (o.barba === 'candado') barba = forma(`M${hx + 8},${hy + 22} Q${hx + 20},${hy + 16} ${hx + 34},${hy + 21} Q${hx + 34},${hy + 40} ${hx + 18},${hy + 42} Q${hx + 6},${hy + 40} ${hx + 8},${hy + 22} Z`, pelo);
      if (o.barba === 'tupida') barba = forma(`M${hx - 20},${hy + 6} Q${hx - 20},${hy + 40} ${hx + 6},${hy + 48} Q${hx + 32},${hy + 50} ${hx + 36},${hy + 22} Q${hx + 24},${hy + 16} ${hx + 8},${hy + 22} Q${hx - 6},${hy + 18} ${hx - 10},${hy + 4} Z`, pelo);
    }
    if (barba && P.boca !== 'grito') boca = boca.replace(/fill="#fbf8f2"/, 'fill="#fbf8f2"');

    const cabeza = `<g transform="rotate(${P.cabeza} ${hx} ${hy + 30})">` + atrasPelo + oreja + forma(craneo, piel) + delantePelo +
      ojo(hx + 6, hy - 4, 7.5, 8.5) + ojo(hx + 22, hy - 5, 5.5, 8) + cejas + barba + boca + nariz +
      (o.marca === 'cicatriz' ? `<path d="M${hx - 8},${hy + 4} l8,12 M${hx - 6},${hy + 12} l5,-3" stroke="${piel.startsWith('#') ? oscurecer(piel, 0.55) : L}" stroke-width="2.4" stroke-linecap="round"/>` : '') +
      (o.marca === 'parche' ? `<path d="M${hx + 22},${hy - 5} m-8,0 a8,9 0 1,0 16,0 a8,9 0 1,0 -16,0 M${hx - 26},${hy - 16} L${hx + 32},${hy - 2}" fill="${L}" stroke="${L}" stroke-width="2.5"/>` : '') +
      '</g>';
    const cuello = miembro([[103, 92], [102, 104]], 16, piel);

    const defs = `<defs><clipPath id="c${id}"><path d="M-60,-60 L${o.luz ?? 94},-60 L${(o.luz ?? 94) - 14},340 L-60,340 Z"/></clipPath>` +
      `<pattern id="h${id}" width="${(E.trama || [4.5])[0]}" height="${(E.trama || [4.5])[0]}" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><line x1="0" y1="0" x2="0" y2="${(E.trama || [4.5])[0]}" stroke="${L}" stroke-width="${(E.trama || [0, 1.35])[1]}"/></pattern>` +
      (E.mono ? `<pattern id="g1${idG}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="5" height="5" fill="${o.papelGrabado}"/><line x1="0" y1="0" x2="0" y2="5" stroke="#121010" stroke-width="1.5"/></pattern>` +
        `<pattern id="g2${idG}" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="4" height="4" fill="${o.papelGrabado}"/><line x1="0" y1="0" x2="0" y2="4" stroke="#121010" stroke-width="2.3"/><line x1="0" y1="0" x2="4" y2="0" stroke="#121010" stroke-width="1"/></pattern>` : '') +
      (E.troquel ? `<filter id="t${id}" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="${o.troquel ?? 5}" result="d"/><feFlood flood-color="#fdfaf3"/><feComposite in2="d" operator="in" result="b"/><feOffset in="d" dx="0" dy="3" result="so"/><feFlood flood-color="#0b1a2a" flood-opacity=".35"/><feComposite in2="so" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` : '') +
      '</defs>';

    const sombraSuelo = o.sinSombra ? '' : `<ellipse cx="102" cy="266" rx="${56 + C.ww * 0.3}" ry="7" fill="${L}" fill-opacity=".22"/>`;
    const superior = `<g transform="rotate(${P.incl} 100 ${hip})">` +
      (P.atras.delante ? '' : brazoAtras) + torso + cuello + cabeza + (P.atras.delante ? brazoAtras : '') + brazoFrente + '</g>';
    const cuerpo = piernaAtras + piernaFrente + pantalon + superior;
    const [ex, ey] = C.esc;
    const escalado = `<g transform="translate(100 266) scale(${ex} ${ey}) translate(-100 -266)">${cuerpo}</g>`;
    return defs + sombraSuelo + (E.troquel ? `<g filter="url(#t${id})">${escalado}</g>` : escalado);
  };

  // Elenco de muestra para las hojas: variedad de complexion, piel, pelo y sexo.
  window.ELENCO = [
    { nombre: 'Matías Puñetas', cuerpo: 'macizo', piel: '#c98d62', pelo: 'chasca', colorPelo: '#1f1712', nariz: 'papa', barba: 'bigote', polera: '#2f6fb0', pantalon: '#273248', zapa: '#f1ede4' },
    { nombre: 'Rosca la Brava', mujer: true, cuerpo: 'flaco', piel: '#7a4a2e', pelo: 'cole', colorPelo: '#140d0a', nariz: 'chata', polera: '#d9472b', pantalon: '#2b2b33', zapa: '#f1ede4', franja: '#1f6b4a' },
    { nombre: 'El Guatón Chirlo', cuerpo: 'guaton', piel: '#e6b48f', pelo: 'pelado', colorPelo: '#6b5444', nariz: 'papa', barba: 'tupida', polera: '#f0c21b', pantalon: '#3a3f2a', zapa: '#2a2a2a', franja: '#f0c21b' },
    { nombre: 'Pancha Quiltra', mujer: true, cuerpo: 'macizo', piel: '#a8673f', pelo: 'melena', colorPelo: '#3b2216', nariz: 'aguilena', polera: '#3c8a5a', pantalon: '#1f2a44', zapa: '#e9e4da', marca: 'cicatriz' },
    { nombre: 'Flaco Ventolera', cuerpo: 'flaco', piel: '#4b2a1c', pelo: 'rapado', colorPelo: '#0e0907', nariz: 'aguilena', barba: 'candado', polera: '#7c3aa0', pantalon: '#2a2622', zapa: '#f1ede4' },
    { nombre: 'Chela Moñito', mujer: true, cuerpo: 'guaton', piel: '#f0c7a4', pelo: 'mono', colorPelo: '#b5562b', nariz: 'papa', polera: '#1d8a8a', pantalon: '#463024', zapa: '#f1ede4', marca: 'parche' },
  ];
})();

// <div data-peleon="0" data-pose="guardia" data-estilo="tinta" data-espejo></div> se rellena con su SVG.
window.pintarPeleones = function (raiz) {
  (raiz || document).querySelectorAll('[data-peleon]').forEach((el) => {
    const base = window.ELENCO[Number(el.dataset.peleon)];
    const extra = el.dataset.extra ? JSON.parse(el.dataset.extra) : {};
    const g = window.peleon({ ...base, ...extra, pose: el.dataset.pose || 'guardia', estilo: el.dataset.estilo || 'tinta' });
    const espejo = el.hasAttribute('data-espejo') ? ' transform="translate(200 0) scale(-1 1)"' : '';
    el.innerHTML = `<svg viewBox="-24 0 248 280" role="img" aria-label="${base.nombre}" style="width:100%;height:100%;overflow:visible"><g${espejo}>${g}</g></svg>`;
  });
};
document.addEventListener('DOMContentLoaded', () => window.pintarPeleones());
