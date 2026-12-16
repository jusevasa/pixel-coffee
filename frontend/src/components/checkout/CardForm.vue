<script setup lang="ts">
import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  SelectContent,
  SelectItem,
  Select as SelectRoot,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { BRAND_NAMES } from '@/domain/card/brand-names';
import { cvcLength } from '@/domain/card/card.constants';
import type { CardField } from '@/domain/card/card.types';
import { formatExpiry } from '@/domain/card/card-expiry';
import { formatCardNumber } from '@/domain/card/card-number';
import { installmentsLabel } from '@/domain/card/installments-label';
import { useAppStore } from '@/store';
import CardPreview from './CardPreview.vue';
import { errorClass, fieldClass, labelClass } from './field-classes.constants';

const { t } = useI18n();
const store = useAppStore();
const ids = {
  number: useId(),
  holder: useId(),
  expiry: useId(),
  cvc: useId(),
  installments: useId(),
};
const hintId = useId();

const card = computed(() => store.state.checkout.card);
const brand = computed(() => store.getters['checkout/card/brand']);
const errors = computed(() => store.getters['checkout/card/visibleErrors']);
const ready = computed(
  () => Boolean(store.state.payment.cardToken) && !store.getters['checkout/card/hasSecrets'],
);
const meta = computed(() => store.state.checkout.cardMeta);
const readyLabel = computed(() => {
  if (!meta.value) return t('ui.card.ready');
  return t('ui.card.readyWith', { brand: BRAND_NAMES[meta.value.brand], last4: meta.value.last4 });
});
const brandLabel = computed(() => {
  if (brand.value === null) return '';
  return brand.value === 'AMEX' ? 'AMEX' : BRAND_NAMES[brand.value];
});
const cvcMax = computed(() => cvcLength(brand.value));
const numberDescribedBy = computed(() =>
  [hintId, describedBy('number')].filter((id) => id !== undefined).join(' '),
);
const installmentOptions = Array.from({ length: 36 }, (_, index) => index + 1);

function errorId(field: CardField): string {
  return `${ids[field]}-error`;
}

function describedBy(field: CardField): string | undefined {
  return errors.value[field] ? errorId(field) : undefined;
}

function invalid(field: CardField): true | undefined {
  return errors.value[field] ? true : undefined;
}

function update(patch: Record<string, string | number>) {
  return store.dispatch('checkout/card/update', patch);
}

function touch(field: CardField) {
  return store.dispatch('checkout/card/touch', field);
}

async function onNumber(event: Event) {
  const input = event.target as HTMLInputElement;
  const formatted = formatCardNumber(input.value);
  input.value = formatted;
  await update({ number: formatted });
  if (card.value.cvc.length > cvcMax.value)
    await update({ cvc: card.value.cvc.slice(0, cvcMax.value) });
}

async function onExpiry(event: Event) {
  const input = event.target as HTMLInputElement;
  const formatted = formatExpiry(input.value, card.value.expiry);
  input.value = formatted;
  await update({ expiry: formatted });
}

async function onCvc(event: Event) {
  const input = event.target as HTMLInputElement;
  const digits = input.value.replace(/\D/g, '').slice(0, cvcMax.value);
  input.value = digits;
  await update({ cvc: digits });
}

async function onHolder(event: Event) {
  await update({ holder: (event.target as HTMLInputElement).value });
}

async function onInstallments(value: unknown) {
  await update({ installments: Number(value) });
}

async function onInstallmentsOpen(open: boolean) {
  if (!open) await touch('installments');
}

function useAnother() {
  return store.dispatch('checkout/editStep', 'card');
}
</script>

