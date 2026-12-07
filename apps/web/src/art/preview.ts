/**
 * Genera hojas de contacto del arte en SVG para poder mirarlas.
 * Herramienta de desarrollo: `pnpm --filter @camorra/web art`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createBrute, getWeapon, WEAPONS, type Appearance } from '@camorra/engine';
import { ESCENARIOS } from './escenarios.js';
import { ICONOS, iconoSvg } from './iconos.js';
import {
  botaEspejada,
  capaDe,
  estaTumbado,
  hombrosGirados,
  colorOf,
  COLORES_MASCOTA,
  formasMascota,
  GROSOR,
  MANO,
  MASCOTAS,
  PALETA,
  PIELES_RETIRADAS,
  lookFrom,
  EXPRESIONES,
  montarCabeza,
  pasoDeGiro,
  type Expresion,
  type Rasgos,
  PUNO,
  TRAZO,
  weaponShapes,
  profundidad,
  type Look,
  type PartName,
  type Shape,
  type ArmaVista,
  ATUENDOS,
} from './parts.js';
import {
  animacion,
  ANIMATIONS,
  COMBATE,
  REST,
  VICTORIAS,
  type AnimName,
  type Frame,
  type Variante,
} from './poses.js';

const shapesToSvg = (shapes: Shape[], colors: Look['colors']): string =>
  shapes
    .map(
      (s) =>
        `<path d="${s.d}" fill="${s.trazo === undefined ? colorOf(s.fill, colors) : 'none'}"` +
        (s.stroke === false
          ? ' stroke="none"'
          : ` stroke="${s.trazo === undefined ? TRAZO : colorOf(s.fill, colors)}"` +
            ` stroke-width="${s.trazo ?? GROSOR}" stroke-linejoin="round" stroke-linecap="round"`) +
        '/>',
    )
    .join('');

/** Lo que el giro del torso corre en x el hombro de un brazo (0 para lo demas). */
function hombroCorrido(look: Look, part: PartName, giro: number): number {
  if (part !== 'armFront' && part !== 'armBack') return 0;
  const en = (name: PartName) => look.rig.find((p) => p.name === name)?.at[0] ?? 0;
  const corrido = hombrosGirados(en('armFront'), en('armBack'), giro);
  return part === 'armFront' ? corrido.delante : corrido.atras;
}

/** Dibuja el rig en una pose concreta. */
function figure(name: string, frame: Frame, weapon?: ArmaVista, cara?: Expresion): string {
  const peleon = createBrute(name);
  return figuraDe(lookFrom(peleon.appearance, peleon.slug), frame, weapon, cara);
}

/** Lo mismo que `figure`, con un `Look` ya montado (una apariencia a mano). */
function figuraDe(
  look: Look,
  frame: Frame,
  weapon?: ArmaVista,
  cara: Expresion = 'neutral',
): string {
  const arma = weapon === undefined ? [] : weaponShapes(weapon);

  const render = (part: PartName): string => {
    const spec = look.rig.find((p) => p.name === part);
    if (spec === undefined) return '';
    const pose = { ...REST.parts[part], ...frame.parts[part] };
    // Como en `colocarHombros` (pixiRig.ts): el giro del torso lleva los hombros.
    const x = spec.at[0] + (pose.x ?? 0) + hombroCorrido(look, part, frame.parts.torso?.giro ?? 0);
    const y = spec.at[1] + (pose.y ?? 0);
    // La misma profundidad que `pixiRig.ts`: la forma propia de una parte va a
    // su altura de Z_ORDER entre sus hijos, y cada hijo a la de `capaDe`, que
    // mueve los brazos de capa con el giro del torso (enroscado, el de atras
    // pasa por detras del torso).
    // La cabeza gira con el torso: el paso lo da la pose del torso.
    const pasoTorso = pasoDeGiro(frame.parts.torso?.giro ?? REST.parts.torso?.giro ?? 0);
    // Tumbado, a un cuarto (`Look.cuarto`), como en el rig.
    const cabeza = estaTumbado(frame.parts.hips?.tumbado ?? 0)
      ? look.cuarto
      : look.cabezas[pasoTorso];
    const propias =
      part === 'torso'
        ? look.torsos[pasoDeGiro(pose.giro ?? 0)]
        : part === 'head' && cabeza !== undefined
          ? [...cabeza.debajo, ...cabeza.caras[cara], ...cabeza.encima]
          : look.parts[part];
    const capas = [
      ...(propias === undefined
        ? []
        : [{ z: profundidad(part), svg: shapesToSvg(propias, look.colors) }]),
      ...look.rig
        .filter((p) => p.parent === part)
        .map((h) => ({
          z: capaDe(h.name, frame.parts.torso?.giro ?? 0, frame.parts.hips?.tumbado ?? 0),
          svg: render(h.name),
        })),
    ].sort((a, b) => a.z - b.z);
    return (
      `<g transform="translate(${x} ${y}) rotate(${((pose.rot ?? 0) * 180) / Math.PI})${botaEspejada(part, frame.parts.hips?.tumbado ?? 0) ? ' scale(-1 1)' : ''}">` +
      capas.map((c) => c.svg).join('') +
      (part === 'forearmFront'
        ? `<g transform="translate(0 16) rotate(${((MANO + (pose.muneca ?? 0)) * 180) / Math.PI})"><g transform="translate(${-(pose.empuna ?? 0)} 0)">${shapesToSvg(arma, look.colors)}</g>${shapesToSvg(PUNO, look.colors)}</g>`
        : '') +
      '</g>'
    );
  };

  return render('hips');
}

