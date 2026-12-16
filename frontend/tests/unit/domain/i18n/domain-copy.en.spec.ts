import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateCard } from '@/domain/card/card-validation';
import { installmentsLabel } from '@/domain/card/installments-label';
import { ADD_NOTICE } from '@/domain/cart/add-notice.map';
import { cappedNotice, describeChanges, fullCartNotice } from '@/domain/cart/cart-copy';
import { copiesLeftLabel } from '@/domain/catalog/copies-left';
import { worksCountLine } from '@/domain/catalog/works-count';
import { paymentMessage } from '@/domain/checkout/payment-message';
import { cardSummary } from '@/domain/checkout/step-summary';
import { validateTerms } from '@/domain/checkout/terms';
import { validateDelivery } from '@/domain/delivery/delivery-validation';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { copiesLabel, orderNotice, workLine } from '@/domain/order/copies';
import { deliveryEstimate } from '@/domain/order/delivery-estimate';
import { orderMessage, reviewMessage, worksLabel } from '@/domain/order/order-message';
import { DECLINED_REASON, ORDER_VIEW_COPY, STATUS_LABEL } from '@/domain/order/order-view.map';
import { emptyResultsMessage } from '@/domain/search/empty-results';
import { FILTER_CHIPS } from '@/domain/search/filter-chips';
import { resultsCountLabel } from '@/domain/search/results-count';
import { stockIndicator } from '@/domain/stock/stock-indicator';
import { setI18nLocale } from '@/i18n';
import { describeFailure } from '@/services/errors/describe-failure';

const NOW = new Date('2026-12-14T12:00:00Z');

describe('domain copy in English', () => {
  beforeEach(() => {
    setI18nLocale('en');
  });

  afterEach(() => {
    setI18nLocale('es');
  });

  it('counts works with words up to twelve', () => {
    expect(worksCountLine(1)).toBe('One work, each copy numbered.');
    expect(worksCountLine(3)).toBe('Three works, each copy numbered.');
    expect(worksCountLine(13)).toBe('13 works, each copy numbered.');
  });

  it('describes cart limits and adjustments', () => {
    expect(cappedNotice(1)).toBe('You can only take 1 copy of this work');
    expect(cappedNotice(3)).toBe('You can only take 3 copies of this work');
    expect(fullCartNotice()).toBe('Your cart already has 10 different works');
    expect(ADD_NOTICE.full(10)).toBe('Your cart already has 10 different works');
    expect(
      describeChanges([
        { name: 'Aurora', kind: 'removed', quantity: 0 },
        { name: 'Tinto', kind: 'reduced', quantity: 2 },
      ]),
    ).toBe('We adjusted your cart: Aurora sold out. Tinto dropped to 2 copies.');
  });

  it('labels copies, owned copies and remaining stock', () => {
    expect(copiesLabel([3])).toBe('copy #3');
    expect(copiesLabel([3, 5, 7])).toBe('copies #3, #5 and #7');
    expect(workLine({ name: 'Aurora', copies: [], quantity: 2 })).toBe('Aurora · 2 copies');
    expect(orderNotice([{ name: 'Aurora', copies: [3] }])).toBe('Aurora: copy #3 is yours.');
    expect(orderNotice([{ name: 'Tinto', copies: [3, 5] }])).toBe(
      'Tinto: copies #3 and #5 are yours.',
    );
    expect(copiesLeftLabel(aProduct({ name: 'Aurora', stock: 1 }))).toBe('Aurora · 1 left');
    expect(copiesLeftLabel(aProduct({ name: 'Aurora', stock: 4 }))).toBe('Aurora · 4 left');
  });

  it('labels installments and the card summary', () => {
    expect(installmentsLabel(1)).toBe('1 installment');
    expect(installmentsLabel(6)).toBe('6 installments');
    expect(cardSummary({ brand: 'VISA', last4: '4242', installments: 1 })).toBe(
      'VISA •••• 4242 · 1 installment',
    );
  });

  it('explains card errors', () => {
    expect(
      validateCard({ number: '', holder: '', expiry: '13/99', cvc: '', installments: 0 }, NOW),
    ).toEqual({
      number: 'Enter the card number',
      holder: 'Enter the name as it appears on the card',
      expiry: 'Use the MM/YY format',
      cvc: 'The CVC has 3 digits',
      installments: 'Choose between 1 and 36 installments',
    });
  });

  it('explains delivery and terms errors', () => {
    const errors = validateDelivery(
      {
        fullName: '',
        email: 'x',
        phone: '1',
        cityCode: 'ZZZ',
        addressLine: 'a',
        addressDetail: 'x'.repeat(121),
      },
      ['BOG'],
    );
    expect(errors).toEqual({
      fullName: 'Enter your full name',
      email: 'Invalid email',
      phone: 'Colombian mobile number, 10 digits starting with 3',
      cityCode: 'Choose a city from the list',
      addressLine: 'Enter the full address',
      addressDetail: 'Up to 120 characters',
    });
    expect(validateTerms(false)).toBe('You must accept the terms to continue');
  });

  it('labels search results and filters', () => {
    expect(resultsCountLabel(1)).toBe('1 work found');
    expect(resultsCountLabel(4)).toBe('4 works found');
    expect(emptyResultsMessage('gato')).toBe('No works match “gato”');
    expect(emptyResultsMessage('')).toBe('No works match these filters');
    expect(FILTER_CHIPS.map((chip) => chip.label)).toEqual([
      'All',
      'Available',
      'Last copies',
      'Up to $70.000',
    ]);
  });

  it('labels stock', () => {
    expect(stockIndicator(0, 10).label).toBe('Sold out');
    expect(stockIndicator(1, 10).label).toBe('Last one!');
    expect(stockIndicator(3, 10).label).toBe('Last 3!');
    expect(stockIndicator(8, 10).label).toBe('8 of 10 left');
  });

  it('estimates delivery', () => {
    expect(deliveryEstimate('BOG')).toBe('2 to 3 business days');
    expect(deliveryEstimate('MED')).toBe('4 to 6 business days');
  });

  it('writes the order views', () => {
    expect(ORDER_VIEW_COPY.approved.title).toBe('Payment approved!');
    expect(ORDER_VIEW_COPY.declined.buttons).toEqual({
      retry: 'Try another card',
      back: 'Back to the shop',
    });
    expect(ORDER_VIEW_COPY.network.title).toBe("We couldn't check your order");
    expect(orderMessage('approved', 2)).toBe(
      'Your prints have an owner now. Keep your order number.',
    );
    expect(reviewMessage(1)).toBe(
      'Your payment was approved, but the last copy sold while you were paying. Your order is under review.',
    );
    expect(worksLabel(2)).toBe('Works');
    expect(DECLINED_REASON.DECLINED).toBe("Your bank didn't approve the transaction");
    expect(STATUS_LABEL.VOIDED).toBe('Voided');
  });

  it('describes failures', () => {
    expect(describeFailure('quote', anApiError(409, 'OUT_OF_STOCK'))).toBe(
      'Not enough copies available',
    );
    expect(FAILURE_COPY.loadCatalog.fallback).toBe("We couldn't load the collection");
  });

  it('hides the terms loading error whatever language it was written in', () => {
    const inEnglish = FAILURE_COPY.loadTerms.fallback;
    setI18nLocale('es');
    const inSpanish = FAILURE_COPY.loadTerms.fallback;
    expect(paymentMessage(inEnglish, 'q')).toBe('q');
    setI18nLocale('en');
    expect(paymentMessage(inSpanish, 'q')).toBe('q');
    expect(inEnglish).not.toBe(inSpanish);
  });
});
