<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterView, useRoute } from 'vue-router';
import { toast } from 'vue-sonner';
import CartSheet from '@/components/cart/CartSheet.vue';
import AppHeader from '@/components/layout/AppHeader.vue';
import PayHeader from '@/components/pay/PayHeader.vue';
import { Toaster } from '@/components/ui/sonner';
import { focusContent } from '@/lib/route-focus';
import { CONTENT_ID } from '@/lib/route-focus.constants';
import { useAppStore } from '@/store';

const { t } = useI18n();
const store = useAppStore();
const route = useRoute();
const payHeader = computed(() => route.meta.header === 'pay');

function skipToContent() {
  focusContent(document);
}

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
  <a
    :href="`#${CONTENT_ID}`"
    class="sr-only z-50 border-2 border-border bg-paper px-4 py-2 font-pixel text-xs uppercase shadow-hard focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    @click.prevent="skipToContent"
  >{{ t('a11y.skipToContent') }}</a>
  <PayHeader v-if="payHeader" />
  <AppHeader v-else />
  <div :id="CONTENT_ID" tabindex="-1" class="outline-none">
    <RouterView />
  </div>
  <CartSheet />
  <Toaster position="top-center" />
</template>
