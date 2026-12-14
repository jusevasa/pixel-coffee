export function pickVisible<F extends string>(
  errors: Partial<Record<F, string>>,
  touched: Partial<Record<F, boolean>>,
  submitted: boolean,
): Partial<Record<F, string>> {
  if (submitted) return errors;
  const visible: Partial<Record<F, string>> = {};
  for (const field of Object.keys(errors) as F[]) {
    if (touched[field]) visible[field] = errors[field];
  }
  return visible;
}