function sheet(file: string, celdas: { label: string; body: string }[], porFila = 6): void {
  const ancho = 150;
  const alto = 175;
  const filas = Math.ceil(celdas.length / porFila);
  const cuerpo = celdas
    .map((c, i) => {
      const cx = (i % porFila) * ancho + ancho / 2;
      const cy = Math.floor(i / porFila) * alto + 140;
      return (
        `<g transform="translate(${cx} ${cy})">${c.body}</g>` +
        `<text x="${cx}" y="${cy + 22}" text-anchor="middle" font-family="monospace" font-size="11" fill="#444">${c.label}</text>`
      );
    })
    .join('');
  writeFileSync(
    file,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${porFila * ancho}" height="${filas * alto}" viewBox="0 0 ${porFila * ancho} ${filas * alto}"><rect width="100%" height="100%" fill="#f6f6f4"/>${cuerpo}</svg>`,
  );
}

/**
 * Los keyframes son acumulativos: cada uno solo lista lo que cambia. Para verlos
 * hay que apilarlos hasta el frame elegido, o salen poses a medias.
 */
function peakFrame(anim: AnimName): Frame {
  const frames = ANIMATIONS[anim].frames;
  let mejor: Frame = { t: 0, parts: {} };
  let acumulado: Frame['parts'] = {};
  let maximo = -1;

  for (const frame of frames) {
    acumulado = { ...acumulado };
    for (const [part, pose] of Object.entries(frame.parts)) {
      acumulado[part as PartName] = { ...acumulado[part as PartName], ...pose };
    }
    // El frame mas expresivo es el de mayor rotacion acumulada.
    const fuerza = Object.values(acumulado).reduce((sum, p) => sum + Math.abs(p?.rot ?? 0), 0);
    if (fuerza > maximo) {
      maximo = fuerza;
      mejor = { t: frame.t, parts: acumulado };
    }
  }
  return mejor;
}

const salida = process.argv[2] ?? '.';

// 1. Variedad: doce nombres distintos, tal como salen del hash.
const nombres = [
  'Chirlo de la Cava',
  'Huaso del Arrabal',
  'Pelon el Jaque',
  'Bravo de Poniente',
  'Zurdo de la Sierpe',
  'Lolo de Santa Cruz',
  'Terco el Gallo',
  'Pillo de la Cava',
  'Jaque de Poniente',
  'Rufo el Choro',
  'Cana de la Sierpe',
  'Tizon del Arrabal',
];
sheet(
  `${salida}/variedad.svg`,
  nombres.map((n) => ({ label: n.split(' ')[0] ?? n, body: figure(n, REST) })),
);

