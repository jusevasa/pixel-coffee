const ESTIMATES: Readonly<Record<string, string>> = {
  BOG: 'De 2 a 3 días hábiles',
};

const DEFAULT_ESTIMATE = 'De 4 a 6 días hábiles';

export function deliveryEstimate(cityCode: string): string {
  return ESTIMATES[cityCode] ?? DEFAULT_ESTIMATE;
}
