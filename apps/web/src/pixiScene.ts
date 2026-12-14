/**
 * Puesta en escena: suelo, actores y adornos. El personaje lo monta el rig de
 * `art/pixiRig.ts`; aqui solo se coloca y se le cuelga la barra de vida.
 */
import { Container, Graphics, GraphicsPath, Text } from 'pixi.js';
import { getWeapon } from '@camorra/engine';
import { aEntero, LIENZO, RADIO, TOKENS } from '@camorra/shared';
import {
  cajaMascota,
  CASCOS,
  colorOf,
  COLORES_MASCOTA,
  GROSOR,
  LIQUIDO_DE,
  formasMascota,
  PALETA,
  TRAZO,
  type ArmaVista,
} from './art/parts.js';
import { ESCENARIOS, type Escenario, type Pieza } from './art/escenarios.js';
import { buildRig, dibujarArma, dibujarFormas, posar, setWeapon, type Rig } from './art/pixiRig.js';
import { COMBATE } from './art/poses.js';
import type { Actor } from './fightScene.js';
import { ESCALA_ACTOR, SIZE, ZONA_SEGURA } from './escala.js';

export { ESCALA_ACTOR, SIZE };

/** El horizonte, en coordenadas del lienzo. Los escenarios lo dan por sabido. */
export const SUELO = Math.round(SIZE.height * 0.83);

/** Categoria y alcance del arma. Los punos y los bichos no llevan nada. */
export function weaponOf(id: string): ArmaVista | undefined {
  if (id === 'punos' || id.startsWith('pet:')) return undefined;
  const weapon = getWeapon(id);
  return { id: weapon.id, category: weapon.category, reach: weapon.reach };
}

export function makeAnnounce(text: string, grande: boolean): Container {
  const label = new Text({
    text,
    style: {
      fontFamily: "'Abril Fatface', Georgia, serif",
      fontSize: grande ? 54 : 40,
      fontWeight: 'normal',
      fill: 0x2a2a2a,
      align: 'center',
    },
  });
  label.anchor.set(0.5);

  const grupo = new Container();
  const w = label.width + 92;
  const h = label.height + 44;
  const x0 = -w / 2;
  const y0 = -h / 2;

  const placa = new Graphics();
  // Sombra dura, para que el cartel se despegue del escenario.
  placa.roundRect(x0 + 6, y0 + 7, w, h, RADIO).fill({ color: 0x000000, alpha: 0.28 });
  // Cuerpo del cartel y filete grueso por fuera.
  placa
    .roundRect(x0, y0, w, h, RADIO)
    .fill({ color: aEntero(LIENZO.fondo), alpha: 0.96 })
    .stroke({ width: 4, color: TRAZO });
  // Filete fino por dentro: es lo que le da el aire de cartel impreso.
  placa.rect(x0 + 9, y0 + 9, w - 18, h - 18).stroke({ width: 2, color: TRAZO });

  // Escuadras y rombo en cada esquina del filete interior.
  const brazo = 16;
  for (const [ex, ey] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    const x = ex === 0 ? x0 + 9 : x0 + w - 9;
    const y = ey === 0 ? y0 + 9 : y0 + h - 9;
    const sx = ex === 0 ? 1 : -1;
    const sy = ey === 0 ? 1 : -1;

    placa
      .moveTo(x + sx * brazo, y)
      .lineTo(x, y)
      .lineTo(x, y + sy * brazo)
      .stroke({ width: 4, color: TRAZO });

    const r = 5;
    placa
      .moveTo(x, y - r)
      .lineTo(x + r, y)
      .lineTo(x, y + r)
      .lineTo(x - r, y)
      .closePath()
      .fill(TRAZO);
  }

  // Un rombo suelto a cada lado del texto, como remate.
  for (const lado of [-1, 1]) {
    const cx = (lado * (label.width + 44)) / 2;
    const r = 6;
    placa
      .moveTo(cx, -r)
      .lineTo(cx + r, 0)
      .lineTo(cx, r)
      .lineTo(cx - r, 0)
      .closePath()
      .fill({ color: TRAZO, alpha: 0.8 });
  }

  grupo.addChild(placa, label);
  grupo.x = SIZE.width / 2;
  // Arriba del todo: el marcador se fue al DOM y dejo libre esa franja, asi que
  // el cartel ya no tiene que caer sobre la cara de los peleones (que llegan a
  // y = 133).
  grupo.y = SIZE.height * 0.22;
  return grupo;
}