// 1b. Atuendos: cada uno en las tres complexiones de hombre y de mujer, de
// frente y en guardia (el torso girado es donde se tuercen las piezas de dentro).
{
  const base = createBrute('Chirlo de la Cava');
  const celdas: { label: string; body: string }[] = [];
  for (const [outfit, atuendo] of ATUENDOS.entries()) {
    for (const pose of [REST, COMBATE]) {
      for (const gender of ['male', 'female'] as const) {
        for (let body = 0; body < 3; body++) {
          const look = lookFrom(
            { ...base.appearance, body, gender, outfit, clothColor: outfit + body, hair: body },
            base.slug,
          );
          const etiqueta = pose === REST ? atuendo.nombre : 'guardia';
          celdas.push({
            label: `${etiqueta} ${gender === 'male' ? 'h' : 'm'}${body}`,
            body: figuraDe(look, pose),
          });
        }
      }
    }
  }
  sheet(`${salida}/atuendos.svg`, celdas, 6);
}

// 2. Las doce animaciones, en su frame mas expresivo.
const anims = Object.keys(ANIMATIONS) as AnimName[];
// Sobre la guardia de combate, que es de donde salen (lo que el frame no dice, sigue en guardia).
const enCombate = (frame: Frame): Frame => {
  const parts: Frame['parts'] = { ...COMBATE.parts };
  for (const [part, pose] of Object.entries(frame.parts) as [
    PartName,
    Frame['parts'][PartName],
  ][]) {
    parts[part] = { ...parts[part], ...pose };
  }
  return { ...frame, parts };
};
sheet(`${salida}/poses.svg`, [
  { label: 'guardia', body: figure('Chirlo de la Cava', COMBATE) },
  ...anims.map((anim) => ({
    label: anim,
    body: figure('Chirlo de la Cava', enCombate(peakFrame(anim))),
  })),
]);

// 2b. Golpes seguidos, frame a frame: que hace cada brazo en un combo. Cada
// animacion parte de donde dejo la anterior, como en el combate.
{
  type Estado = Frame['parts'];
  const tras = (estado: Estado, frame: Frame): Estado => {
    const out: Estado = { ...estado };
    for (const [part, pose] of Object.entries(frame.parts)) {
      out[part as PartName] = { ...out[part as PartName], ...pose };
    }
    return out;
  };
  /** Los frames de una animacion que mueven algo, ya apilados sobre `desde`. */
  const chirlo = createBrute('Chirlo de la Cava');
  const rig = lookFrom(chirlo.appearance, chirlo.slug).rig;
  const hombro = (name: PartName) => {
    const at = rig.find((j) => j.name === name)?.at ?? [0, 0];
    return { x: at[0], y: at[1] };
  };
  const hombros = { delante: hombro('armFront'), atras: hombro('armBack') };
  const recorrer = (desde: Estado, anim: AnimName, variante: Variante, etiqueta: string) => {
    const celdas: { label: string; estado: Estado }[] = [];
    let estado = desde;
    const { frames, contacto } = animacion(anim, { ...variante, hombros });
    for (const frame of frames) {
      if (Object.keys(frame.parts).length === 0) continue;
      estado = tras(estado, frame);
      const que =
        frame.t === 0
          ? 'parte'
          : frame.t === contacto
            ? 'pega'
            : frame.t === 1
              ? 'vuelve'
              : contacto === undefined
                ? `t ${frame.t}`
                : frame.t > contacto
                  ? 'aguanta'
                  : 'carga';
      celdas.push({ label: `${etiqueta} ${que}`, estado });
    }
    return celdas;
  };
  /** Un combo: cada golpe arranca en el contacto del anterior, sin su vuelta. */
  const combo = (golpes: [AnimName, Variante, string][], arma?: string) => {
    const celdas: { label: string; estado: Estado }[] = [];
    let estado: Estado = COMBATE.parts;
    for (const [i, [anim, variante, etiqueta]] of golpes.entries()) {
      const pasos = recorrer(estado, anim, { ...variante, arma }, etiqueta);
      const ultimo = i === golpes.length - 1;
      const hasta = pasos.findIndex((p) => p.label.endsWith('pega'));
      celdas.push(...(ultimo ? pasos : pasos.slice(0, hasta + 1)));
      estado = pasos[hasta]?.estado ?? estado;
    }
    return celdas;
  };
  const filas: { celdas: { label: string; estado: Estado }[]; arma?: string }[] = [
    {
      celdas: combo([
        ['attackRapida', {}, '1'],
        ['attackCruzado', { encadena: true }, '2'],
        ['attackRapida', { encadena: true, remata: true }, '3'],
      ]),
    },
    {
      arma: 'chaira',
      celdas: combo([
        ['attackRapida', {}, '1'],
        ['attackRapida', { encadena: true }, '2'],
        ['attackRapida', { encadena: true, remata: true }, '3'],
      ]),
    },
    // Las de cuerpo entero: dos a dos manos y dos con una (ver `A_DOS_MANOS`).
    ...['tranca', 'banqueta', 'chuzo', 'verduguillo'].map((arma) => {
      const anim = getWeapon(arma).category === 'pesada' ? 'attackPesada' : 'attackLarga';
      return {
        arma,
        celdas: combo(
          [
            [anim, {}, '1'],
            [anim, { encadena: true, remata: true }, '2'],
          ],
          arma,
        ),
      };
    }),
    { celdas: recorrer(COMBATE.parts, 'block', {}, 'para') },
    { celdas: recorrer(COMBATE.parts, 'hit', {}, 'encaja') },
    // Las victorias, con el cuchillo en la mano: el arma tiene que verse.
    ...VICTORIAS.map((v) => ({ arma: 'chaira', celdas: recorrer(COMBATE.parts, v, {}, v) })),
  ];
  const porFila = Math.max(...filas.map((f) => f.celdas.length));
  sheet(
    `${salida}/golpes.svg`,
    filas.flatMap(({ celdas, arma }) => {
      const w = arma === undefined ? undefined : WEAPONS.find((x) => x.id === arma);
      const relleno = Array.from({ length: porFila - celdas.length }, () => ({
        label: '',
        body: '',
      }));
      return [
        ...celdas.map((c) => ({
          label: c.label,
          body: figure(
            'Chirlo de la Cava',
            { t: 0, parts: c.estado },
            w === undefined ? undefined : { id: w.id, category: w.category, reach: w.reach },
          ),
        })),
        ...relleno,
      ];
    }),
    porFila,
  );
}

