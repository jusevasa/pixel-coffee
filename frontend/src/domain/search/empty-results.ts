export function emptyResultsMessage(q: string): string {
  return q ? `No encontramos obras con «${q}»` : 'No hay obras con estos filtros';
}
