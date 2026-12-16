import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { checkFile } from './check-structure.mjs';

test('flags a spec inside src', () => {
  assert.deepEqual(checkFile('backend/src/a/b.spec.ts', ''), ['tests-in-src']);
});

test('flags the other test suffixes inside src', () => {
  for (const name of ['a.int-spec.ts', 'a.test.ts', 'a.e2e.ts']) {
    assert.deepEqual(checkFile(`frontend/src/${name}`, ''), ['tests-in-src']);
  }
});

test('allows specs outside src', () => {
  assert.deepEqual(checkFile('backend/test/a.spec.ts', ''), []);
});

test('flags a parent relative import', () => {
  assert.deepEqual(checkFile('frontend/src/a/b.ts', "import { x } from '../c';"), [
    'relative-parent-import',
  ]);
});

test('flags a dynamic parent relative import', () => {
  assert.deepEqual(checkFile('backend/test/a.ts', "const m = await import('../c');"), [
    'relative-parent-import',
  ]);
});

test('allows a same-directory import', () => {
  assert.deepEqual(checkFile('frontend/src/a/b.ts', "import { x } from './c';"), []);
});

test('allows a same-directory vue import', () => {
  assert.deepEqual(checkFile('frontend/src/a/b.ts', "import C from './c.vue';"), []);
});

test('flags an import into a subfolder', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', "import { x } from './sub/c';"), [
    'relative-subfolder-import',
  ]);
});

test('flags a dynamic import into a subfolder', () => {
  assert.deepEqual(checkFile('frontend/tests/a.ts', "const m = import('./sub/c');"), [
    'relative-subfolder-import',
  ]);
});

test('import rules do not apply outside their folders', () => {
  assert.deepEqual(checkFile('media/a.ts', "import { x } from '../c';"), []);
});

test('flags two exported classes', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', 'export class A {}\nexport class B {}'), [
    'one-class-per-file',
  ]);
});

test('counts abstract classes', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', 'export abstract class A {}\nexport class B {}'), [
    'one-class-per-file',
  ]);
});

test('allows a single exported class', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', 'export class A {}\nclass B {}'), []);
});

test('ignores shadcn ui components for the class rule', () => {
  assert.deepEqual(
    checkFile('frontend/src/components/ui/x/index.ts', 'export class A {}\nexport class B {}'),
    [],
  );
});

test('flags a switch statement in a vue file', () => {
  assert.deepEqual(checkFile('frontend/src/a.vue', 'switch (x) {}'), ['no-switch']);
});

test('switch and classes are allowed outside src', () => {
  assert.deepEqual(
    checkFile('backend/test/a.ts', 'switch (x) {}\nexport class A {}\nexport class B {}'),
    [],
  );
});

test('reports every broken rule in rule order', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/a.ts',
      "import { x } from '../c';\nimport { y } from './sub/d';\nswitch (x) {}",
    ),
    ['relative-parent-import', 'relative-subfolder-import', 'no-switch'],
  );
});

test('excluded folders are never checked', () => {
  assert.deepEqual(checkFile('backend/node_modules/x/src/a.spec.ts', ''), []);
  assert.deepEqual(checkFile('frontend/dist/src/a.ts', 'switch (x) {}'), []);
  assert.deepEqual(checkFile('backend/coverage/src/a.ts', 'switch (x) {}'), []);
});

const flagged = [
  ['import type', "import type { X } from '../x';", 'relative-parent-import'],
  ['multi-line import', "import {\n a,\n b,\n} from '../x';", 'relative-parent-import'],
  ['export star', "export * from '../x';", 'relative-parent-import'],
  ['export from subfolder', "export { a } from './sub/b';", 'relative-subfolder-import'],
  ['side-effect parent import', "import '../x';", 'relative-parent-import'],
  ['side-effect subfolder import', "import './sub/x';", 'relative-subfolder-import'],
  ['bare parent', "export { a } from '..';", 'relative-parent-import'],
  ['parent directory', "export { a } from '../';", 'relative-parent-import'],
  ['switch without space', 'switch(x) {}', 'no-switch'],
];