// 3. Todas las armas del catalogo en la mano.
sheet(
  `${salida}/armas.svg`,
  WEAPONS.map((w) => ({
    label: w.id,
    body: figure('Zurdo de la Sierpe', REST, { id: w.id, category: w.category, reach: w.reach }),
  })),
  5,
);

// 4. Las tres mascotas.
sheet(
  `${salida}/bichos.svg`,
  Object.keys(MASCOTAS).map((id) => ({
    label: id,
    // A su tamano de escena: la hoja tiene que enseñar que el jabali es el grande.
    body: shapesToSvg(formasMascota(id), COLORES_MASCOTA),
  })),
  3,
);

// 5. Caras: las piezas nuevas, variando una cosa cada vez.
const cara = (campos: Partial<Appearance>, label: string) => {
  const look = lookFrom(
    {
      body: 0,
      head: 0,
      hair: 0,
      skinColor: 1,
      hairColor: 1,
      clothColor: 0,
      brow: 0,
      mouth: 0,
      beard: 0,
      mark: 0,
      ...campos,
    },
    'hoja',
  );
  return {
    label,
    body: `<g transform="translate(0 40) scale(1.7)">${shapesToSvg(look.parts.head ?? [], look.colors)}</g>`,
  };
};

const caras = [
  ...[0, 1, 2, 3].map((brow) => cara({ brow }, `ceja ${brow}`)),
  ...[0, 1, 2, 3].map((mouth) => cara({ mouth }, `boca ${mouth}`)),
  ...[0, 1, 2, 3, 4, 5].map((beard) => cara({ beard }, `barba ${beard}`)),
  ...[0, 3, 4, 5].map((mark) => cara({ mark }, `marca ${mark}`)),
  ...[0, 1, 2, 3].map((head) => cara({ head, beard: 5, mark: 3 }, `craneo ${head}`)),
  ...[0, 1, 2, 3, 4, 5].map((hair) => cara({ hair, beard: 3 }, `pelo ${hair}`)),
];

