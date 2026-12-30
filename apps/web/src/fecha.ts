const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** «12 dic». */
export function fechaCorta(iso: string): string {
  const [, mes, dia] = iso.split('-').map(Number);
  return `${dia} ${(MESES[(mes ?? 1) - 1] ?? '').slice(0, 3)}`;
}

/** Sin `Date`: con zona horaria, el 28 a medianoche UTC se pintaba 27 en Chile. */
export function formatearFecha(iso: string): string {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return `${dia} de ${MESES[(mes ?? 1) - 1]} de ${anio}`;
}