export interface ActorView {
  root: Container;
  /** Lo que se voltea, se tine y se apaga. */
  body: Container;
  /** Solo los luchadores tienen rig; las mascotas van de una pieza. */
  rig: Rig | null;
  /** La sombra en el suelo: el peleon tumbado la alarga (caso `fall`). */
  sombra: Graphics;
  /** La barra propia del bicho. Los peleones usan la del marcador, en HTML. */
  hpFill: Container | null;
  /** La barra del marcador, para los peleones. La pone `buildTimeline`. */
  hpDom: HTMLElement | null;
  /** El nombre del bicho, apagado hasta que entra. Los peleones lo llevan en el marcador. */
  nombre: Text | null;
  /** La barra del bicho con su fondo, para apagarla entera cuando cae. */
  barra: Container | null;
  actor: Actor;
}

/** La barra de un bicho: ancho, alto y canto, en px del lienzo. */
const BARRA = { ancho: 44, alto: 9, canto: 2.5 };

/**
 * La barra del marcador en pequeno: canto de tinta, cubeta oscura y relleno
 * verde con brillo en el tercio de arriba. Era una raya de 40x6 sin canto que a
 * ancho de movil medía 20x3 px y se perdia contra la madera.
 */
function barraDeBicho(y: number): { hpFill: Container; barra: Container } {
  const { ancho, alto, canto } = BARRA;
  const barra = new Container();
  barra.position.set(-ancho / 2, y);

  const cubeta = new Graphics()
    .roundRect(0, 0, ancho, alto, RADIO)
    .fill({ color: aEntero(TRAZO), alpha: 0.45 });
  // El relleno va por dentro del canto y se vacia desde su borde izquierdo.
  const hpFill = new Container();
  hpFill.position.set(canto / 2, canto / 2);
  const dentro = { w: ancho - canto, h: alto - canto };
  hpFill.addChild(
    new Graphics().rect(0, 0, dentro.w, dentro.h).fill(aEntero(LIENZO.vida)),
    new Graphics().rect(0, 0, dentro.w, dentro.h / 3).fill({ color: 0xffffff, alpha: 0.22 }),
  );
  const marco = new Graphics()
    .roundRect(0, 0, ancho, alto, RADIO)
    .stroke({ width: canto, color: aEntero(TRAZO) });
  barra.addChild(cubeta, hpFill, marco);
  return { hpFill, barra };
}

/** La mascota de una pieza, con su pelaje: no hereda nada del peleon. */
function drawPet(petId: string): Container {
  const container = new Container();
  container.addChild(dibujarFormas(formasMascota(petId), COLORES_MASCOTA));
  return container;
}

/**
 * La sombra en el suelo. Con la camara alzada el suelo es un plano, y sin ella
 * los pies flotaban sobre el. Va en `root`, no en `body`: cuando salta o cae
 * de espaldas, la sombra se queda en el suelo.
 */
function sombraDe(actor: Actor): Graphics {
  const g = new Graphics();
  if (actor.appearance !== null) {
    // 46: lo lee `SOMBRA_DE_PIE` (timeline.ts) para alargarla al caer.
    return g.ellipse(0, 0, 46, 9).fill({ color: aEntero(TRAZO), alpha: 0.22 });
  }
  const { delante, detras } = cajaMascota(actor.petId ?? 'chucho');
  const rx = ((delante + detras) / 2) * ESCALA_ACTOR * 0.9;
  const cx = ((delante - detras) / 2) * ESCALA_ACTOR * actor.facing;
  return g.ellipse(cx, 0, rx, 7).fill({ color: aEntero(TRAZO), alpha: 0.22 });
}

