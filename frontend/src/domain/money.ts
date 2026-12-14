const GROUP_SIZE = 3;

function groupThousands(digits: string): string {
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= GROUP_SIZE) {
    groups.unshift(digits.slice(Math.max(0, end - GROUP_SIZE), end));
  }
  return groups.join('.');
}

export function formatCop(cents: number): string {
  const pesos = Math.round(cents / 100);
  const sign = pesos < 0 ? '-' : '';
  return `${sign}$${groupThousands(String(Math.abs(pesos)))}`;
}
