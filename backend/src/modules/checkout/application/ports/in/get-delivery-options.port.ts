import { DeliveryOptions } from '@/modules/checkout/application/ports/in/delivery-options';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface GetDeliveryOptionsPort extends UseCase<void, Result<DeliveryOptions, never>> {}

export const GET_DELIVERY_OPTIONS_PORT = Symbol('GET_DELIVERY_OPTIONS_PORT');
