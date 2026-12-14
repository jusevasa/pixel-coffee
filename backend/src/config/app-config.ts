export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  db: {
    host: string;
    port: number;
    user: string;
    password: string;
    name: string;
    ssl: boolean;
    sslCaPath: string | null;
  };
  wompi: {
    apiUrl: string;
    publicKey: string;
    privateKey: string;
    integritySecret: string;
    eventsSecret: string;
  };
  mediaBaseUrl: string;
  serveMedia: boolean;
  originVerifySecret: string | null;
  trustProxy: boolean;
  reconciliationEnabled: boolean;
}

export const APP_CONFIG = Symbol('APP_CONFIG');
