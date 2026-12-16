import { IdGenerator } from '@/shared/ports/id-generator.port';

export class SequenceIds implements IdGenerator {
  private counter = 0;

  uuid(): string {
    this.counter += 1;
    return `00000000-0000-4000-8000-${this.counter.toString().padStart(12, '0')}`;
  }
}
