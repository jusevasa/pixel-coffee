import { readFileSync } from 'node:fs';
import { TlsOptions } from 'node:tls';

export interface DbSslSettings {
  ssl: boolean;
  sslCaPath: string | null;
  problems: string[];
}

export function readDbSsl(env: NodeJS.ProcessEnv): DbSslSettings {
  const problems: string[] = [];
  const flag = env.DB_SSL?.trim();
  let ssl = false;
  if (flag !== undefined && flag !== '') {
    if (flag === 'true') ssl = true;
    else if (flag !== 'false') problems.push('DB_SSL debe ser true o false');
  }
  const caPath = env.DB_SSL_CA_PATH?.trim();
  return { ssl, sslCaPath: caPath === undefined || caPath === '' ? null : caPath, problems };
}

export function dbSslOptions(ssl: boolean, sslCaPath: string | null): TlsOptions | false {
  if (!ssl) return false;
  if (sslCaPath === null) return { rejectUnauthorized: true };
  return { rejectUnauthorized: true, ca: readFileSync(sslCaPath, 'utf8') };
}