for (const [name, content, rule] of flagged) {
  test(`flags ${name}`, () => {
    assert.deepEqual(checkFile('backend/src/a.ts', content), [rule]);
  });
}

test('allows a same-directory side-effect import', () => {
  assert.deepEqual(checkFile('frontend/src/a.ts', "import './styles.css';"), []);
});

test('flags a test alias import in backend src', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', "import { x } from '@test/support/x';"), [
    'test-alias-in-src',
  ]);
});

test('flags a tests alias import in frontend src', () => {
  assert.deepEqual(checkFile('frontend/src/a.ts', "import { x } from '@tests/support/x';"), [
    'test-alias-in-src',
  ]);
});

test('allows the test aliases in their own test folders', () => {
  assert.deepEqual(checkFile('backend/test/a.ts', "import { x } from '@test/support/x';"), []);
  assert.deepEqual(checkFile('frontend/tests/a.ts', "import { x } from '@tests/support/x';"), []);
});

test('allows the matching alias in src', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', "import { x } from '@/a/b';"), []);
  assert.deepEqual(checkFile('frontend/src/a.ts', "import { x } from '@/a/b';"), []);
});

const USE_CASE_FILE = 'backend/src/modules/m/application/use-cases/a.use-case.ts';

test('allows a use case that implements a port', () => {
  assert.deepEqual(checkFile(USE_CASE_FILE, 'export class A implements APort {}'), []);
});

test('allows a use case that implements several interfaces', () => {
  assert.deepEqual(checkFile(USE_CASE_FILE, 'export class A implements Other, APort<X> {\n}'), []);
});

test('allows a multi-line class header', () => {
  assert.deepEqual(checkFile(USE_CASE_FILE, 'export class A\n  implements APort\n{\n}'), []);
});

test('flags a use case that implements nothing', () => {
  assert.deepEqual(checkFile(USE_CASE_FILE, 'export class A {}'), ['use-case-location']);
});

test('flags a use case that implements a non-port', () => {
  assert.deepEqual(checkFile(USE_CASE_FILE, 'export class A implements Thing {}'), [
    'use-case-location',
  ]);
});

test('flags a use case outside application/use-cases', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/modules/m/infrastructure/a.use-case.ts',
      'export class A implements APort {}',
    ),
    ['use-case-location'],
  );
});

test('use case location does not apply to other files', () => {
  assert.deepEqual(checkFile('backend/src/a.ts', 'export class A {}'), []);
});

test('flags a constructor parameter typed with a use case', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/a.ts',
      'export class A {\n  constructor(private readonly b: BUseCase) {}\n}',
    ),
    ['use-case-injection'],
  );
});

test('flags a use case injected next to a decorator', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/a.ts',
      'export class A {\n  constructor(@Inject(T) a: Thing, private readonly b: BUseCase) {}\n}',
    ),
    ['use-case-injection'],
  );
});

test('allows a constructor parameter typed with a port', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/a.ts',
      'export class A {\n  constructor(private readonly b: BPort) {}\n}',
    ),
    [],
  );
});

const STORE_TEMPLATE = (body) =>
  `<script setup lang="ts">\nconst store = useAppStore();\n</script>\n\n<template>\n  ${body}\n</template>\n`;

test('flags the store in a vue template', () => {
  assert.deepEqual(
    checkFile('frontend/src/a/B.vue', STORE_TEMPLATE('<p>{{ store.state.catalog.error }}</p>')),
    ['store-in-template'],
  );
});

test('flags a store dispatch in a nested slot template', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      STORE_TEMPLATE(
        '<Card><template #footer><button @click="store.dispatch(\'ui/x\')">x</button></template></Card>',
      ),
    ),
    ['store-in-template'],
  );
});

test('allows the store in the script after the template', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      '<template><p>{{ label }}</p></template>\n<script setup lang="ts">\nconst label = computed(() => store.state.x);\n</script>',
    ),
    [],
  );
});

test('allows names that end in store', () => {
  assert.deepEqual(checkFile('frontend/src/a/B.vue', STORE_TEMPLATE('<p>{{ uiStore.x }}</p>')), []);
});

