<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import OrderResult from '@/components/order/OrderResult.vue';
import OrderSummary from '@/components/pay/OrderSummary.vue';
import { isFinalStatus, keepsOrderSummary } from '@/domain/order/order-status';
import { orderAmounts, orderSummaryLines } from '@/domain/order/summary-lines';
import { privateHead } from '@/domain/seo/page-heads';
import { usePageHead } from '@/lib/page-head';
import { useAppStore } from '@/store';

const { t } = useI18n();
const store = useAppStore();
const route = useRoute();
const id = computed(() => String(route.params.id));

usePageHead(() => privateHead(t('seo.order')));
const transaction = computed(() => store.getters['payment/transactionFor'](id.value));
const showSummary = computed(() => keepsOrderSummary(transaction.value?.status ?? null));
const resultClass = computed(() => ({
  'md:col-span-2': showSummary.value,
  'md:col-span-3 md:mx-auto md:w-full md:max-w-2xl': !showSummary.value,
}));
const summaryLines = computed(() => orderSummaryLines(transaction.value?.items ?? []));
const amounts = computed(() => (transaction.value ? orderAmounts(transaction.value) : null));
let controller: AbortController | null = null;

async function load() {
  if (route.name !== 'order') return;
  const current = id.value;
  controller?.abort();
  const attempt = new AbortController();
  controller = attempt;
  const { signal } = attempt;
  await store.dispatch('payment/stopPolling');
  const loaded = await store.dispatch('payment/loadTransaction', { id: current, signal });
  if (
    signal.aborted ||
    route.name !== 'order' ||
    !loaded ||
    current !== id.value ||
    isFinalStatus(loaded.status)
  )
    return;
  await store.dispatch('payment/pollTransaction', current);
}

watch(id, load, { immediate: true });

onBeforeUnmount(() => {
  controller?.abort();
  void store.dispatch('payment/stopPolling');
});
</script>

<template>
  <main class="flex flex-col gap-4 pt-4 pb-8" :class="PAGE_WIDTH_CLASS">
    <div class="grid gap-4 md:grid-cols-3 md:items-start md:gap-8">
      <div data-testid="order-result" :class="resultClass">
        <OrderResult :order-id="id" />
      </div>
      <aside v-if="showSummary" data-testid="order-summary" class="md:sticky md:top-4">
        <OrderSummary :lines="summaryLines" :amounts="amounts" />
      </aside>
    </div>
  </main>
</template>
