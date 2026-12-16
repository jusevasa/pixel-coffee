import { Logger } from '@nestjs/common';
import { FixedClock } from '@test/fakes/fixed-clock';
import { AppConfig } from '@/config/app-config';
import { ReconcilePendingPort } from '@/modules/checkout/application/ports/in/reconcile-pending.port';
import { ReconciliationJob } from '@/modules/checkout/infrastructure/jobs/reconciliation.job';

describe('ReconciliationJob', () => {
  const clock = new FixedClock('2026-12-13T10:00:00.000Z');
  let execute: jest.Mock;

  function build(enabled: boolean): ReconciliationJob {
    execute = jest.fn().mockResolvedValue({ resolved: 1, expired: 0, skipped: 0 });
    return new ReconciliationJob({ execute } as unknown as ReconcilePendingPort, clock, {
      reconciliationEnabled: enabled,
    } as AppConfig);
  }

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('run does nothing when reconciliation is disabled', async () => {
    await build(false).run();
    expect(execute).not.toHaveBeenCalled();
  });

  it('run reconciles with the clock time when enabled', async () => {
    await build(true).run();
    expect(execute).toHaveBeenCalledWith({ now: clock.now() });
  });
});