const POR_FILA = 6;
writeFileSync(
  `${salida}/caras.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="${POR_FILA * 130}" height="${Math.ceil(caras.length / POR_FILA) * 150}" viewBox="0 0 ${POR_FILA * 130} ${Math.ceil(caras.length / POR_FILA) * 150}"><rect width="100%" height="100%" fill="#f6f6f4"/>` +
    caras
      .map((c, i) => {
        const cx = (i % POR_FILA) * 130 + 65;
        const cy = Math.floor(i / POR_FILA) * 150 + 60;
        return (
          `<g transform="translate(${cx} ${cy})">${c.body}</g>` +
          `<text x="${cx}" y="${cy + 74}" text-anchor="middle" font-family="monospace" font-size="10" fill="#444">${c.label}</text>`
        );
      })
      .join('') +
    '</svg>',
);

const colorHojaCaras: Look['colors'] = {
  piel: PALETA.piel[1],
  pelo: PALETA.pelo[2],
  ropa: PALETA.ropa[0],
  ropa2: PALETA.ropa[1],
};

// 5a. Expresiones: cada gesto sobre varias caras, con parche y bigote incluidos,
// que son lo que mas se pisa con los ojos y la boca.
{
  const muestras: { rasgos: Rasgos; label: string }[] = [
    { rasgos: { head: 0, hair: 0, beard: 0, brow: 0, mouth: 0, mark: 0 }, label: 'lisa' },
    { rasgos: { head: 1, hair: 3, beard: 2, brow: 1, mouth: 3, mark: 4 }, label: 'parche' },
    { rasgos: { head: 2, hair: 1, beard: 5, brow: 2, mouth: 1, mark: 5 }, label: 'barba' },
    { rasgos: { head: 3, hair: 2, beard: 4, brow: 3, mouth: 2, mark: 3 }, label: 'chirlo' },
  ];
  const ancho = 110;
  const alto = 130;
  const celdas = muestras.flatMap(({ rasgos, label }) =>
    EXPRESIONES.map((e) => ({
      label: `${label} ${e}`,
      body: `<g transform="translate(0 40) scale(1.6)">${shapesToSvg(montarCabeza(rasgos, undefined, e), colorHojaCaras)}</g>`,
    })),
  );
  const porFila = EXPRESIONES.length;
  writeFileSync(
    `${salida}/expresiones.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${porFila * ancho}" height="${muestras.length * alto}" viewBox="0 0 ${porFila * ancho} ${muestras.length * alto}"><rect width="100%" height="100%" fill="#f6f6f4"/>` +
      celdas
        .map((c, i) => {
          const cx = (i % porFila) * ancho + ancho / 2;
          const cy = Math.floor(i / porFila) * alto + 75;
          return (
            `<g transform="translate(${cx} ${cy})">${c.body}</g>` +
            `<text x="${cx}" y="${cy + 50}" text-anchor="middle" font-family="monospace" font-size="10" fill="#444">${c.label}</text>`
          );
        })
        .join('') +
      '</svg>',
  );
}

