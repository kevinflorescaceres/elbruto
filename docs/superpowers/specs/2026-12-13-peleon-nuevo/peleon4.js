/* global window, document */
// Mock de la Fase 0.2, cuarta vuelta del peleon. No es el arte del juego.
// Cara como la de hoy (cabeza grande, de frente, ojos grandes), cuerpo con contorno continuo:
// cada extremidad se pinta en dos pasadas (silueta de tinta y luego color), y el torso va en
// dos piezas (vientre en la cadera, pecho sobre la faja) para que se doble y se retuerza.
(function () {
  let n = 0;
  const TINTA = '#241c17';
  const W = 3.2;

  const PIELES = ['#f3d3bd', '#e8b996', '#d49a72', '#bd8058', '#9c6440', '#7a4a2e', '#5b3420', '#3f2418'];
  const PELOS = ['#1f1611', '#4a2f1d', '#7a4a26', '#a8642c', '#c9a15a', '#8c8a86'];
  const TELAS = {
    almagre: '#8e3b2e', oliva: '#66703f', anil: '#33506e', ocre: '#b4873d', pardo: '#7a5638',
    piedra: '#6f6a60', vino: '#6e2f3f', botella: '#3e5c4a', crudo: '#d8cdb4', cuero: '#7b4f2e',
    lana: '#ece3cf', hollin: '#3b3631',
  };

  const CUERPOS = {
    flaco: { s: 22, ww: 18, h: 24, bf: 0, brazo: 10, ante: 9, puno: 8.5, muslo: 12, canilla: 10, alto: 1.06, ancho: 0.92 },
    fornido: { s: 34, ww: 24, h: 30, bf: 0, brazo: 15, ante: 13, puno: 10.5, muslo: 16, canilla: 13, alto: 1, ancho: 1.04 },
    gordo: { s: 30, ww: 34, h: 36, bf: 10, brazo: 13, ante: 11, puno: 10, muslo: 16, canilla: 12, alto: 0.95, ancho: 1.08 },
  };

  // Angulos de brazo: a1 del brazo y a2 del antebrazo, en grados desde la vertical hacia abajo,
  // positivos hacia el rival. Las poses mueven tambien la cadera (cad), el pecho (pecho) y la cabeza.
  const POSES = {
    guardia: {
      cad: 3, pecho: 7, cab: -4, dxPecho: 2,
      atras: [34, 168], frente: [52, 150],
      rodB: [82, 214], tobB: [70, 240], rodF: [124, 212], tobF: [138, 240],
      cara: 'firme', arma: 0,
    },
    golpe: {
      cad: 6, pecho: 16, cab: 6, dxPecho: 6,
      atras: [-38, -12], frente: [92, 94],
      rodB: [78, 218], tobB: [58, 240], rodF: [132, 208], tobF: [152, 240],
      cara: 'grito', arma: 90,
    },
    recibe: {
      cad: -5, pecho: -16, cab: -18, dxPecho: -4,
      atras: [-140, -170], frente: [150, 172],
      rodB: [88, 216], tobB: [82, 240], rodF: [118, 214], tobF: [128, 232],
      cara: 'dolor', arma: 180,
    },
    reposo: {
      cad: 0, pecho: 0, cab: -2, dxPecho: 0,
      atras: [-22, 24], frente: [22, -26],
      rodB: [90, 214], tobB: [88, 240], rodF: [112, 214], tobF: [114, 240],
      cara: 'normal', arma: -20,
    },
  };

  const f = (x) => Math.round(x * 10) / 10;
  const oscuro = (hex, k) => {
    const v = parseInt(hex.slice(1), 16);
    return '#' + [16, 8, 0].map((s) => Math.round(((v >> s) & 255) * k).toString(16).padStart(2, '0')).join('');
  };
  const rad = (g) => (g * Math.PI) / 180;
  const punta = (p, largo, ang) => [p[0] + largo * Math.sin(rad(ang)), p[1] + largo * Math.cos(rad(ang))];

  function tramo(a, b, w1, w2) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const q = (p, w, s) => [f(p[0] + s * nx * w / 2), f(p[1] + s * ny * w / 2)];
    const [p1, p2, p3, p4] = [q(a, w1, 1), q(b, w2, 1), q(b, w2, -1), q(a, w1, -1)];
    return `M${p1} L${p2} A${f(w2 / 2)},${f(w2 / 2)} 0 0 0 ${p3} L${p4} A${f(w1 / 2)},${f(w1 / 2)} 0 0 0 ${p1} Z`;
  }
  const disco = (c, r) => `M${f(c[0] - r)},${f(c[1])} a${f(r)},${f(r)} 0 1,0 ${f(2 * r)},0 a${f(r)},${f(r)} 0 1,0 ${f(-2 * r)},0 Z`;

  // Un grupo de piezas pintado en dos pasadas: toda la tinta primero, todo el color despues.
  // Asi un codo o una rodilla es una sola silueta: la junta no tiene trazo.
  function grupo(piezas, id) {
    if (window.JUNTAS_VIEJAS) return piezas.map((p) => `<path d="${p.d}" fill="${p.c}" stroke="${TINTA}" stroke-width="${W}" stroke-linejoin="round"/>` + (p.extra || '')).join('');
    const tinta = piezas.map((p) => `<path d="${p.d}" fill="${TINTA}" stroke="${TINTA}" stroke-width="${W * 2}" stroke-linejoin="round"/>`).join('');
    const color = piezas.map((p) => `<path d="${p.d}" fill="${p.c}"/>` +
      (p.sinSombra ? '' : `<path d="${p.d}" fill="${TINTA}" fill-opacity=".16" clip-path="url(#s${id})"/>`) + (p.extra || '')).join('');
    return tinta + color;
  }
  // Una pieza suelta con su propio contorno (detalles que van encima: cinturon, mandil, botones).
  const encima = (d, c, w = W * 0.8) => `<path d="${d}" fill="${c}" stroke="${TINTA}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const raya = (d, w = W * 0.7, c = TINTA) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

  // --- Atuendos de taberna: cada uno pinta mangas, pecho, faldon y lo que lleva encima ---
  // m: manga ('larga', 'corta', 'sin'); tela/tela2: colores; pecho(x) y faldon(x): detalles.
  const ATUENDOS = {
    tabernero: { m: 'corta', tela: 'crudo', tela2: 'pardo', mandil: 'lana', trapo: true },
    jubon: { m: 'larga', tela: 'almagre', tela2: 'cuero', acolchado: true, botones: true },
    herrero: { m: 'sin', tela: 'hollin', tela2: 'cuero', mandil: 'cuero', munequeras: true },
    fraile: { m: 'larga', tela: 'pardo', tela2: 'crudo', largo: true, cordon: true, capucha: 'pardo' },
    juglar: { m: 'larga', tela: 'vino', tela2: 'ocre', partido: true },
    sereno: { m: 'larga', tela: 'anil', tela2: 'cuero', esclavina: 'hollin', bandolera: true },
    cazador: { m: 'larga', tela: 'botella', tela2: 'cuero', caperuza: 'oliva', bandolera: true },
    pastor: { m: 'larga', tela: 'piedra', tela2: 'cuero', zamarra: true },
    molinero: { m: 'larga', tela: 'lana', tela2: 'ocre', harina: true, largoMedio: true },
    buhonero: { m: 'larga', tela: 'ocre', tela2: 'cuero', capa: 'vino', bolsas: true },
    mozo: { m: 'corta', tela: 'crudo', tela2: 'oliva', tirantes: true, remiendo: true },
    pescador: { m: 'larga', tela: 'anil', tela2: 'crudo', rayas: true, cuerda: true },
    carretero: { m: 'larga', tela: 'crudo', tela2: 'cuero', chaleco: 'cuero', cordones: true },
    escudero: { m: 'larga', tela: 'piedra', tela2: 'almagre', sobreveste: 'almagre' },
  };
  window.ATUENDOS4 = Object.keys(ATUENDOS);

  window.peleon4 = function (o) {
    const id = 'r' + n++;
    const C = { ...CUERPOS[o.cuerpo || 'fornido'] };
    const P = POSES[o.pose || 'guardia'];
    const A = { ...ATUENDOS[o.atuendo || 'tabernero'], ...(o.telas || {}) };
    const mujer = !!o.mujer;
    if (mujer) { C.s *= 0.86; C.brazo *= 0.88; C.ante *= 0.88; C.puno *= 0.92; }
    const piel = PIELES[o.piel ?? 2];
    const pelo = PELOS[o.colorPelo ?? 1];
    const tela = TELAS[A.tela], tela2 = TELAS[A.tela2];
    const cx = 100, cadY = 166, faja = 150;
    const s = C.s, ww = C.ww, h = mujer ? C.h + 4 : C.h, bf = C.bf;

    // --- Piernas (en coordenadas del mundo; la cadera las sujeta) ---
    const caderaB = [cx - ww / 3, cadY], caderaF = [cx + ww / 3, cadY];
    const pierna = (cad, rod, tob) => {
      const [ax, ay] = tob;
      const bota = `M${ax - 9},${ay - 14} L${ax + 7},${ay - 14} L${ax + 8},${ay - 6} Q${ax + 19},${ay - 5} ${ax + 21},${ay + 2} L${ax + 20},${ay + 6} L${ax - 10},${ay + 6} Z`;
      const calza = TELAS[o.calzas || 'hollin'];
      return grupo([
        { d: tramo(cad, rod, C.muslo + 2, C.canilla + 1), c: calza },
        { d: disco(rod, (C.canilla + 1) / 2), c: calza },
        { d: tramo(rod, [ax, ay - 8], C.canilla + 1, C.canilla - 1), c: calza },
        { d: bota, c: TELAS.cuero, extra: raya(`M${ax - 9},${ay - 10} L${ax + 7.5},${ay - 10}`, W * 0.6) },
      ], id);
    };
    const piernas = pierna(caderaB, P.rodB, P.tobB) + pierna(caderaF, P.rodF, P.tobF);

    // --- Vientre y faldon (cuelga de la cadera) ---
    const largo = A.largo ? 228 : A.largoMedio ? 206 : 190;
    const vientre = `M${cx - ww},${faja - 4} Q${cx - ww - 3},${faja + 14} ${cx - h},${largo} Q${cx + 2},${largo + 5} ${cx + h + bf * 0.4},${largo} Q${cx + ww + bf + 4},${faja + 14} ${cx + ww + bf * 0.6},${faja - 4} Z`;
    let faldon = grupo([{ d: vientre, c: A.partido ? tela : tela }], id);
    if (A.partido) faldon += `<path d="M${cx + 3},${faja} L${cx + 3},${largo + 3} L${cx + h + bf},${largo} Q${cx + ww + bf + 4},${faja + 14} ${cx + ww + bf},${faja} Z" fill="${tela2}"/>` + raya(`M${cx + 3},${faja} L${cx + 3},${largo + 2}`);
    if (A.rayas) for (let y = faja + 8; y < largo; y += 9) faldon += raya(`M${cx - ww - 2},${y} Q${cx},${y + 2} ${cx + ww + bf + 2},${y}`, 3.4, TELAS.crudo);
    if (A.harina) faldon += `<circle cx="${cx - 8}" cy="${faja + 22}" r="5" fill="#fff" fill-opacity=".5"/><circle cx="${cx + 12}" cy="${faja + 34}" r="4" fill="#fff" fill-opacity=".45"/>`;
    if (A.remiendo) faldon += encima(`M${cx + 6},${faja + 18} l11,-1 l1,10 l-11,1 Z`, TELAS.ocre) + raya(`M${cx + 8},${faja + 20} l2,2 M${cx + 13},${faja + 19} l2,2`, 1.2);
    if (!A.largo) faldon += raya(`M${cx + 4},${largo + 2} L${cx + 3},${largo - 14}`);
    if (A.mandil) faldon += encima(`M${cx - ww + 4},${faja} L${cx + ww + bf - 2},${faja} L${cx + ww + bf + 2},${largo + 8} Q${cx + 2},${largo + 12} ${cx - ww},${largo + 8} Z`, TELAS[A.mandil]);
    if (A.sobreveste) faldon += encima(`M${cx - ww + 2},${faja - 2} L${cx + ww + bf - 2},${faja - 2} L${cx + ww + bf},${largo + 2} L${cx - ww},${largo + 2} Z`, TELAS[A.sobreveste]);

    // --- Pecho (gira sobre la faja) ---
    const torso = `M${cx - s},${120} Q${cx - s},${106} ${cx - s + 10},${104} L${cx + s - 10},${104} Q${cx + s},${106} ${cx + s},${120} Q${cx + s + bf * 0.5},${138} ${cx + ww + bf * 0.6},${faja + 4} L${cx - ww},${faja + 4} Q${cx - s - 1},${138} ${cx - s},${120} Z`;
    const pechoColor = A.zamarra ? TELAS.cuero : tela;
    let pecho = grupo([{ d: torso, c: pechoColor }], id);
    const dx = 6; // el pecho mira un poco al rival: escote, botones y hebilla se corren
    if (A.partido) pecho += `<path d="M${cx + dx},104 L${cx + s - 10},104 Q${cx + s},106 ${cx + s},120 Q${cx + s + bf * 0.5},138 ${cx + ww + bf * 0.6},${faja + 4} L${cx + dx},${faja + 4} Z" fill="${tela2}"/>` + raya(`M${cx + dx},106 L${cx + dx},${faja + 2}`);
    if (A.rayas) for (let y = 114; y < faja; y += 9) pecho += raya(`M${cx - s + 2},${y} Q${cx + dx},${y + 2} ${cx + s - 2},${y}`, 3.4, TELAS.crudo);
    if (A.acolchado) pecho += raya(`M${cx - s + 6},116 L${cx + s - 8},144 M${cx - s + 4},136 L${cx + s - 16},108 M${cx - 4},108 L${cx + s - 2},128 M${cx - s + 2},128 L${cx + 6},148`, 1.4, oscuro(tela, 0.6));
    if (A.zamarra) pecho += encima(`M${cx - s - 1},112 Q${cx - s - 2},${faja} ${cx - ww + 2},${faja + 4} L${cx - 2},${faja + 4} L${cx + dx - 4},108 Z M${cx + dx + 4},108 L${cx + ww + bf * 0.6 - 2},${faja + 4} L${cx + s + 1},112 Z`, TELAS.lana, W * 0.7) +
      raya(`M${cx - s + 2},130 q3,3 0,6 q3,3 0,6 M${cx + s - 3},130 q-3,3 0,6`, 1.3, '#bfb39a');
    if (A.chaleco) pecho += encima(`M${cx - s - 1},110 L${cx + dx - 6},108 L${cx + dx - 3},${faja + 4} L${cx - ww},${faja + 4} Z M${cx + dx + 6},108 L${cx + s + 1},110 L${cx + ww + bf * 0.6},${faja + 4} L${cx + dx + 3},${faja + 4} Z`, TELAS[A.chaleco], W * 0.7);
    if (A.cordones) pecho += raya(`M${cx + dx - 4},116 L${cx + dx + 4},122 M${cx + dx + 4},116 L${cx + dx - 4},122 M${cx + dx - 4},128 L${cx + dx + 4},134 M${cx + dx + 4},128 L${cx + dx - 4},134`, 1.4, TELAS.lana);
    if (A.tirantes) pecho += raya(`M${cx - s + 9},106 L${cx - 6},${faja + 2} M${cx + s - 8},106 L${cx + dx + 8},${faja + 2}`, 4, TELAS[A.tela2]);
    if (A.mandil) pecho += encima(`M${cx - 10 + dx},118 L${cx + 12 + dx},118 L${cx + 16 + dx},${faja + 4} L${cx - 14 + dx},${faja + 4} Z`, TELAS[A.mandil], W * 0.7) + raya(`M${cx - 10 + dx},118 L${cx - s + 6},106 M${cx + 12 + dx},118 L${cx + s - 6},106`, 1.6);
    if (A.sobreveste) pecho += encima(`M${cx - s + 8},106 L${cx + s - 8},106 L${cx + s - 4},${faja + 4} L${cx - s + 4},${faja + 4} Z`, TELAS[A.sobreveste], W * 0.7) + encima(disco([cx + dx, 128], 7), TELAS.ocre, 1.4);
    if (A.botones) for (let y = 112; y < faja; y += 9) pecho += `<circle cx="${cx + dx}" cy="${y}" r="2.2" fill="${TELAS.ocre}" stroke="${TINTA}" stroke-width="1"/>`;
    if (A.harina) pecho += `<circle cx="${cx - 10}" cy="122" r="6" fill="#fff" fill-opacity=".5"/><circle cx="${cx + 14}" cy="136" r="4" fill="#fff" fill-opacity=".45"/>`;
    // escote: se corre hacia el rival
    if (!A.sobreveste && !A.mandil) pecho += `<path d="M${cx - 8 + dx},104 Q${cx + dx},${A.m === 'sin' ? 116 : 112} ${cx + 8 + dx},104 Z" fill="${piel}" stroke="${TINTA}" stroke-width="${W * 0.7}" stroke-linejoin="round"/>`;
    if (A.bandolera) pecho += encima(`M${cx - s + 6},104 L${cx - s + 14},104 L${cx + ww + bf - 2},${faja} L${cx + ww + bf - 10},${faja + 2} Z`, TELAS.cuero, W * 0.6);
    if (A.trapo) pecho += encima(`M${cx + s - 14},100 Q${cx + s + 4},98 ${cx + s + 4},112 L${cx + s - 2},128 L${cx + s - 8},116 Z`, TELAS.lana, W * 0.7) + raya(`M${cx + s - 6},106 l4,0 M${cx + s - 7},112 l5,0`, 1.2, TELAS.almagre);
    // faja o cinturon: tapa la junta del pecho con el vientre
    const cinto = A.cordon || A.cuerda
      ? encima(`M${cx - ww - 2},${faja - 1} L${cx + ww + bf + 2},${faja - 3} L${cx + ww + bf + 2},${faja + 3} L${cx - ww - 2},${faja + 5} Z`, A.cordon ? TELAS.crudo : TELAS.ocre, W * 0.6) +
        raya(`M${cx + dx + 2},${faja + 2} l-2,14 M${cx + dx + 5},${faja + 2} l1,18`, 2.4, A.cordon ? TELAS.crudo : TELAS.ocre)
      : encima(`M${cx - ww - 2},${faja - 4} L${cx + ww + bf + 2},${faja - 6} L${cx + ww + bf + 2},${faja + 4} L${cx - ww - 2},${faja + 6} Z`, tela2, W * 0.7) +
        encima(`M${cx + dx - 1},${faja - 5} l9,0 l0,10 l-9,0 Z`, TELAS.ocre, 1.4);
    const bolsas = (A.bolsas || o.bolsa) ? encima(`M${cx - ww + 2},${faja + 4} Q${cx - ww - 6},${faja + 22} ${cx - ww + 6},${faja + 24} Q${cx - ww + 14},${faja + 22} ${cx - ww + 11},${faja + 4} Z`, TELAS.cuero, W * 0.7) +
      (A.bolsas ? encima(`M${cx + ww - 4},${faja + 4} Q${cx + ww - 10},${faja + 18} ${cx + ww},${faja + 20} Q${cx + ww + 8},${faja + 18} ${cx + ww + 5},${faja + 4} Z`, TELAS.ocre, W * 0.7) : '') : '';

    // capa corta, esclavina o caperuza sobre los hombros
    let hombros = '';
    const sobreHombros = A.esclavina || A.caperuza || A.capa;
    if (sobreHombros) {
      const c = TELAS[sobreHombros];
      const bajo = A.capa ? 140 : 126;
      const borde = A.caperuza
        ? `L${cx + s + 4},${bajo - 4} L${cx + s - 6},${bajo + 6} L${cx + 10},${bajo} L${cx},${bajo + 10} L${cx - 10},${bajo} L${cx - s + 4},${bajo + 6} L${cx - s - 4},${bajo - 4}`
        : `Q${cx + s + 8},${bajo} ${cx + 4},${bajo + 4} Q${cx - s - 8},${bajo} ${cx - s - 5},${bajo - 10}`;
      hombros = encima(`M${cx - s - 5},${bajo - 10} Q${cx - s - 4},100 ${cx},98 Q${cx + s + 4},100 ${cx + s + 5},${bajo - 10} ${borde} Z`, c, W * 0.8);
    }
    if (A.capucha) hombros = encima(`M${cx - s + 2},${112} Q${cx - s},94 ${cx},94 Q${cx + s},94 ${cx + s - 2},112 Q${cx},120 ${cx - s + 2},112 Z`, TELAS[A.capucha], W * 0.8);

    // --- Brazos (en coordenadas del pecho) ---
    const hombroB = [cx - s + 7, 112], hombroF = [cx + s - 7, 112];
    const L1 = 25, L2 = 23;
    const brazo = (hombro, [a1, a2], delante) => {
      const codo = punta(hombro, L1, a1), mun = punta(codo, L2, a2);
      const mangaC = A.partido ? (delante ? tela2 : tela) : A.zamarra ? tela : tela;
      const largoManga = A.m === 'larga' ? 1 : A.m === 'corta' ? 0.55 : 0;
      const piezas = [
        { d: tramo(hombro, codo, C.brazo + 4, C.ante + 2), c: largoManga > 0 ? mangaC : piel },
        { d: disco(codo, (C.ante + 2) / 2), c: largoManga >= 1 ? mangaC : piel },
        { d: tramo(codo, mun, C.ante + (largoManga >= 1 ? 2 : 0), C.ante - 1), c: largoManga >= 1 ? mangaC : piel },
      ];
      if (largoManga > 0 && largoManga < 1) {
        const m = [hombro[0] + (codo[0] - hombro[0]) * 0.55, hombro[1] + (codo[1] - hombro[1]) * 0.55];
        piezas[0] = { d: tramo(hombro, codo, C.brazo + 2, C.ante + 1), c: piel };
        piezas.splice(1, 0, { d: tramo(hombro, m, C.brazo + 6, C.brazo + 5), c: mangaC });
      }
      if (largoManga >= 1) piezas.push({ d: tramo(punta(codo, L2 * 0.78, a2), mun, C.ante - 1, C.ante - 2), c: piel, sinSombra: true });
      if (A.munequeras) piezas.push({ d: tramo(punta(codo, L2 * 0.55, a2), punta(codo, L2 * 0.85, a2), C.ante + 2, C.ante + 1), c: TELAS.cuero });
      piezas.push({ d: disco(mun, C.puno), c: piel, extra: raya(`M${f(mun[0] + C.puno * 0.2)},${f(mun[1] - C.puno * 0.55)} Q${f(mun[0] + C.puno * 0.65)},${f(mun[1])} ${f(mun[0] + C.puno * 0.2)},${f(mun[1] + C.puno * 0.55)}`, 1.6) });
      return { svg: grupo(piezas, id), mun, ang: a2 };
    };
    const bAtras = brazo(hombroB, P.atras, false);
    const bFrente = brazo(hombroF, P.frente, true);
    const arma = () => {
      if (!o.arma) return '';
      const [mx, my] = bFrente.mun;
      const g = o.arma === 'garrote'
        ? encima('M-4,6 L-5,-30 Q-10,-50 0,-54 Q10,-50 6,-30 L4,6 Z', TELAS.pardo, W * 0.8) + raya('M-3,-34 l6,2 M-4,-24 l7,2', 1.4)
        : o.arma === 'jarra'
          ? encima('M-10,-4 L10,-4 L12,-34 L-12,-34 Z', TELAS.piedra, W * 0.8) + encima('M12,-28 Q22,-26 20,-14 Q18,-8 11,-10', 'none', W * 0.8) + `<path d="M-12,-34 Q0,-42 12,-34 Z" fill="#f4efe2" stroke="${TINTA}" stroke-width="2"/>`
          : encima('M-3,8 L-3,-46 L3,-46 L3,8 Z', TELAS.pardo, W * 0.8) + encima('M2,-44 Q22,-52 26,-36 Q22,-28 24,-20 Q10,-24 2,-26 Z', '#a4a9ab', W * 0.8);
      return `<g transform="translate(${f(mx)} ${f(my)}) rotate(${f(180 - bFrente.ang + P.arma * 0)})">${g}</g>`;
    };

    // --- Cabeza: de frente como hoy, con los rasgos corridos hacia el rival ---
    const crane = o.craneo ?? 0;
    const craneoD = [
      `M0,-40 C24,-40 38,-24 38,0 C38,24 22,40 0,40 C-22,40 -38,24 -38,0 C-38,-24 -24,-40 0,-40 Z`,
      `M-26,-38 L26,-38 Q38,-38 38,-26 L39,18 Q38,38 20,40 L-20,40 Q-38,38 -39,18 L-38,-26 Q-38,-38 -26,-38 Z`,
      `M0,-40 C18,-40 30,-28 32,-10 C36,10 38,26 24,36 Q0,46 -24,36 C-38,26 -36,10 -32,-10 C-30,-28 -18,-40 0,-40 Z`,
      `M0,-44 C22,-44 33,-26 33,-2 C33,26 20,42 0,42 C-20,42 -33,26 -33,-2 C-33,-26 -22,-44 0,-44 Z`,
    ][crane];
    const fx = 7; // los rasgos miran al rival
    const ojoTipo = o.ojos ?? 0;
    const ojo = (x, y) => {
      if (P.cara === 'dolor') return raya(`M${x - 7},${y - 2} L${x},${y + 2} L${x + 7},${y - 2}`, W);
      if (ojoTipo === 3) return `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="9" fill="#fbf6ec" stroke="${TINTA}" stroke-width="2"/><circle cx="${x + 2.5}" cy="${y + 1}" r="5" fill="${TINTA}"/><circle cx="${x + 1}" cy="${y - 1.5}" r="1.6" fill="#fff"/>`;
      const rx = ojoTipo === 1 ? 5.5 : 6.8, ry = ojoTipo === 1 ? 9.5 : 8;
      let g = `<ellipse cx="${x}" cy="${y}" rx="${rx + 1.2}" ry="${ry + 1.2}" fill="#efe4d0" fill-opacity="${(o.piel ?? 2) >= 5 ? 0.9 : 0}"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${TINTA}"/><circle cx="${x - 2}" cy="${y - 3}" r="2.1" fill="#fff"/>`;
      if (ojoTipo === 2 || P.cara === 'firme') g += `<path d="M${x - rx - 2},${y - (ojoTipo === 2 ? 1 : 3)} Q${x},${y - ry - 4} ${x + rx + 2},${y - (ojoTipo === 2 ? 1 : 5)} L${x + rx + 2},${y - ry - 3} L${x - rx - 2},${y - ry - 3} Z" fill="${piel}"/>` + raya(`M${x - rx - 1},${y - (ojoTipo === 2 ? 1 : 3)} Q${x},${y - (ojoTipo === 2 ? 4 : 6)} ${x + rx + 1},${y - (ojoTipo === 2 ? 1 : 5)}`, 2.2);
      return g;
    };
    const cejaTipo = o.cejas ?? 0;
    const ceja = (x, y, lado) => {
      const cp = pelo;
      if (cejaTipo === 1 || P.cara === 'firme' || P.cara === 'grito') return raya(`M${x - 8},${y - 3 * lado} L${x + 8},${y + 3 * lado}`, 5, cp);
      if (cejaTipo === 2) return raya(`M${x - 8},${y + 2} Q${x},${y - 6} ${x + 8},${y + 2}`, 4.5, cp);
      if (cejaTipo === 3) return raya(lado > 0 ? `M${x - 8},${y} L${x + 8},${y}` : `M${x - 8},${y - 2} Q${x},${y - 8} ${x + 8},${y - 3}`, 5, cp);
      return raya(`M${x - 8},${y} L${x + 8},${y}`, 5, cp);
    };
    const narizTipo = o.nariz ?? 0;
    const nx = fx + 2, ny = 12;
    const nariz = [
      raya(`M${nx - 2},${ny - 6} Q${nx + 6},${ny + 2} ${nx},${ny + 5}`, 2.6),
      `<ellipse cx="${nx + 1}" cy="${ny + 1}" rx="7.5" ry="6.5" fill="${oscuro(piel, 0.92)}" stroke="${TINTA}" stroke-width="2.4"/>`,
      `<path d="M${nx - 4},${ny - 12} Q${nx + 12},${ny - 4} ${nx + 6},${ny + 6} Q${nx},${ny + 8} ${nx - 4},${ny + 4}" fill="${oscuro(piel, 0.92)}" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/>`,
      `<path d="M${nx - 8},${ny + 4} Q${nx},${ny - 6} ${nx + 8},${ny + 4} Q${nx},${ny + 8} ${nx - 8},${ny + 4} Z" fill="${oscuro(piel, 0.92)}" stroke="${TINTA}" stroke-width="2.4"/>`,
    ][narizTipo];
    const bocaTipo = o.boca ?? 0;
    const by = 26;
    let boca;
    if (P.cara === 'grito') boca = `<path d="M${fx - 9},${by - 4} Q${fx + 1},${by - 7} ${fx + 11},${by - 4} Q${fx + 9},${by + 9} ${fx + 1},${by + 9} Q${fx - 8},${by + 8} ${fx - 9},${by - 4} Z" fill="#5c1f1f" stroke="${TINTA}" stroke-width="2.4"/><path d="M${fx - 7},${by - 4} L${fx + 9},${by - 4} L${fx + 8},${by - 1} L${fx - 6},${by - 1} Z" fill="#fff"/>`;
    else if (P.cara === 'dolor') boca = raya(`M${fx - 9},${by + 2} q4,-5 8,0 t8,0`, 2.8);
    else boca = [
      raya(`M${fx - 9},${by} Q${fx},${by + 6} ${fx + 10},${by - 3}`, 2.8),
      raya(`M${fx - 8},${by + 1} L${fx + 9},${by}`, 2.8),
      `<rect x="${fx - 9}" y="${by - 4}" width="18" height="8" rx="2" fill="#fbf6ec" stroke="${TINTA}" stroke-width="2.2"/>` + raya(`M${fx - 3},${by - 4} v8 M${fx + 3},${by - 4} v8`, 1.2),
      `<path d="M${fx - 9},${by - 2} Q${fx},${by + 8} ${fx + 10},${by - 3} Z" fill="#5c1f1f" stroke="${TINTA}" stroke-width="2.2" stroke-linejoin="round"/><rect x="${fx - 4}" y="${by - 2}" width="4" height="4" fill="#fbf6ec"/><rect x="${fx + 2}" y="${by - 2.5}" width="4" height="4" fill="#fbf6ec"/>`,
    ][bocaTipo];
    const barbaTipo = mujer ? 0 : (o.barba ?? 0);
    const barba = [
      '',
      encima(`M${fx - 4},${by + 6} Q${fx + 2},${by + 4} ${fx + 6},${by + 6} L${fx + 4},${by + 20} Q${fx + 1},${by + 23} ${fx - 2},${by + 20} Z`, pelo, 2.4),
      encima(`M${fx - 14},${by - 5} Q${fx},${by - 12} ${fx + 15},${by - 5} Q${fx + 12},${by + 1} ${fx + 4},${by - 3} Q${fx},${by} ${fx - 4},${by - 3} Q${fx - 11},${by + 1} ${fx - 14},${by - 5} Z`, pelo, 2.4),
      `<path d="M-30,6 Q-30,40 0,42 Q30,40 32,6 Q26,30 ${fx},32 Q-22,30 -30,6 Z" fill="${pelo}" fill-opacity=".85"/>`,
      encima(`M-32,0 Q-34,44 0,48 Q34,44 34,0 Q28,20 ${fx + 10},${by + 2} Q${fx},${by - 6} ${fx - 10},${by + 2} Q-26,20 -32,0 Z`, pelo, 2.6),
      encima(`M-32,0 Q-34,40 -14,58 Q0,72 14,58 Q34,40 34,0 Q28,20 ${fx + 10},${by + 2} Q${fx},${by - 6} ${fx - 10},${by + 2} Q-26,20 -32,0 Z`, pelo, 2.6),
    ][barbaTipo];
    const peloTipo = o.pelo ?? 0;
    let tras = '', delante = '';
    if (peloTipo === 0) delante = encima('M-38,2 Q-42,-40 0,-44 Q40,-42 38,0 Q34,-18 22,-24 Q8,-18 -6,-24 Q-24,-20 -32,-8 Z', pelo, 2.8);
    if (peloTipo === 1) { tras = encima('M-40,-10 Q-48,40 -36,66 L36,66 Q48,40 40,-10 Z', pelo, 2.8); delante = encima('M-38,10 Q-44,-42 0,-46 Q44,-42 38,10 Q32,-16 14,-22 Q0,-14 -14,-22 Q-30,-16 -38,10 Z', pelo, 2.8); }
    if (peloTipo === 2) delante = encima('M-10,-36 Q-12,-62 2,-66 Q16,-62 12,-36 Z', pelo, 2.8) + `<path d="M-36,-6 Q-34,-30 -20,-36 L-24,-8 Z M36,-6 Q34,-30 20,-36 L24,-8 Z" fill="${pelo}" fill-opacity=".8"/>`;
    if (peloTipo === 3) { tras = encima('M26,-24 Q58,-30 56,4 Q54,28 44,40 Q46,10 30,-6 Z', pelo, 2.8); delante = encima('M-38,4 Q-42,-42 0,-44 Q42,-42 38,4 Q30,-22 0,-24 Q-30,-22 -38,4 Z', pelo, 2.8); }
    if (peloTipo === 4) delante = `<path d="M-37,8 Q-38,-14 -30,-20 L-26,4 Z M37,8 Q38,-14 30,-20 L26,4 Z" fill="${pelo}" stroke="${TINTA}" stroke-width="2.2"/>` + `<path d="M-12,-34 Q0,-40 14,-34" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="4" stroke-linecap="round"/>`;
    if (peloTipo === 5) delante = encima('M-40,4 Q-50,-20 -36,-34 Q-36,-50 -16,-48 Q-6,-58 8,-50 Q24,-56 32,-42 Q48,-36 42,-14 Q48,2 38,6 Q32,-16 16,-22 Q0,-16 -14,-22 Q-30,-16 -40,4 Z', pelo, 2.8);
    if (mujer && peloTipo !== 1 && peloTipo !== 3) tras += encima('M-26,-30 Q-50,-30 -50,4 Q-52,30 -40,44 Q-40,14 -30,-4 Z', pelo, 2.8);
    const marcaTipo = o.marca ?? 0;
    const marca = [
      '',
      raya(`M${fx + 16},-14 L${fx + 22},6 M${fx + 15},-6 l8,-2`, 2.4, oscuro(piel, 0.55)),
      encima(`M${fx + 4},-4 a9,9 0 1,0 18,0 a9,9 0 1,0 -18,0 Z`, TINTA, 1) + raya('M-36,-20 L42,2', 2.4),
      encima('M-39,-22 Q0,-30 39,-22 L39,-12 Q0,-20 -39,-12 Z', TELAS.almagre, 2.2),
    ][marcaTipo];
    const orejas = `<path d="M-34,-6 Q-46,-8 -45,6 Q-44,18 -32,14 Z M34,-6 Q46,-8 45,6 Q44,18 32,14 Z" fill="${piel}" stroke="${TINTA}" stroke-width="${W}" stroke-linejoin="round"/>`;
    const caraG = ojo(-12 + fx, 0) + ojo(14 + fx, 0) + ceja(-12 + fx, -15, -1) + ceja(14 + fx, -15, 1) + barba + boca + nariz + marca;
    const capuchaTras = A.capucha && P.cara ? '' : '';
    const cabeza = `<g transform="translate(${cx + 2} ${60}) rotate(${P.cab} 0 40)">${tras}${orejas}` +
      `<path d="${craneoD}" fill="${piel}" stroke="${TINTA}" stroke-width="${W}"/><path d="${craneoD}" fill="${TINTA}" fill-opacity=".1" clip-path="url(#k${id})"/>` +
      delante + caraG + capuchaTras + '</g>';
    const cuello = grupo([{ d: tramo([cx + 2, 94], [cx + 1, 108], 16, 18), c: piel }], id);

    const defs = `<defs><clipPath id="s${id}"><path d="M-100,-100 L96,-100 L80,400 L-100,400 Z"/></clipPath>` +
      `<clipPath id="k${id}"><path d="M-60,-60 L-14,-60 L-24,60 L-60,60 Z"/></clipPath></defs>`;
    const brazoAtrasDelante = P.atras[1] > 150 || P.atras[1] < -150 || (P.atras[0] > 20 && P.atras[1] > 120);
    const superior = `<g transform="translate(${P.dxPecho} 0) rotate(${P.pecho} ${cx} ${faja})">` +
      (brazoAtrasDelante ? '' : bAtras.svg) + pecho + hombros + cinto + cuello + cabeza + (brazoAtrasDelante ? bAtras.svg : '') +
      bFrente.svg + arma() + '</g>';
    const inferior = `<g transform="rotate(${P.cad} ${cx} ${cadY})">${faldon}${bolsas}</g>`;
    const sombra = `<ellipse cx="102" cy="248" rx="${44 + ww}" ry="6" fill="${TINTA}" fill-opacity=".16"/>`;
    const cuerpo = sombra + piernas + inferior + superior;
    return defs + `<g transform="translate(100 248) scale(${C.ancho} ${C.alto}) translate(-100 -248)">${cuerpo}</g>`;
  };

  window.pintarPeleones4 = function (raiz) {
    (raiz || document).querySelectorAll('[data-p4]').forEach((el) => {
      const o = JSON.parse(el.dataset.p4);
      window.JUNTAS_VIEJAS = !!o.viejo;
      el.innerHTML = `<svg viewBox="-10 0 220 262" role="img" aria-label="${o.nombre || 'peleón'}" style="width:100%;height:100%;overflow:visible"><g${o.espejo ? ' transform="translate(200 0) scale(-1 1)"' : ''}>${window.peleon4(o)}</g></svg>`;
      window.JUNTAS_VIEJAS = false;
    });
  };
  document.addEventListener('DOMContentLoaded', () => window.pintarPeleones4());
})();