export function drawActor(actor: Actor): ActorView {
  const root = new Container();
  root.x = actor.home.x * SIZE.width;
  root.y = actor.home.y * SIZE.height;

  const body = new Container();
  body.scale.set(actor.facing * ESCALA_ACTOR, ESCALA_ACTOR);

  let rig: Rig | null = null;
  if (actor.appearance !== null) {
    rig = buildRig(actor.appearance, actor.slug, weaponOf(actor.weapon));
    // Sale a la arena ya en guardia: las animaciones parten de ella y vuelven a ella.
    posar(rig, COMBATE.parts);
    body.addChild(rig.root);
  } else {
    body.addChild(drawPet(actor.petId ?? 'chucho'));
  }

  const sombra = sombraDe(actor);
  root.addChild(sombra, body);

  // El luchador usa la barra del marcador, que va en HTML. La mascota lleva la
  // suya encima, que es secundaria y conviene verla junto al bicho.
  if (actor.appearance !== null) {
    return { root, body, rig, sombra, hpFill: null, hpDom: null, nombre: null, barra: null, actor };
  }

  const { alto } = cajaMascota(actor.petId ?? 'chucho');

  // El bicho gira sobre el centro de su cuerpo, no sobre los pies: al caer de
  // espaldas sobre los pies quedaba cabeza abajo, de pie sobre el morro. En
  // reposo no cambia nada: el centro sube lo mismo que baja el pivote.
  body.pivot.y = -alto / 2;
  body.y = (-alto / 2) * ESCALA_ACTOR;

  // Encima de su propia cabeza. En una linea comun a la altura del mas alto, la
  // del chucho flotaba lejos de el y las tres se leian como una barra partida.
  const barraY = -alto * ESCALA_ACTOR - 14;
  const { hpFill, barra } = barraDeBicho(barraY);

  // El nombre solo se ve al entrar (lo enciende `buildTimeline`): de continuo
  // no cabia ni se leia, y la silueta ya dice que bicho es. La placa es la del
  // rotulo de las armas, la misma letra y el mismo tamano.
  const nombre = makeFloater(actor.name, aEntero(TOKENS.crema), true);
  nombre.y = barraY - 26;
  nombre.alpha = 0;
  // Dentro de lo que se ve en movil: del ultimo bicho de la fila asoma solo la
  // cabeza, y su nombre, centrado en el, salia partido por el borde.
  const mitad = nombre.width / 2 + 8;
  const centro = Math.min(Math.max(root.x, ZONA_SEGURA.izq + mitad), ZONA_SEGURA.der - mitad);
  nombre.x = centro - root.x;

  root.addChild(barra, nombre);
  return { root, body, rig, sombra, hpFill, hpDom: null, nombre, barra, actor };
}

export function changeWeapon(view: ActorView, weaponId: string): void {
  if (view.rig !== null) setWeapon(view.rig, weaponOf(weaponId));
}

/** Piezas de decorado, en una sola Graphics. */
function dibujarPiezas(piezas: readonly Pieza[]): Container {
  const grupo = new Container();
  // Las piezas seguidas con la misma opacidad van en una misma Graphics: la
  // opacidad de una Graphics es de toda ella. El orden se respeta, que es lo que
  // decide que tapa a que. Una Graphics por pieza eran 83 en la plaza (las tejas).
  let tramo: Graphics | null = null;
  let alfaDelTramo: number | undefined;
  for (const pieza of piezas) {
    if (tramo === null || pieza.alfa !== alfaDelTramo) {
      tramo = new Graphics();
      tramo.alpha = pieza.alfa ?? 1;
      alfaDelTramo = pieza.alfa;
      grupo.addChild(tramo);
    }
    // La ruta a mano y no con `svg()`: el parser SVG de Pixi ignora
    // stroke-linejoin y stroke-linecap, y las esquinas agudas (el lado de una
    // caja contra su tapa) salian en inglete, con un pico de tinta.
    tramo.path(new GraphicsPath(pieza.d));
    if (pieza.color !== 'none') tramo.fill(pieza.color);
    if (pieza.trazo !== undefined) {
      tramo.stroke({
        width: pieza.trazo.grosor,
        color: pieza.trazo.color,
        join: 'round',
        cap: 'round',
      });
    }
  }
  return grupo;
}

/**
 * El fondo, detras de todo. Es decorado: se pinta una vez y no cambia nunca.
 * Trae su propia linea de horizonte: el suelo ya no esta a la altura de los pies.
 */
export function drawEscenario(indice: number): Container {
  const escenario = ESCENARIOS[indice % ESCENARIOS.length];
  return escenario === undefined ? new Container() : dibujarPiezas(escenario.piezas);
}

/** Radio del disco de la medalla y lo que ocupa el emblema dentro. */
const MEDALLA = { radio: 34, emblema: 40 };

/**
 * La medalla del sitio: un disco de papel con el emblema y, colgada debajo, la
 * placa con el nombre. Es de la familia del cartel de apertura (papel, tinta y
 * filete por dentro) porque le pasa el relevo en el mismo sitio. Ni madera ni
 * oro: el sitio no se gana (The Cartel Rule).
 */
