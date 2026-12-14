export interface AppConfig {
  apiBaseUrl: string;
  wompiApiUrl: string;
  wompiPublicKey: string;
}

const DEFAULT_API_BASE_URL = '/api/v1';
const DEFAULT_WOMPI_API_URL = 'https://api-sandbox.co.uat.wompi.dev/v1';

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}

export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const publicKey = env.VITE_WOMPI_PUBLIC_KEY?.trim();
  if (!publicKey) throw new Error('VITE_WOMPI_PUBLIC_KEY is required');
  if (publicKey.startsWith('prv_')) {
    throw new Error('VITE_WOMPI_PUBLIC_KEY must be a public key');
  }
  return {
    apiBaseUrl: stripTrailingSlashes(env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL),
    wompiApiUrl: stripTrailingSlashes(env.VITE_WOMPI_API_URL || DEFAULT_WOMPI_API_URL),
    wompiPublicKey: publicKey,
  };
}