// 5b. Cabezas: cada pelo sobre las cuatro mandibulas, y con dos sombreros de
// prueba. Los sombreros son un galibo, no arte del juego: comprueban que la
// calota comun deja sitio a uno sin que el pelo se salga por debajo del ala.
const GALIBOS: Record<string, Shape[]> = {
  boina: [
    { d: 'M -20 -31 Q -24 -47 0 -49 Q 25 -48 21 -32 Q 0 -35 -20 -31 Z', fill: 'oscuro' },
    { d: 'M -1 -49 L 0 -53 L 1.5 -49', fill: 'oscuro', trazo: 2.4 },
  ],
  ala: [
    { d: 'M -14 -33 L -12.5 -50 Q 0 -54 12.5 -50 L 14 -33 Z', fill: 'cuero' },
    { d: 'M -14 -38 L 14 -38 L 14 -34 L -14 -34 Z', fill: 'oscuro', stroke: false },
    { d: 'M -27 -32 Q 0 -38 27 -32 Q 0 -29 -27 -32 Z', fill: 'cuero' },
  ],
};
const colorHoja: Look['colors'] = {
  piel: PALETA.piel[1],
  pelo: PALETA.pelo[1],
  ropa: PALETA.ropa[0],
  ropa2: PALETA.ropa[1],
};
const cabezas: { label: string; body: string }[] = [];
for (const gender of [undefined, 'female'] as const) {
  for (const sombrero of [undefined, 'boina', 'ala'] as const) {
    for (let hair = 0; hair < 6; hair++) {
      for (let head = 0; head < 4; head++) {
        const rasgos: Rasgos = {
          head,
          hair,
          beard: head === 3 ? 5 : head,
          brow: head,
          mouth: hair % 4,
          mark: head === 0 ? 3 : 0,
          gender,
        };
        const formas = montarCabeza(rasgos, sombrero === undefined ? undefined : GALIBOS[sombrero]);
        cabezas.push({
          label: `${gender === undefined ? 'p' : 'm'}${hair} c${head}${sombrero === undefined ? '' : ' ' + sombrero}`,
          body: `<g transform="translate(0 40) scale(1.6)">${shapesToSvg(formas, colorHoja)}</g>`,
        });
      }
    }
  }
}
{
  const porFila = 8;
  // Alto de fila 175: la trenza y la melena bajan hasta y=24 y pisaban el rotulo.
  const filas = Math.ceil(cabezas.length / porFila);
  writeFileSync(
    `${salida}/cabezas.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${porFila * 110}" height="${filas * 175}" viewBox="0 0 ${porFila * 110} ${filas * 175}"><rect width="100%" height="100%" fill="#f6f6f4"/>` +
      cabezas
        .map((c, i) => {
          const cx = (i % porFila) * 110 + 55;
          const cy = Math.floor(i / porFila) * 175 + 75;
          return (
            `<g transform="translate(${cx} ${cy})">${c.body}</g>` +
            `<text x="${cx}" y="${cy + 92}" text-anchor="middle" font-family="monospace" font-size="10" fill="#444">${c.label}</text>`
          );
        })
        .join('') +
      '</svg>',
  );
}

// 5b'. Pieles: cada tono de piel con los seis colores de pelo (cejas, barba y
// gestos encima), y de cuerpo entero en guardia. Es donde se ve si los rasgos
// se leen en las pieles oscuras.
{
  const filas = PALETA.piel.length;
  const celdas: { label: string; body: string }[] = [];
  for (let skinColor = 0; skinColor < filas; skinColor++) {
    // Una retirada se pinta como otra: la hoja la repetiria.
    if (PIELES_RETIRADAS[skinColor] !== undefined) continue;
    const caraDe = (hairColor: number, rasgos: Rasgos, gesto: Expresion, gender?: 'female') => {
      const l = lookFrom(
        { body: 0, clothColor: 1, ...rasgos, skinColor, hairColor, gender },
        'pieles',
      );
      const formas = [...l.cabeza.debajo, ...l.cabeza.caras[gesto], ...l.cabeza.encima];
      return `<g transform="translate(0 -40) scale(1.7)">${shapesToSvg(formas, l.colors)}</g>`;
    };
    const gestos: Expresion[] = ['neutral', 'esfuerzo', 'dolor'];
    for (let hairColor = 0; hairColor < PALETA.pelo.length; hairColor++) {
      const rasgos: Rasgos = {
        head: hairColor % 4,
        hair: hairColor,
        beard: hairColor % 6,
        brow: hairColor % 4,
        mouth: hairColor % 4,
        mark: 0,
      };
      const gesto = gestos[hairColor % gestos.length] ?? 'neutral';
      celdas.push({
        label: `piel ${skinColor} pelo ${hairColor}`,
        body: caraDe(hairColor, rasgos, gesto, hairColor === 5 ? 'female' : undefined),
      });
    }
    const entero = lookFrom(
      {
        body: skinColor % 3,
        head: 0,
        hair: 2,
        skinColor,
        hairColor: 0,
        clothColor: 6,
        brow: 1,
        mouth: 1,
        beard: 0,
        mark: 0,
      },
      'pieles',
    );
    celdas.push({ label: `piel ${skinColor} guardia`, body: figuraDe(entero, COMBATE) });
  }
  sheet(`${salida}/pieles.svg`, celdas, 7);
}

