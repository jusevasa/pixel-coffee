import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const host = 'http://127.0.0.1:9000';
const publicHost = 'http://localhost:9000';
const projectKey = 'pixel-coffee';
const projectName = 'Pixel Coffee';
const gateName = 'Pixel Coffee';
const composeArgs = ['compose', '-f', 'compose.sonar.yaml', '-p', 'pixel-coffee-sonar'];
const stateDir = path.join(root, '.sonar-local');
const passwordFile = path.join(stateDir, 'admin-password');
const scannerHome = path.join(stateDir, 'scanner');
const lcovFile = path.join(root, 'backend/coverage/lcov.info');
const reportTaskFile = path.join(root, '.scannerwork/report-task.txt');

const gateConditions = [
  { metric: 'coverage', op: 'LT', error: '80' },
  { metric: 'duplicated_lines_density', op: 'GT', error: '3' },
  { metric: 'reliability_rating', op: 'GT', error: '1' },
  { metric: 'security_rating', op: 'GT', error: '1' },
  { metric: 'sqale_rating', op: 'GT', error: '1' },
  { metric: 'security_hotspots_reviewed', op: 'LT', error: '100' },
];

const labels = {
  coverage: 'Cobertura (%)',
  duplicated_lines_density: 'Líneas duplicadas (%)',
  reliability_rating: 'Confiabilidad (1 = A)',
  security_rating: 'Seguridad (1 = A)',
  sqale_rating: 'Mantenibilidad (1 = A)',
  security_hotspots_reviewed: 'Hotspots revisados (%)',
};

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

function authorization(password) {
  return `Basic ${Buffer.from(`admin:${password}`).toString('base64')}`;
}