<template>
  <div v-if="ready" class="flex flex-col items-start gap-3 border-2 border-border bg-paper p-4">
    <p class="font-pixel text-xs uppercase" data-testid="card-ready">{{ readyLabel }}</p>
    <button
      type="button"
      class="text-sm underline underline-offset-4 hover:text-primary"
      data-testid="use-another-card"
      @click="useAnother"
    >
      {{ t('ui.card.useAnother') }}
    </button>
  </div>
  <div v-else class="flex flex-col gap-4">
    <CardPreview :number="card.number" :holder="card.holder" :expiry="card.expiry" :brand="brand" />
    <div class="flex flex-col gap-1">
      <label :for="ids.number" :class="labelClass">{{ t('ui.card.number') }}</label>
      <div class="relative">
        <input
          :id="ids.number"
          type="text"
          inputmode="numeric"
          autocomplete="cc-number"
          placeholder="1234 5678 9012 3456"
          :class="[fieldClass, 'pr-24']"
          :value="card.number"
          :aria-invalid="invalid('number')"
          :aria-describedby="numberDescribedBy"
          @input="onNumber"
          @blur="touch('number')"
        >
        <span
          v-if="brandLabel"
          data-testid="brand-label"
          class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-pixel text-xs text-primary"
        >{{ brandLabel }}</span>
      </div>
      <p :id="hintId" class="text-xs text-coffee/70">{{ t('ui.card.hint') }}</p>
      <p v-if="errors.number" :id="errorId('number')" :class="errorClass">{{ errors.number }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.holder" :class="labelClass">{{ t('ui.card.holder') }}</label>
      <input
        :id="ids.holder"
        type="text"
        autocomplete="cc-name"
        maxlength="120"
        :class="fieldClass"
        :value="card.holder"
        :aria-invalid="invalid('holder')"
        :aria-describedby="describedBy('holder')"
        @input="onHolder"
        @blur="touch('holder')"
      >
      <p v-if="errors.holder" :id="errorId('holder')" :class="errorClass">{{ errors.holder }}</p>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div class="flex min-w-0 flex-col gap-1">
        <label :for="ids.expiry" :class="labelClass">{{ t('ui.card.expiry') }}</label>
        <input
          :id="ids.expiry"
          type="text"
          inputmode="numeric"
          autocomplete="cc-exp"
          :placeholder="t('ui.card.expiryPlaceholder')"
          :class="fieldClass"
          :value="card.expiry"
          :aria-invalid="invalid('expiry')"
          :aria-describedby="describedBy('expiry')"
          @input="onExpiry"
          @blur="touch('expiry')"
        >
        <p v-if="errors.expiry" :id="errorId('expiry')" :class="errorClass">{{ errors.expiry }}</p>
      </div>
      <div class="flex min-w-0 flex-col gap-1">
        <label :for="ids.cvc" :class="labelClass">CVC</label>
        <input
          :id="ids.cvc"
          type="text"
          inputmode="numeric"
          autocomplete="cc-csc"
          :maxlength="cvcMax"
          :class="fieldClass"
          :value="card.cvc"
          :aria-invalid="invalid('cvc')"
          :aria-describedby="describedBy('cvc')"
          @input="onCvc"
          @blur="touch('cvc')"
        >
        <p v-if="errors.cvc" :id="errorId('cvc')" :class="errorClass">{{ errors.cvc }}</p>
      </div>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.installments" :class="labelClass">{{ t('ui.card.installments') }}</label>
      <SelectRoot
        :model-value="String(card.installments)"
        @update:model-value="onInstallments"
        @update:open="onInstallmentsOpen"
      >
        <SelectTrigger
          :id="ids.installments"
          :class="fieldClass"
          :aria-invalid="invalid('installments')"
          :aria-describedby="describedBy('installments')"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" class="max-h-52 motion-reduce:animate-none">
          <SelectItem v-for="count in installmentOptions" :key="count" :value="String(count)">
            {{ installmentsLabel(count) }}
          </SelectItem>
        </SelectContent>
      </SelectRoot>
      <p v-if="errors.installments" :id="errorId('installments')" :class="errorClass">{{ errors.installments }}</p>
    </div>
  </div>
</template>
