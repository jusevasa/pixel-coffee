<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import ProductDetailSkeleton from '@/components/catalog/ProductDetailSkeleton.vue';
import QuantityStepper from '@/components/catalog/QuantityStepper.vue';
import StockIndicator from '@/components/catalog/StockIndicator.vue';
import PaymentDetailsDialog from '@/components/checkout/PaymentDetailsDialog.vue';
import SummarySheet from '@/components/checkout/SummarySheet.vue';
import { Button } from '@/components/ui/button';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';
import NotFoundView from './NotFoundView.vue';

const store = useAppStore();
const route = useRoute();
const router = useRouter();

const slug = computed(() => String(route.params.slug));
const product = computed(() => store.getters['catalog/productBySlug'](slug.value));
const soldOut = computed(() => (product.value?.stock ?? 0) <= 0);
const maxQuantity = computed(() => store.getters['checkout/maxQuantity'] as number);
const quantity = computed(() => store.state.checkout.quantity);
const isCurrent = computed(() => store.state.checkout.productId === product.value?.id);
const notFound = computed(() => store.state.catalog.notFound);
const showDetails = computed(() => isCurrent.value && store.state.ui.detailsOpen);
const showSummary = computed(() => isCurrent.value && store.state.checkout.step === 'summary');
const loadFailed = computed(() => store.state.catalog.status === 'error');
const loadError = computed(() => store.state.catalog.error);
const payLabel = computed(() => (soldOut.value ? 'Agotada' : 'Pagar con tarjeta de crédito'));

const deliveryLine = computed(() => {
  const cities = store.getters['catalog/cities'] as { code: string; deliveryFeeInCents: number }[];
  const bogota = cities.find((city) => city.code === 'BOG');
  if (!bogota) return null;
  const others = cities
    .filter((city) => city.code !== 'BOG')
    .map((city) => city.deliveryFeeInCents);
  const rest = others.length > 0 ? Math.max(...others) : bogota.deliveryFeeInCents;
  return `Envío a toda Colombia · Bogotá ${formatCop(bogota.deliveryFeeInCents)} · resto del país ${formatCop(rest)}`;
});

async function ensureDelivery(signal: AbortSignal) {
  if (store.state.catalog.delivery) return;
  try {
    await store.dispatch('catalog/fetchDeliveryOptions', { signal });
  } catch {
    return;
  }
}

let controller: AbortController | null = null;

function begin(): AbortController {
  controller?.abort();
  controller = new AbortController();
  return controller;
}

async function load(signal: AbortSignal) {
  const current = slug.value;
  await store.dispatch('catalog/fetchProduct', { slug: current, signal });
  if (signal.aborted) return;
  const loaded = store.getters['catalog/productBySlug'](current);
  if (!store.state.catalog.notFound && loaded && store.state.catalog.status === 'ready') {
    const orderId = await store.dispatch('checkout/restoreFlow', current);
    if (orderId) {
      await router.replace({ name: 'order', params: { id: orderId } });
      return;
    }
    if (signal.aborted) return;
    await store.dispatch('checkout/selectProduct', loaded);
    await store.dispatch('checkout/setQuantity', store.state.checkout.quantity);
  }
  if (signal.aborted) return;
  await ensureDelivery(signal);
}

function retry() {
  return load(begin().signal);
}

async function showNotice() {
  if (store.state.ui.pendingNotice === null) return;
  const text = await store.dispatch('ui/takeNotice');
  if (text) toast(text);
}

watch(
  slug,
  (_value, _previous, onCleanup) => {
    const current = begin();
    onCleanup(() => current.abort());
    return load(current.signal);
  },
  { immediate: true },
);
onBeforeUnmount(() => controller?.abort());
watch(() => store.state.ui.pendingNotice, showNotice, { immediate: true });

async function setQuantity(value: number) {
  await store.dispatch('checkout/setQuantity', value);
}

async function pay() {
  const shown = product.value;
  if (shown && !isCurrent.value) await store.dispatch('checkout/selectProduct', shown);
  await store.dispatch('checkout/startDetails');
}
</script>

<template>
  <NotFoundView v-if="notFound" />
  <main
    v-else-if="product"
    class="mx-auto grid max-w-240 gap-4 px-4 pt-4 pb-40 md:grid-cols-2 md:gap-8 md:pb-8"
  >
    <div class="md:col-span-2">
      <RouterLink to="/" class="font-pixel text-xs uppercase">‹ Colección</RouterLink>
    </div>
    <div class="border-2 border-border bg-paper shadow-hard">
      <img
        :src="product.imageUrl"
        :alt="product.name"
        width="512"
        height="512"
        loading="eager"
        fetchpriority="high"
        class="pixelated block aspect-square h-auto w-full"
        :class="{ grayscale: soldOut }"
      >
    </div>
    <div class="flex min-w-0 flex-col gap-4">
      <h1 class="font-pixel text-2xl uppercase">{{ product.name }}</h1>
      <p class="text-sm">Lámina impresa 30×30 cm · Edición numerada de {{ product.editionSize }}</p>
      <p>{{ product.description }}</p>
      <StockIndicator :stock="product.stock" :edition-size="product.editionSize" />
      <p class="font-pixel text-2xl">{{ formatCop(product.priceInCents) }}</p>
      <QuantityStepper :model-value="quantity" :max="maxQuantity" :disabled="soldOut" @update:model-value="setQuantity" />
      <div class="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t-2 border-border bg-cream p-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button type="button" size="lg" class="w-full" data-testid="pay-button" :disabled="soldOut" @click="pay">
          {{ payLabel }}
        </Button>
        <p v-if="deliveryLine" class="text-center text-xs md:text-left">{{ deliveryLine }}</p>
      </div>
    </div>
    <PaymentDetailsDialog v-if="showDetails" />
    <SummarySheet v-if="showSummary" />
  </main>
  <main v-else-if="loadFailed" class="mx-auto flex max-w-240 flex-col items-start gap-3 p-4">
    <p>{{ loadError }}</p>
    <Button type="button" data-testid="retry" @click="retry">Reintentar</Button>
  </main>
  <ProductDetailSkeleton v-else />
</template>