export function makeMedalla(escenario: Escenario): Container {
  const grupo = new Container();
  const papel = aEntero(LIENZO.fondo);
  const tinta = aEntero(TRAZO);

  const nombre = new Text({
    text: escenario.nombre,
    style: {
      fontFamily: "'Abril Fatface', Georgia, serif",
      fontSize: 24,
      fontWeight: 'normal',
      fill: tinta,
    },
  });
  nombre.anchor.set(0.5);
  const w = nombre.width + 52;
  // Abril Fatface sube y baja mas que la letra de antes: con 40 de alto, las
  // colas de la «j» y la «p» pisaban el filete de dentro.
  const h = 46;
  // La placa asoma bajo el disco, que la sujeta por arriba.
  const y0 = MEDALLA.radio - 12;
  nombre.y = y0 + h / 2 + 1;

  const placa = new Graphics();
  placa.roundRect(-w / 2 + 5, y0 + 6, w, h, RADIO).fill({ color: 0x000000, alpha: 0.28 });
  placa
    .roundRect(-w / 2, y0, w, h, RADIO)
    .fill(papel)
    .stroke({ width: 4, color: tinta });
  placa.rect(-w / 2 + 7, y0 + 7, w - 14, h - 14).stroke({ width: 2, color: tinta });

  const { radio } = MEDALLA;
  const disco = new Graphics();
  disco.circle(4, 5, radio).fill({ color: 0x000000, alpha: 0.28 });
  disco.circle(0, 0, radio).fill(papel).stroke({ width: 4, color: tinta });
  disco.circle(0, 0, radio - 7).stroke({ width: 2, color: tinta });

  const emblema = dibujarPiezas(escenario.emblema);
  emblema.scale.set(MEDALLA.emblema / 64);
  emblema.position.set(-MEDALLA.emblema / 2, -MEDALLA.emblema / 2);

  grupo.addChild(placa, nombre, disco, emblema);
  grupo.x = SIZE.width / 2;
  // Arriba del todo, donde luego cae el cartel; la placa acaba en y = 118, por
  // encima de las coronillas (133).
  grupo.y = 50;
  return grupo;
}

/**
 * Numero de dano. Grande y con contorno de tinta, como el resto del dibujo:
 * a 20 px y sin borde se perdia sobre la madera del fondo.
 */
export function makeFloater(text: string, color: number, rotulo = false): Text {
  // El rotulo (el nombre del arma) va mas pequeno: es un dato, no un golpe.
  const label = new Text({
    text,
    style: {
      fontFamily: "'Abril Fatface', Georgia, serif",
      fontSize: rotulo ? 32 : 38,
      fontWeight: 'normal',
      fill: color,
      stroke: { color: aEntero(TRAZO), width: rotulo ? 6 : 7, join: 'round' },
    },
  });
  label.anchor.set(0.5);
  return label;
}

/**
 * La chispa del impacto: una estrella de ocho puntas irregular, con el mismo
 * trazo grueso que los peleones. Crema y grande si el golpe entra; gris de
 * metal y pequena si choca con la guardia.
 */
export function makeImpacto(parada: boolean): Graphics {
  const puntas = 8;
  const fuera = parada ? 19 : 34;
  const dentro = parada ? 7 : 12;
  const puntos: number[] = [];
  for (let i = 0; i < puntas * 2; i++) {
    // Una punta de cada dos, mas corta: si son todas iguales parece un sello.
    const radio = i % 2 === 1 ? dentro : i % 4 === 0 ? fuera : fuera * 0.68;
    const angulo = (Math.PI * i) / puntas - Math.PI / 2;
    puntos.push(Math.cos(angulo) * radio, Math.sin(angulo) * radio);
  }
  return new Graphics()
    .poly(puntos)
    .fill(parada ? aEntero(PALETA.metal) : aEntero(TOKENS.crema))
    .stroke({ width: GROSOR, color: TRAZO, join: 'round' });
}

/**
 * Una de las estrellitas que dan vueltas sobre la cabeza del que queda fuera de
 * combate. Del papel claro y con el trazo de tinta de la chispa de los golpes:
 * es la misma familia de dibujo, no un adorno aparte.
 */
export function makeEstrellita(): Graphics {
  const puntas = 5;
  const fuera = 13;
  const dentro = 5.5;
  const puntos: number[] = [];
  for (let i = 0; i < puntas * 2; i++) {
    const radio = i % 2 === 0 ? fuera : dentro;
    const angulo = (Math.PI * i) / puntas - Math.PI / 2;
    puntos.push(Math.cos(angulo) * radio, Math.sin(angulo) * radio);
  }
  return new Graphics()
    .poly(puntos)
    .fill(aEntero(TOKENS.crema))
    .stroke({ width: GROSOR * 0.8, color: TRAZO, join: 'round' });
}

export const makeRing = (color: number): Graphics =>
  new Graphics().circle(0, 0, 30).stroke({ width: 3, color });

