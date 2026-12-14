export function installmentsLabel(count: number): string {
  return count === 1 ? '1 cuota' : `${count} cuotas`;
}
