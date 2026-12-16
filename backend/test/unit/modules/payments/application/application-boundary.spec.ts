import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

describe('payments application boundary', () => {
  it('the application layer of payments does not mention Acquirer', () => {
    const dir = path.resolve(process.cwd(), 'src/modules/payments/application');
    const offenders = readdirSync(dir, { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('.ts'))
      .filter((file) => /acquirer/i.test(readFileSync(path.join(dir, file), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
