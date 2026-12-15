<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import BusyButton from '@/components/checkout/BusyButton.vue';
import { ACTION_BAR_CLASS } from '@/components/pay/action-bar.constants';
import { Button } from '@/components/ui/button';
import type { CartLine } from '@/domain/cart/cart-line';
import { cityNameOf } from '@/domain/checkout/city-name';
import { paymentMessage } from '@/domain/checkout/payment-message';
import { cardSummary, deliverySummary } from '@/domain/checkout/step-summary';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';

const store = useAppStore();
const router = useRouter();

const lines = computed(() => store.getters['cart/lines'] as CartLine[]);
const works = computed(() =>
  lines.value.map((line) => ({
    key: line.product.id,
    text: `${line.product.name} × ${line.quantity}`,
  })),
);
const fresh = computed(() => store.getters['checkout/quoteFresh'] as boolean);
const quote = computed(() => (fresh.value ? store.state.checkout.quote : null));
const cities = computed(() => store.getters['catalog/cities'] as { code: string; name: string }[]);
const delivery = computed(() =>
  deliverySummary(
    store.state.checkout.delivery,
    cityNameOf(cities.value, store.state.checkout.delivery.cityCode),
  ),
);
const card = computed(() => {
  const meta = store.state.checkout.cardMeta;
  return meta ? cardSummary(meta) : '';
});
const total = computed(() => (quote.value ? formatCop(quote.value.totalInCents) : ''));
const payLabel = computed(() => (total.value ? `Pagar ${total.value}` : 'Pagar'));
const navigating = ref(false);
const paying = computed(() => store.state.payment.busy === 'paying' || navigating.value);
const canPay = computed(() => store.getters['payment/canPay'] as boolean);
const quoting = computed(() => store.state.checkout.quoting);
const busy = computed(() => paying.value || quoting.value);
const message = computed(() =>
  paymentMessage(store.state.payment.error, store.state.checkout.quoteError),
);
const staleQuote = computed(() => !fresh.value && !quoting.value);
const payDisabled = computed(() => !canPay.value);
const actionBar = ACTION_BAR_CLASS;

async function pay() {
  const id: string | null = await store.dispatch('payment/pay');
  if (!id) return;
  navigating.value = true;
  await router.replace({ name: 'order', params: { id } });
}

function requote() {
  return store.dispatch('checkout/requestQuote');
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <dl class="flex flex-col gap-3 text-sm">
      <div>
        <dt class="font-pixel text-[10px] uppercase">Obras</dt>
        <dd>
          <ul>
            <li v-for="work in works" :key="work.key">{{ work.text }}</li>
          </ul>
        </dd>
      </div>
      <div>
        <dt class="font-pixel text-[10px] uppercase">Entrega</dt>
        <dd>{{ delivery }}</dd>
      </div>
      <div>
        <dt class="font-pixel text-[10px] uppercase">Tarjeta</dt>
        <dd>{{ card }}</dd>
      </div>
      <div v-if="total">
        <dt class="font-pixel text-[10px] uppercase">Total</dt>
        <dd class="font-pixel text-lg">{{ total }}</dd>
      </div>
    </dl>
    <p v-if="message" role="alert" class="text-sm font-medium text-destructive">{{ message }}</p>
    <div :class="actionBar">
      <Button v-if="staleQuote" type="button" variant="outline" data-testid="requote" @click="requote">
        Reintentar
      </Button>
      <BusyButton
        type="button"
        size="lg"
        class="w-full"
        data-testid="pay"
        :busy="busy"
        busy-label="Procesando…"
        :disabled="payDisabled"
        @click="pay"
      >
        {{ payLabel }}
      </BusyButton>
    </div>
  </div>
</template>
