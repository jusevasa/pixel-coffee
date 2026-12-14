export interface AppConfig {
  apiBaseUrl: string;
}

const DEFAULT_API_BASE_URL = '/api/v1';

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}

export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  return {
    apiBaseUrl: stripTrailingSlashes(env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL),
  };
}
