import { FINALIZE_OUTCOME_HANDLERS } from '@/modules/checkout/application/use-cases/finalize-outcome-handlers.map';

describe('FINALIZE_OUTCOME_HANDLERS', () => {
  it('has a handler for every outcome kind', () => {
    expect(Object.keys(FINALIZE_OUTCOME_HANDLERS).sort()).toEqual([
      'expire',
      'gateway',
      'rejected',
    ]);
  });
});
