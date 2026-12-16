<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import OrderResult from '@/components/order/OrderResult.vue';
import OrderSummary from '@/components/pay/OrderSummary.vue';
import { isFinalStatus } from '@/domain/order/order-status';
import { orderAmounts, orderSummaryLines } from '@/domain/order/summary-lines';
import { privateHead } from '@/domain/seo/page-heads';
import { usePageHead } from '@/lib/page-head';
import { useAppStore } from '@/store';

const { t } = useI18n();
const store = useAppStore();
const route = useRoute();
const id = computed(() => String(route.params.id));
const pageWidth = PAGE_WIDTH_CLASS;

usePageHead(() => privateHead(t('seo.order')));
const transaction = computed(() => {
  const current = store.state.payment.transaction;
  return current && current.id === id.value ? current : null;
});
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
  <main class="flex flex-col gap-4 pt-4 pb-8" :class="pageWidth">
    <div class="grid gap-4 md:grid-cols-3 md:items-start md:gap-8">
      <div class="md:col-span-2">
        <OrderResult :order-id="id" />
      </div>
      <aside v-if="transaction" data-testid="order-summary" class="md:sticky md:top-4">
        <OrderSummary :lines="summaryLines" :amounts="amounts" />
      </aside>
    </div>
  </main>
</template>