test('store rule applies only to vue files in frontend/src', () => {
  const content = STORE_TEMPLATE('<p>{{ store.state.catalog.error }}</p>');
  assert.deepEqual(checkFile('frontend/tests/a/B.vue', content), []);
  assert.deepEqual(checkFile('frontend/src/a/b.ts', content), []);
});

test('the repository passes', () => {
  const result = spawnSync('node', ['scripts/check-structure.mjs'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout);
});

const BOUND_TEMPLATE = (binding, body) =>
  `<script setup lang="ts">\n${binding}\n</script>\n\n<template>\n  ${body}\n</template>\n`;

test('flags $store in a vue template', () => {
  assert.deepEqual(
    checkFile('frontend/src/a/B.vue', STORE_TEMPLATE('<p>{{ $store.state.x }}</p>')),
    ['store-in-template'],
  );
});

test('flags a renamed store in a vue template', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      BOUND_TEMPLATE('const appStore = useAppStore();', '<p>{{ appStore.state.x }}</p>'),
    ),
    ['store-in-template'],
  );
});

test('flags a destructured dispatch in a vue template', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      BOUND_TEMPLATE(
        'const { state, dispatch } = useAppStore();',
        '<button @click="dispatch(\'ui/x\')">x</button>',
      ),
    ),
    ['store-in-template'],
  );
});

test('flags a destructured state alias in a vue template', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      BOUND_TEMPLATE('const { state: s } = useAppStore();', '<p>{{ s.catalog }}</p>'),
    ),
    ['store-in-template'],
  );
});

test('flags a direct useAppStore call in a vue template', () => {
  assert.deepEqual(
    checkFile('frontend/src/a/B.vue', STORE_TEMPLATE('<p>{{ useAppStore().state.x }}</p>')),
    ['store-in-template'],
  );
});

test('allows a vue file without a template', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      '<script setup lang="ts">\nconst store = useAppStore();\nstore.dispatch("x");\n</script>\n',
    ),
    [],
  );
});

test('ignores a template tag inside a script string', () => {
  assert.deepEqual(
    checkFile(
      'frontend/src/a/B.vue',
      '<script setup lang="ts">\nconst store = useAppStore();\nconst tag = \'<template\';\nconst x = store.state.y;\n</script>\n\n<template>\n  <p>{{ label }}</p>\n</template>\n',
    ),
    [],
  );
});

const R = ['backend/src/modules/x/'];

test('suffix-folder: a port outside ports', () => {
  assert.deepEqual(checkFile('backend/src/modules/x/application/a.port.ts', '', R), [
    'suffix-folder',
  ]);
});

test('suffix-folder: a non-port file inside ports', () => {
  assert.deepEqual(checkFile('backend/src/modules/x/application/ports/in/quote.ts', '', R), [
    'suffix-folder',
  ]);
});

test('suffix-folder: a reader port under ports/out/readers is fine', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/modules/x/application/ports/out/readers/t.reader.port.ts',
      'export abstract class TReader {}',
      R,
    ),
    [],
  );
});

test('suffix-folder: mapper is not a map', () => {
  assert.deepEqual(
    checkFile('backend/src/modules/x/infrastructure/mappers/t.mapper.ts', '', R),
    [],
  );
});

test('suffix-folder: ignored outside structured roots', () => {
  assert.deepEqual(checkFile('backend/src/modules/y/application/a.port.ts', '', R), []);
});

test('suffix-folder: shared/http is exempt', () => {
  assert.deepEqual(
    checkFile('backend/src/shared/http/api-error.dto.ts', '', ['backend/src/shared/']),
    [],
  );
});

test('port-shape: a Symbol token in a port', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/modules/x/application/ports/in/a.port.ts',
      "export abstract class APort {}\nexport const A = Symbol('A');",
      R,
    ),
    ['port-shape'],
  );
});

test('port-shape: an interface in a port', () => {
  assert.deepEqual(
    checkFile(
      'backend/src/modules/x/application/ports/in/a.port.ts',
      'export interface APort {}',
      R,
    ),
    ['port-shape'],
  );
});

