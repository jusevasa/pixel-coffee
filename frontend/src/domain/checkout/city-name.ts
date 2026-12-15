export function cityNameOf(
  cities: readonly { code: string; name: string }[],
  code: string,
): string {
  return cities.find((city) => city.code === code)?.name ?? '';
}
