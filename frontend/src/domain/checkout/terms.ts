const TERMS_REQUIRED = 'Debes aceptar los términos para continuar';

export function validateTerms(accepted: boolean): string | undefined {
  return accepted ? undefined : TERMS_REQUIRED;
}