// 5c. Luchadoras: los seis peinados sobre las cuatro cabezas, de cuerpo entero
// en las tres complexiones, y los siete gestos sin marca, con chirlo y con
// parche (las dos marcas que se pisan con las pestanas).
{
  const base: Appearance = {
    body: 0,
    head: 0,
    hair: 0,
    skinColor: 1,
    hairColor: 2,
    clothColor: 0,
    brow: 0,
    mouth: 0,
    beard: 3,
    mark: 0,
    gender: 'female',
  };
  const look = (campos: Partial<Appearance>) => lookFrom({ ...base, ...campos }, 'luchadora');
  const cabeza = (campos: Partial<Appearance>, expresion: Expresion = 'neutral') => {
    const l = look(campos);
    const formas = [...l.cabeza.debajo, ...l.cabeza.caras[expresion], ...l.cabeza.encima];
    return `<g transform="translate(0 -40) scale(1.7)">${shapesToSvg(formas, l.colors)}</g>`;
  };
  // Siete por fila, una por gesto; las filas mas cortas se rellenan.
  const hueco = (n: number) => Array.from({ length: n }, () => ({ label: '', body: '' }));
  const celdas: { label: string; body: string }[] = [];
  for (let hair = 0; hair < 6; hair++) {
    for (let head = 0; head < 4; head++) {
      celdas.push({ label: `m${hair} c${head}`, body: cabeza({ hair, head, brow: head }) });
    }
    celdas.push(...hueco(3));
  }
  const complexiones = ['enjuta', 'recia', 'media'];
  for (let body = 0; body < 3; body++) {
    for (let hair = 0; hair < 6; hair++) {
      celdas.push({
        label: `m${hair} ${complexiones[body] ?? body}`,
        body: figuraDe(look({ hair, body, head: hair % 4, clothColor: hair }), REST),
      });
    }
    celdas.push(...hueco(1));
  }
  const muestras: { campos: Partial<Appearance>; label: string }[] = [
    { campos: { hair: 3, mark: 0, brow: 0 }, label: 'lisa' },
    { campos: { hair: 1, mark: 3, brow: 2, head: 2 }, label: 'chirlo' },
    { campos: { hair: 4, mark: 4, brow: 1, head: 1, mouth: 2 }, label: 'parche' },
  ];
  for (const { campos, label } of muestras) {
    for (const e of EXPRESIONES) celdas.push({ label: `${label} ${e}`, body: cabeza(campos, e) });
  }
  sheet(`${salida}/luchadoras.svg`, celdas, EXPRESIONES.length);
}

// 6. Escenarios, a tamano real del lienzo, con los peleones donde se plantan
// (540 y 900, pies en 357, a la escala del combate) y el emblema de su medalla.
const peleonMuestra = figure('Chirlo de la Cava', REST, { category: 'pesada', reach: 2 });
const rutas = (
  piezas: readonly {
    d: string;
    color: string;
    trazo?: { color: string; grosor: number };
    alfa?: number;
  }[],
) =>
  piezas
    .map(
      (pz) =>
        `<path d="${pz.d}" fill="${pz.color}"${pz.alfa === undefined ? '' : ` opacity="${pz.alfa}"`}${
          pz.trazo === undefined
            ? ''
            : ` stroke="${pz.trazo.color}" stroke-width="${pz.trazo.grosor}" stroke-linecap="round" stroke-linejoin="round"`
        }/>`,
    )
    .join('');
writeFileSync(
  `${salida}/escenarios.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="${ESCENARIOS.length * 452}" viewBox="0 0 1440 ${ESCENARIOS.length * 452}">` +
    ESCENARIOS.map((esc, i) => {
      const y = i * 452;
      return (
        `<g transform="translate(0 ${y})">${rutas(esc.piezas)}` +
        `<g transform="translate(540 357) scale(1.75)">${peleonMuestra}</g>` +
        `<g transform="translate(900 357) scale(-1.75 1.75)">${peleonMuestra}</g>` +
        `<circle cx="720" cy="48" r="34" fill="#e2d3b6" stroke="#241f1c" stroke-width="4"/>` +
        `<g transform="translate(700 28) scale(0.625)">${rutas(esc.emblema)}</g>` +
        `<text x="720" y="104" text-anchor="middle" font-family="serif" font-weight="bold" font-size="26" fill="#241f1c">${esc.nombre}</text></g>`
      );
    }).join('') +
    '</svg>',
);

