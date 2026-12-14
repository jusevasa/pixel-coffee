<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { useRoute } from 'vue-router';
import OrderResult from '@/components/order/OrderResult.vue';
import { useAppStore } from '@/store';

const FINAL = ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'];

const store = useAppStore();
const route = useRoute();
const id = computed(() => String(route.params.id));
let unmounted = false;

async function load() {
  if (route.name !== 'order') return;
  const current = id.value;
  await store.dispatch('payment/stopPolling');
  const loaded = await store.dispatch('payment/loadTransaction', current);
  if (
    unmounted ||
    route.name !== 'order' ||
    !loaded ||
    current !== id.value ||
    FINAL.includes(loaded.status)
  )
    return;
  await store.dispatch('payment/pollTransaction', current);
}

watch(id, load, { immediate: true });

onBeforeUnmount(() => {
  unmounted = true;
  void store.dispatch('payment/stopPolling');
});
</script>

<template>
  <main>
    <OrderResult :order-id="id" />
  </main>
</template>
