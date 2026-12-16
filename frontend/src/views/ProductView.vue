<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import ProductDetailSkeleton from '@/components/catalog/ProductDetailSkeleton.vue';
import QuantityStepper from '@/components/catalog/QuantityStepper.vue';
import StockIndicator from '@/components/catalog/StockIndicator.vue';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import { Button } from '@/components/ui/button';
import { ADD_NOTICE } from '@/domain/cart/add-notice.map';
import { formatCop } from '@/domain/money';
import { loadingHead, notFoundHead, productHead } from '@/domain/seo/page-heads';
import { obraTransitionStyle } from '@/lib/obra-transition';
import { usePageHead } from '@/lib/page-head';
import { useAppStore } from '@/store';
import type { AddResult } from '@/store/modules/cart';
import NotFoundView from './NotFoundView.vue';

const { t } = useI18n();
const store = useAppStore();
const route = useRoute();
const router = useRouter();

const slug = computed(() => String(route.params.slug));
const product = computed(() => store.getters['catalog/productBySlug'](slug.value));
const transitionStyle = computed(() => obraTransitionStyle(slug.value));
const soldOut = computed(() => (product.value?.stock ?? 0) <= 0);
const cap = computed(() => (product.value ? store.getters['cart/capFor'](product.value.id) : 0));
const chosen = ref(1);
const quantity = computed(() => Math.max(1, Math.min(chosen.value, cap.value)));
const notFound = computed(() => store.state.catalog.notFound);
const loadFailed = computed(() => store.state.catalog.status === 'error');
const loadError = computed(() => store.state.catalog.error);
const frozen = computed(() => store.state.payment.payAttempted);
const addDisabled = computed(() => soldOut.value || frozen.value);
const addLabel = computed(() => (soldOut.value ? t('domain.stock.soldOut') : t('ui.product.add')));

usePageHead((origin) => {
  if (notFound.value) return notFoundHead();
  if (product.value) return productHead(product.value, origin);
  return loadingHead();
});

const deliveryLine = computed(() => {
  const cities = store.getters['catalog/cities'];
  const bogota = cities.find((city) => city.code === 'BOG');
  if (!bogota) return null;
  const others = cities
    .filter((city) => city.code !== 'BOG')
    .map((city) => city.deliveryFeeInCents);
  const rest = others.length > 0 ? Math.max(...others) : bogota.deliveryFeeInCents;
  return t('ui.product.delivery', {
    bogota: formatCop(bogota.deliveryFeeInCents),
    rest: formatCop(rest),
  });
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
  await store.dispatch('catalog/fetchProduct', { slug: slug.value, signal });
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
    chosen.value = 1;
    const current = begin();
    onCleanup(() => current.abort());
    return load(current.signal);
  },
  { immediate: true },
);
onBeforeUnmount(() => controller?.abort());
watch(() => store.state.ui.pendingNotice, showNotice, { immediate: true });

function cameFromCollection() {
  const back = router.options.history.state.back;
  return typeof back === 'string' && router.resolve(back).name === 'collection';
}

function backToCollection(event: MouseEvent) {
  const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  if (modified || event.button !== 0 || !cameFromCollection()) return;
  event.preventDefault();
  router.back();
}

function setQuantity(value: number) {
  chosen.value = value;
}

async function addToCart() {
  const shown = product.value;
  if (!shown) return;
  const result: AddResult = await store.dispatch('cart/add', {
    productId: shown.id,
    quantity: quantity.value,
  });
  const notice = ADD_NOTICE[result](cap.value);
  if (notice) toast(notice);
  await store.dispatch('ui/openCart');
}
</script>

<template>
  <NotFoundView v-if="notFound" />
  <main
    v-else-if="product"
    class="grid gap-4 pt-4 pb-40 md:grid-cols-2 md:gap-8 md:pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12"
    :class="PAGE_WIDTH_CLASS"
  >
    <nav :aria-label="t('ui.product.breadcrumb')" class="md:col-span-2">
      <RouterLink to="/" class="font-pixel text-xs uppercase" @click.capture="backToCollection"><span aria-hidden="true">‹ </span>{{ t('ui.catalog.collection') }}</RouterLink>
    </nav>
    <div class="border-2 border-border bg-paper shadow-hard">
      <img
        :src="product.imageUrl"
        :alt="product.name"
        :style="transitionStyle"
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
      <p class="text-sm">{{ t('ui.product.format', { edition: product.editionSize }) }}</p>
      <p>{{ product.description }}</p>
      <StockIndicator :stock="product.stock" :edition-size="product.editionSize" />
      <p class="font-pixel text-2xl">{{ formatCop(product.priceInCents) }}</p>
      <QuantityStepper :model-value="quantity" :max="cap" :disabled="soldOut" @update:model-value="setQuantity" />
      <div class="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t-2 border-border bg-cream p-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button type="button" size="lg" class="w-full" data-testid="add-to-cart" :disabled="addDisabled" @click="addToCart">
          {{ addLabel }}
        </Button>
        <p v-if="deliveryLine" class="text-center text-xs md:text-left">{{ deliveryLine }}</p>
      </div>
    </div>
  </main>
  <main v-else-if="loadFailed" class="flex flex-col items-start gap-3 py-4" :class="PAGE_WIDTH_CLASS">
    <p>{{ loadError }}</p>
    <Button type="button" data-testid="retry" @click="retry">{{ t('ui.retry') }}</Button>
  </main>
  <ProductDetailSkeleton v-else />
</template>
