import { expect, it } from 'vitest';
import { worksCountLine } from '@/domain/catalog/works-count';

it.each([
  [0, null],
  [1, 'Una obra, cada copia con su número.'],
  [8, 'Ocho obras, cada copia con su número.'],
  [12, 'Doce obras, cada copia con su número.'],
  [13, '13 obras, cada copia con su número.'],
])('worksCountLine(%i)', (count, expected) => expect(worksCountLine(count)).toBe(expected));