async function call(password, method, endpoint, params = {}) {
  const query = new URLSearchParams(params).toString();
  const url = method === 'GET' && query ? `${host}${endpoint}?${query}` : `${host}${endpoint}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: authorization(password),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: method === 'POST' ? query : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${endpoint} respondió ${response.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function serverStatus() {
  try {
    const response = await fetch(`${host}/api/system/status`);
    const body = await response.json();
    return body.status;
  } catch {
    return 'DOWN';
  }
}

async function waitUntilUp() {
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    if ((await serverStatus()) === 'UP') return;
    await sleep(3000);
  }
  fail('SonarQube no respondió en 5 minutos. Revisa: podman logs pixel-coffee-sonar_sonarqube_1');
}

async function isValid(password) {
  const response = await fetch(`${host}/api/authentication/validate`, {
    headers: { Authorization: authorization(password) },
  });
  if (!response.ok) return false;
  const body = await response.json();
  return body.valid === true;
}

async function adminPassword() {
  if (existsSync(passwordFile)) {
    const saved = readFileSync(passwordFile, 'utf8').trim();
    if (await isValid(saved)) return saved;
    fail(
      `La contraseña de ${passwordFile} ya no sirve. Corre pnpm run sonar:reset y vuelve a intentar.`,
    );
  }
  if (!(await isValid('admin'))) {
    fail(
      'SonarQube ya no acepta admin/admin y no hay contraseña guardada. Corre pnpm run sonar:reset.',
    );
  }
  const password = `${randomBytes(18).toString('base64url')}Aa1!`;
  await call('admin', 'POST', '/api/users/change_password', {
    login: 'admin',
    previousPassword: 'admin',
    password,
  });
  mkdirSync(stateDir, { recursive: true });
  writeFileSync(passwordFile, `${password}\n`, { mode: 0o600 });
  console.log(`Contraseña del usuario admin guardada en ${passwordFile}`);
  return password;
}

async function ensureGate(password) {
  const { qualitygates } = await call(password, 'GET', '/api/qualitygates/list');
  if (!qualitygates.some((gate) => gate.name === gateName)) {
    await call(password, 'POST', '/api/qualitygates/create', { name: gateName });
  }
  const gate = await call(password, 'GET', '/api/qualitygates/show', { name: gateName });
  const current = gate.conditions ?? [];
  for (const wanted of gateConditions) {
    const existing = current.find((condition) => condition.metric === wanted.metric);
    if (!existing) {
      await call(password, 'POST', '/api/qualitygates/create_condition', { gateName, ...wanted });
    } else if (existing.op !== wanted.op || existing.error !== wanted.error) {
      await call(password, 'POST', '/api/qualitygates/update_condition', {
        id: existing.id,
        ...wanted,
      });
    }
  }
  const extras = current.filter(
    (condition) => !gateConditions.some((wanted) => wanted.metric === condition.metric),
  );
  for (const extra of extras) {
    await call(password, 'POST', '/api/qualitygates/delete_condition', { id: extra.id });
  }
  await call(password, 'POST', '/api/qualitygates/set_as_default', { name: gateName });
}

async function ensureProject(password) {
  const { components } = await call(password, 'GET', '/api/projects/search', {
    projects: projectKey,
  });
  if (components.length === 0) {
    await call(password, 'POST', '/api/projects/create', {
      project: projectKey,
      name: projectName,
      mainBranch: 'main',
    });
  }
  await call(password, 'POST', '/api/qualitygates/select', { gateName, projectKey });
}

function currentBranch() {
  try {
    const head = readFileSync(path.join(root, '.git/HEAD'), 'utf8').trim();
    const prefix = 'ref: refs/heads/';
    return head.startsWith(prefix) ? head.slice(prefix.length) : head.slice(0, 7);
  } catch {
    return 'desconocida';
  }
}

function scan(token) {
  return run(
    'pnpm',
    ['exec', 'sonar-scanner-npm', `-Dsonar.host.url=${host}`, `-Dsonar.userHome=${scannerHome}`],
    { env: { ...process.env, SONAR_TOKEN: token } },
  );
}

async function waitForProcessing(password) {
  const line = readFileSync(reportTaskFile, 'utf8')
    .split('\n')
    .find((entry) => entry.startsWith('ceTaskId='));
  if (!line) fail(`No se encontró el id de la tarea en ${reportTaskFile}.`);
  const id = line.slice('ceTaskId='.length).trim();
  const deadline = Date.now() + 10 * 60 * 1000;
  while (Date.now() < deadline) {
    const { task } = await call(password, 'GET', '/api/ce/task', { id });
    if (task.status === 'SUCCESS') return;
    if (task.status === 'FAILED' || task.status === 'CANCELED') {
      fail(`SonarQube no pudo procesar el análisis (${task.status}).`);
    }
    await sleep(2000);
  }
  fail('SonarQube tardó más de 10 minutos en procesar el análisis.');
}

async function report(password, branch) {
  const { projectStatus } = await call(password, 'GET', '/api/qualitygates/project_status', {
    projectKey,
  });
  const issues = await call(password, 'GET', '/api/issues/search', {
    componentKeys: projectKey,
    resolved: 'false',
    ps: '1',
  });
  console.log(`\nQuality gate "${gateName}" en la rama ${branch}: ${projectStatus.status}`);
  for (const condition of projectStatus.conditions ?? []) {
    const label = labels[condition.metricKey] ?? condition.metricKey;
    const mark = condition.status === 'OK' ? 'ok   ' : 'FALLA';
    const comparator = condition.comparator === 'LT' ? '>=' : '<=';
    console.log(
      `  ${mark} ${label}: ${condition.actualValue ?? '-'} (debe ser ${comparator} ${condition.errorThreshold})`,
    );
  }
  console.log(`  Issues abiertos: ${issues.paging?.total ?? issues.total ?? 0}`);
  console.log(`\nPanel: ${publicHost}/dashboard?id=${projectKey}`);
  return projectStatus.status;
}

async function main() {
  const skipTests = process.argv.includes('--skip-tests');
  const branch = currentBranch();

  if (run('podman', [...composeArgs, 'up', '-d']) !== 0) fail('No se pudo levantar SonarQube.');
  await waitUntilUp();

  const password = await adminPassword();
  await ensureGate(password);
  await ensureProject(password);

  if (!skipTests && run('pnpm', ['run', 'test:cov']) !== 0) {
    fail('Las pruebas fallaron; no se analiza un código que no pasa sus pruebas.');
  }
  if (!existsSync(lcovFile)) fail(`No existe ${lcovFile}. Corre pnpm run test:cov primero.`);

  const tokenName = `pixel-coffee-scan-${Date.now()}`;
  const { token } = await call(password, 'POST', '/api/user_tokens/generate', {
    name: tokenName,
    type: 'PROJECT_ANALYSIS_TOKEN',
    projectKey,
  });
  rmSync(reportTaskFile, { force: true });
  let scannerExit = 1;
  try {
    scannerExit = scan(token);
  } finally {
    await call(password, 'POST', '/api/user_tokens/revoke', { name: tokenName });
  }

  if (scannerExit !== 0) {
    fail('El análisis no terminó. Revisa la salida del scanner arriba.');
  }
  await waitForProcessing(password);
  const status = await report(password, branch);
  if (status !== 'OK') process.exit(1);
}

await main();