test('port-shape: a concrete class in a port', () => {
  assert.deepEqual(
    checkFile('backend/src/modules/x/application/ports/in/a.port.ts', 'export class APort {}', R),
    ['port-shape'],
  );
});

test('domain-purity: domain importing nest or typeorm', () => {
  for (const lib of ['@nestjs/common', 'typeorm']) {
    assert.deepEqual(
      checkFile('backend/src/modules/x/domain/services/a.ts', `import { X } from '${lib}';`, R),
      ['domain-purity'],
    );
  }
});

test('query-writes: a query use case importing a write repository', () => {
  const content =
    "import { Q } from '@/modules/x/application/queries/q.query';\nimport { T } from '@/modules/x/application/ports/out/repositories/t.repository.port';\nexport class QUseCase implements QPort {}";
  assert.deepEqual(
    checkFile('backend/src/modules/x/application/use-cases/q.use-case.ts', content, R),
    ['query-writes'],
  );
});

test('query-writes: a query use case importing the unit of work', () => {
  const content =
    "import { Q } from '@/modules/x/application/queries/q.query';\nimport { U } from '@/modules/x/application/ports/out/unit-of-work.port';\nexport class QUseCase implements QPort {}";
  assert.deepEqual(
    checkFile('backend/src/modules/x/application/use-cases/q.use-case.ts', content, R),
    ['query-writes'],
  );
});

test('query-writes: a command use case may use repositories', () => {
  const content =
    "import { C } from '@/modules/x/application/commands/c.command';\nimport { T } from '@/modules/x/application/ports/out/repositories/t.repository.port';\nexport class CUseCase implements CPort {}";
  assert.deepEqual(
    checkFile('backend/src/modules/x/application/use-cases/c.use-case.ts', content, R),
    [],
  );
});

test('query-writes: a query use case calling another use case', () => {
  const content =
    "import { Q } from '@/modules/x/application/queries/q.query';\nimport { QPort } from '@/modules/x/application/ports/in/q.port';\nimport { CPort } from '@/modules/x/application/ports/in/c.port';\nexport class QUseCase implements QPort {}";
  assert.deepEqual(
    checkFile('backend/src/modules/x/application/use-cases/q.use-case.ts', content, R),
    ['query-writes'],
  );
});

test('query-writes: a query use case may implement its own port', () => {
  const content =
    "import { Q } from '@/modules/x/application/queries/q.query';\nimport { QPort } from '@/modules/x/application/ports/in/q.port';\nimport { R } from '@/modules/x/application/ports/out/readers/r.reader.port';\nexport class QUseCase implements QPort {}";
  assert.deepEqual(
    checkFile('backend/src/modules/x/application/use-cases/q.use-case.ts', content, R),
    [],
  );
});

test('reader-writes: an infrastructure reader that writes', () => {
  for (const call of [
    'save',
    'insert',
    'update',
    'delete',
    'upsert',
    'increment',
    'decrement',
    'remove',
  ]) {
    const content = `export class TypeOrmXReader {\n  run() {\n    return this.manager.${call}(X, {});\n  }\n}`;
    assert.deepEqual(
      checkFile(
        'backend/src/modules/x/infrastructure/readers/typeorm/typeorm-x.reader.ts',
        content,
        R,
      ),
      ['reader-writes'],
      call,
    );
  }
});

test('reader-writes: an infrastructure reader that only reads', () => {
  const content =
    'export class TypeOrmXReader {\n  run() {\n    return this.manager.findOne(X, {});\n  }\n}';
  assert.deepEqual(
    checkFile(
      'backend/src/modules/x/infrastructure/readers/typeorm/typeorm-x.reader.ts',
      content,
      R,
    ),
    [],
  );
});

test('reader-writes: a repository may write', () => {
  const content =
    'export class TypeOrmXRepository {\n  run() {\n    return this.manager.save(X, {});\n  }\n}';
  assert.deepEqual(
    checkFile(
      'backend/src/modules/x/infrastructure/repositories/typeorm/typeorm-x.repository.ts',
      content,
      R,
    ),
    [],
  );
});
