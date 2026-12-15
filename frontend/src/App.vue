<script setup lang="ts">
import { computed, watch } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import { toast } from 'vue-sonner';
import CartSheet from '@/components/cart/CartSheet.vue';
import AppHeader from '@/components/layout/AppHeader.vue';
import PayHeader from '@/components/pay/PayHeader.vue';
import { Toaster } from '@/components/ui/sonner';
import { useAppStore } from '@/store';

const store = useAppStore();
const route = useRoute();
const payHeader = computed(() => route.meta.header === 'pay');

async function reconcileCart() {
  const message: string | null = await store.dispatch('cart/reconcile');
  if (message) toast(message);
}

watch(
  () => store.state.catalog.listed,
  (listed) => {
    if (listed) return reconcileCart();
  },
  { immediate: true },
);
</script>

<template>
  <PayHeader v-if="payHeader" />
  <AppHeader v-else />
  <RouterView />
  <CartSheet />
  <Toaster position="top-center" />
</template>
