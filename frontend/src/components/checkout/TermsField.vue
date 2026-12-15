<script setup lang="ts">
import { computed, useId } from 'vue';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { useAppStore } from '@/store';
import { errorClass } from './field-classes.constants';

const store = useAppStore();
const checkboxId = useId();
const errorId = `${checkboxId}-error`;

const accepted = computed(() => store.state.checkout.acceptedTerms);
const acceptance = computed(() => store.state.payment.acceptance);
const providerName = computed(() => store.state.payment.providerName ?? 'la pasarela de pago');
const termsFailed = computed(
  () => !acceptance.value && store.state.payment.error === FAILURE_COPY.loadTerms.fallback,
);
const failedCopy = `${FAILURE_COPY.loadTerms.fallback}.`;
const error = computed(() =>
  store.state.checkout.termsTouched
    ? (store.getters['checkout/termsError'] as string | undefined)
    : undefined,
);
const invalid = computed(() => (error.value ? true : undefined));
const describedBy = computed(() => (error.value ? errorId : undefined));

async function onTerms(value: boolean | 'indeterminate') {
  await store.dispatch('checkout/setTerms', value === true);
  await store.dispatch('checkout/touchTerms');
}

function retryTerms() {
  return store.dispatch('payment/loadAcceptanceLinks');
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-start gap-3">
      <Checkbox
        :id="checkboxId"
        data-testid="terms-checkbox"
        class="mt-0.5"
        :model-value="accepted"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        @update:model-value="onTerms"
      />
      <Label :for="checkboxId" data-testid="terms-label" class="block text-sm leading-snug font-normal">
        <template v-if="acceptance">
          Acepto los
          <a :href="acceptance.acceptancePermalink" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2">términos y condiciones</a>
          y la
          <a :href="acceptance.personalAuthPermalink" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2">autorización de datos personales</a>
          de {{ providerName }}
        </template>
        <template v-else>
          Acepto los términos y condiciones y la autorización de datos personales de {{ providerName }}
        </template>
      </Label>
    </div>
    <p v-if="termsFailed" class="text-xs">
      {{ failedCopy }}
      <button
        type="button"
        class="underline underline-offset-2 hover:text-primary"
        data-testid="terms-retry"
        @click="retryTerms"
      >
        Reintentar
      </button>
    </p>
    <p v-if="error" :id="errorId" :class="errorClass">{{ error }}</p>
  </div>
</template>
