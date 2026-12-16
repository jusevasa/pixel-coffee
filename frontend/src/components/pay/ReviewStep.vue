<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import BusyButton from '@/components/checkout/BusyButton.vue';
import { ACTION_BAR_CLASS } from '@/components/pay/action-bar.constants';
import { Button } from '@/components/ui/button';
import { cityNameOf } from '@/domain/checkout/city-name';
import { paymentMessage } from '@/domain/checkout/payment-message';
import { cardSummary, deliverySummary } from '@/domain/checkout/step-summary';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';

const { t } = useI18n();
const store = useAppStore();
const router = useRouter();

const lines = computed(() => store.getters['cart/lines']);
const works = computed(() =>
  lines.value.map((line) => ({
    key: line.product.id,
    text: `${line.product.name} × ${line.quantity}`,
  })),
);
const fresh = computed(() => store.getters['checkout/quoteFresh']);
const quote = computed(() => (fresh.value ? store.state.checkout.quote : null));
const cities = computed(() => store.getters['catalog/cities']);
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
const payLabel = computed(() =>
  total.value ? t('ui.pay.payAmount', { total: total.value }) : t('ui.pay.pay'),
);
const navigating = ref(false);
const paying = computed(() => store.state.payment.busy === 'paying' || navigating.value);
const canPay = computed(() => store.getters['payment/canPay']);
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
        <dt class="font-pixel text-xs uppercase">{{ t('order.works.many') }}</dt>
        <dd>
          <ul>
            <li v-for="work in works" :key="work.key">{{ work.text }}</li>
          </ul>
        </dd>
      </div>
      <div>
        <dt class="font-pixel text-xs uppercase">{{ t('ui.pay.delivery') }}</dt>
        <dd>{{ delivery }}</dd>
      </div>
      <div>
        <dt class="font-pixel text-xs uppercase">{{ t('ui.pay.card') }}</dt>
        <dd>{{ card }}</dd>
      </div>
      <div v-if="total">
        <dt class="font-pixel text-xs uppercase">{{ t('ui.summary.total') }}</dt>
        <dd class="font-pixel text-lg">{{ total }}</dd>
      </div>
    </dl>
    <p v-if="message" role="alert" class="text-sm font-medium text-destructive">{{ message }}</p>
    <div :class="actionBar">
      <Button v-if="staleQuote" type="button" variant="outline" data-testid="requote" @click="requote">
        {{ t('ui.retry') }}
      </Button>
      <BusyButton
        type="button"
        size="lg"
        class="w-full"
        data-testid="pay"
        :busy="busy"
        :busy-label="t('ui.pay.processing')"
        :disabled="payDisabled"
        @click="pay"
      >
        {{ payLabel }}
      </BusyButton>
    </div>
  </div>
</template>
