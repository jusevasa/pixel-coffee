<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { useRoute } from 'vue-router';
import OrderResult from '@/components/order/OrderResult.vue';
import { isFinalStatus } from '@/domain/order/order-status';
import { useAppStore } from '@/store';

const store = useAppStore();
const route = useRoute();
const id = computed(() => String(route.params.id));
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
  <main>
    <OrderResult :order-id="id" />
  </main>
</template>