// 7. Imagen para compartir (Open Graph). Se rasteriza una vez y se versiona.
/**
 * La pose de un peleon en un frame de una animacion, como en el combate: los
 * frames apilados sobre la guardia, con los hombros de su rig.
 */
const momento = (anim: AnimName, hasta: number, nombre: string, arma?: string): Frame => {
  const rig = lookFrom(createBrute(nombre).appearance, createBrute(nombre).slug).rig;
  const hombro = (name: PartName) => {
    const at = rig.find((j) => j.name === name)?.at ?? [0, 0];
    return { x: at[0], y: at[1] };
  };
  const { frames } = animacion(anim, {
    arma,
    hombros: { delante: hombro('armFront'), atras: hombro('armBack') },
  });
  const parts: Frame['parts'] = { ...COMBATE.parts };
  for (const frame of frames.slice(0, hasta + 1)) {
    for (const [part, pose] of Object.entries(frame.parts)) {
      parts[part as PartName] = { ...parts[part as PartName], ...pose };
    }
  }
  return { t: 0, parts };
};
const ogArma = (id: string): ArmaVista => {
  const w = getWeapon(id);
  return { id, category: w.category, reach: w.reach };
};
// Un golpe, no dos figuras posando: el chuzo en el contacto de la estocada y el
// rival encajandolo (con su cara de dolor), tan cerca que la punta le llega al pecho. La estocada es la
// que mejor se lee en miniatura; con la tranca en alto, el arma quedaba tras la cabeza.
const OG_IZQ = { anim: 'attackLarga', frame: 2, arma: ogArma('chuzo'), x: 445 } as const;
const OG_DER = { anim: 'hit', frame: 1, arma: ogArma('hachuela'), x: 765 } as const;
const og = (): string => {
  // Armas con su silueta y con metal, que se lee sobre el fondo oscuro: la madera de la
  // banqueta se perdia en el.
  const izq = figure(
    'Chirlo de la Cava',
    momento(OG_IZQ.anim, OG_IZQ.frame, 'Chirlo de la Cava', OG_IZQ.arma.id),
    OG_IZQ.arma,
    'esfuerzo',
  );
  const der = figure(
    'Huaso del Arrabal',
    momento(OG_DER.anim, OG_DER.frame, 'Huaso del Arrabal', OG_DER.arma.id),
    OG_DER.arma,
    'dolor',
  );
  // Sobre un fondo casi del color de la tinta, el contorno de los peleones desaparecia y
  // manos y piernas flotaban sueltas. Un recorte de papel (`--papel`) alrededor de cada
  // uno los separa del fondo, tambien en la miniatura de un chat.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <filter id="recorte" x="-10%" y="-10%" width="120%" height="120%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="3" result="silueta"/>
        <feFlood flood-color="#ede3d0"/>
        <feComposite in2="silueta" operator="in" result="borde"/>
        <feMerge><feMergeNode in="borde"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <rect width="1200" height="630" fill="#241f1c"/>
    <rect y="574" width="1200" height="5" fill="#4a423c"/>
    <g filter="url(#recorte)">
      <g transform="translate(${OG_IZQ.x} 570) scale(3)">${izq}</g>
      <g transform="translate(${OG_DER.x} 570) scale(3) scale(-1 1)">${der}</g>
    </g>
    <text x="600" y="132" text-anchor="middle" font-family="Alegreya, Georgia, serif" font-size="104"
          font-weight="800" fill="#f2e8dc" letter-spacing="8">CAMORRA</text>
    <text x="600" y="180" text-anchor="middle" font-family="'Alegreya Sans', sans-serif" font-size="32"
          fill="#a89684">Pon un nombre y tendrás un peleón</text>
  </svg>`;
};
writeFileSync(`${salida}/og.svg`, og());

// 8. Iconos de app, desde el favicon: un SVG por PNG de `public/`, con el mismo nombre.
// Se rasterizan a mano a su `px` (art/iconos.ts), igual que og.svg.
const favicon = readFileSync(resolve(import.meta.dirname, '../../public/favicon.svg'), 'utf8');
for (const icono of ICONOS) {
  writeFileSync(`${salida}/${icono.archivo.replace(/\.png$/, '.svg')}`, iconoSvg(favicon, icono));
}

console.log(`hojas escritas en ${salida}`);
