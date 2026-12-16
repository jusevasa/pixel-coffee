import {
  sourcesFor,
  TRANSITION_SOURCES,
} from '@/modules/checkout/domain/maps/transaction-transitions.map';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

describe('transaction transitions', () => {
  it('sourcesFor approved includes expired', () => {
    expect(sourcesFor(TransactionStatus.Approved)).toEqual(['PENDING', 'EXPIRED']);
  });

  it.each([
    TransactionStatus.Declined,
    TransactionStatus.Voided,
    TransactionStatus.Error,
    TransactionStatus.Expired,
  ])('sourcesFor %s only comes from pending', (target) => {
    expect(sourcesFor(target)).toEqual(['PENDING']);
  });

  it('sourcesFor pending is empty', () => {
    expect(sourcesFor(TransactionStatus.Pending)).toEqual([]);
  });

  it.each([
    [TransactionStatus.Approved, ['PENDING', 'EXPIRED']],
    [TransactionStatus.Declined, ['PENDING']],
    [TransactionStatus.Voided, ['PENDING']],
    [TransactionStatus.Error, ['PENDING']],
    [TransactionStatus.Expired, ['PENDING']],
    [TransactionStatus.Pending, []],
  ])('%s can be reached from %j', (target, sources) => {
    expect(sourcesFor(target)).toEqual(sources);
  });

  it('sourcesFor reads from the transition map', () => {
    expect(sourcesFor(TransactionStatus.Approved)).toBe(
      TRANSITION_SOURCES[TransactionStatus.Approved],
    );
  });
});