/**
 * Un arma de mano lanzada: su dibujo, al tamano del de la mano y girando sobre
 * su centro. Los colores son los del peleon, aunque el arma solo usa madera y
 * metal, que salen de la paleta comun.
 */
/**
 * Lo que queda de una vasija al reventar: sus cascos de barro y, si llevaba
 * algo, unas gotas de su color. Cada pieza gira sobre su centro; el timeline
 * las lanza en abanico desde donde estallo.
 */
export function makeAnicos(
  weaponId: string,
  colors: Rig['colors'],
): { cascos: Container[]; gotas: Container[] } {
  const cascos = CASCOS.map((forma) => {
    const casco = new Container();
    casco.addChild(dibujarFormas([forma], colors));
    // Algo menos que el peleon: juntos no deben abultar mas que la vasija.
    casco.scale.set(1.1);
    return casco;
  });
  const liquido = LIQUIDO_DE[weaponId];
  const gotas =
    liquido === undefined
      ? []
      : [4.5, 3.5, 4, 3, 3.5, 2.5].map((radio) =>
          new Graphics()
            .circle(0, 0, radio * ESCALA_ACTOR)
            .fill(colorOf(liquido, colors))
            .stroke({ width: 2, color: TRAZO }),
        );
  return { cascos, gotas };
}

/**
 * Un arma de mano rota: tres trozos de su mismo dibujo, partidos a lo largo por
 * dos cortes en zigzag, que encajan entre si: el del puno, el del medio y el de
 * la punta. Cada trozo gira sobre su centro y va en `desde` respecto del centro
 * del arma entera (sin escalar): negativo el del puno, cero el del medio.
 */
export function makeArmaRota(
  weaponId: string,
  colors: Rig['colors'],
): { trozo: Container; desde: number }[] {
  const vista = weaponOf(weaponId);
  if (vista === undefined) return [];
  const caja = dibujarArma(vista, colors).getLocalBounds();
  const medio = caja.x + caja.width / 2;
  // Los cortes: dientes de lado a lado, algo holgados para que no se coman el
  // trazo. El segundo va al reves que el primero: el trozo del medio no sale
  // como un paralelogramo.
  const arriba = caja.y - 4;
  const abajo = caja.y + caja.height + 4;
  const dientes = 4;
  const corte = (x: number, signo: 1 | -1): number[] => {
    const puntos: number[] = [];
    for (let i = 0; i <= dientes; i++) {
      puntos.push(
        x + (i % 2 === 0 ? -2.5 : 2.5) * signo,
        arriba + ((abajo - arriba) * i) / dientes,
      );
    }
    return puntos;
  };
  // Al revés: la misma linea de abajo arriba, para cerrar el poligono.
  const vuelta = (puntos: number[]): number[] => {
    const pares: number[] = [];
    for (let i = puntos.length - 2; i >= 0; i -= 2) pares.push(puntos[i] ?? 0, puntos[i + 1] ?? 0);
    return pares;
  };
  const izquierda = caja.x - 4;
  const derecha = caja.x + caja.width + 4;
  const tercio = caja.width / 3;
  const primero = caja.x + tercio;
  const segundo = caja.x + tercio * 2;
  const corteA = corte(primero, 1);
  const corteB = corte(segundo, -1);
  const trozos = [
    { puntos: [izquierda, arriba, ...corteA, izquierda, abajo], centro: (caja.x + primero) / 2 },
    { puntos: [...corteA, ...vuelta(corteB)], centro: medio },
    {
      puntos: [derecha, arriba, ...corteB, derecha, abajo],
      centro: (segundo + caja.x + caja.width) / 2,
    },
  ];
  return trozos.map(({ puntos, centro }) => {
    const trozo = new Container();
    const dibujo = trozo.addChild(dibujarArma(vista, colors));
    dibujo.mask = trozo.addChild(new Graphics().poly(puntos).fill(0xffffff));
    trozo.pivot.set(centro, caja.y + caja.height / 2);
    trozo.scale.set(ESCALA_ACTOR);
    return { trozo, desde: centro - medio };
  });
}

export function makeArmaSuelta(weaponId: string, colors: Rig['colors']): Container {
  const arma = new Container();
  const vista = weaponOf(weaponId);
  if (vista === undefined) return arma;
  const dibujo = arma.addChild(dibujarArma(vista, colors));
  const caja = dibujo.getLocalBounds();
  dibujo.pivot.set(caja.x + caja.width / 2, caja.y + caja.height / 2);
  arma.scale.set(ESCALA_ACTOR);
  return arma;
}
