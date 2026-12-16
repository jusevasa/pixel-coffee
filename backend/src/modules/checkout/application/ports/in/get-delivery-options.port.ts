import { DeliveryOptions } from '@/modules/checkout/application/ports/in/delivery-options';
import { UseCase } from '@/shared/ports/use-case.port';
import { Result } from '@/shared/types/result.types';

export interface GetDeliveryOptionsPort extends UseCase<void, Result<DeliveryOptions, never>> {}

export const GET_DELIVERY_OPTIONS_PORT = Symbol('GET_DELIVERY_OPTIONS_PORT');
