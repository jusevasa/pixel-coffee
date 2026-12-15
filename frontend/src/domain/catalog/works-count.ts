const COUNT_WORDS: readonly string[] = [
  'Una',
  'Dos',
  'Tres',
  'Cuatro',
  'Cinco',
  'Seis',
  'Siete',
  'Ocho',
  'Nueve',
  'Diez',
  'Once',
  'Doce',
];

function countText(count: number): string {
  return COUNT_WORDS[count - 1] ?? String(count);
}

export function worksCountLine(count: number): string | null {
  if (count <= 0) return null;
  const noun = count === 1 ? 'obra' : 'obras';
  return `${countText(count)} ${noun}, cada copia con su número.`;
}
