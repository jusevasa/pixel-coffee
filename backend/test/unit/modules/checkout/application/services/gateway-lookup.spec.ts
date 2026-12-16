import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FakePaymentGatewayRegistry } from '@test/fakes/fake-payment-gateway-registry';
import { lookupGatewayTransaction } from '@/modules/checkout/application/services/gateway-lookup';
import { ok } from '@/shared/utils/result';

describe('lookupGatewayTransaction', () => {
  it('finds by gateway id when the transaction already has one', async () => {
    const gateway = new FakePaymentGateway();
    const byId = jest.spyOn(gateway, 'findById');
    const byReference = jest.spyOn(gateway, 'findByReference');
    await lookupGatewayTransaction(new FakePaymentGatewayRegistry([gateway]), {
      reference: 'PC-1',
      gatewayTransactionId: 'gw-1',
      paymentProvider: 'acquirer',
    });
    expect(byId).toHaveBeenCalledWith('gw-1');
    expect(byReference).not.toHaveBeenCalled();
  });

  it('finds by reference when the transaction has no gateway id yet', async () => {
    const gateway = new FakePaymentGateway();
    const byId = jest.spyOn(gateway, 'findById');
    const byReference = jest.spyOn(gateway, 'findByReference').mockResolvedValue(ok(null));
    const result = await lookupGatewayTransaction(new FakePaymentGatewayRegistry([gateway]), {
      reference: 'PC-1',
      gatewayTransactionId: null,
      paymentProvider: 'acquirer',
    });
    expect(byReference).toHaveBeenCalledWith('PC-1');
    expect(byId).not.toHaveBeenCalled();
    expect(result).toEqual(ok(null));
  });

  it('asks the gateway that charged the transaction, not the active one', async () => {
    const active = new FakePaymentGateway('fake-a', 'Fake A');
    const charging = new FakePaymentGateway('fake-b', 'Fake B');
    const activeLookup = jest.spyOn(active, 'findById');
    const chargingLookup = jest.spyOn(charging, 'findById');
    const registry = new FakePaymentGatewayRegistry([active, charging], 'fake-a');
    await lookupGatewayTransaction(registry, {
      reference: 'PC-1',
      gatewayTransactionId: 'gw-1',
      paymentProvider: 'fake-b',
    });
    expect(chargingLookup).toHaveBeenCalledWith('gw-1');
    expect(activeLookup).not.toHaveBeenCalled();
  });

  it('answers GatewayUnavailable when no gateway is registered for the provider', async () => {
    const result = await lookupGatewayTransaction(
      new FakePaymentGatewayRegistry([new FakePaymentGateway()]),
      { reference: 'PC-1', gatewayTransactionId: 'gw-1', paymentProvider: 'retired' },
    );
    expect(!result.ok && result.error.kind).toBe('GatewayUnavailable');
  });
});
