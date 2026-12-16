<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { formatCop } from '@/domain/money';
import { stockIndicator } from '@/domain/stock/stock-indicator';
import { obraTransitionStyle } from '@/lib/obra-transition';
import type { Product } from '@/services/types/product';

const props = defineProps<{ product: Product }>();

const { t } = useI18n();
const transitionStyle = computed(() => obraTransitionStyle(props.product.slug));
const soldOut = computed(() => props.product.stock <= 0);
const indicator = computed(() => stockIndicator(props.product.stock, props.product.editionSize));
const stockToneClass = computed(() =>
  indicator.value.tone === 'low' ? 'font-semibold text-terracotta' : 'text-coffee/70',
);
const stockLabel = computed(() =>
  indicator.value.tone === 'normal'
    ? t('ui.catalog.left', { n: props.product.stock })
    : indicator.value.label,
);
</script>

<template>
  <RouterLink
    :to="`/obras/${product.slug}`"
    class="group block min-w-0 border-2 border-border bg-paper shadow-hard outline-none transition-[translate,box-shadow] duration-150 ease-[steps(3)] motion-reduce:transition-none motion-safe:hover:-translate-x-0.75 motion-safe:hover:-translate-y-0.75 hover:shadow-hard-lift motion-safe:focus-visible:-translate-x-0.75 motion-safe:focus-visible:-translate-y-0.75 focus-visible:shadow-hard-lift focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
  >
    <div class="relative overflow-hidden border-b-2 border-border" :style="transitionStyle">
      <img
        :src="product.imageUrl"
        alt=""
        width="512"
        height="512"
        loading="lazy"
        class="pixelated block aspect-square h-auto w-full transition-transform duration-150 ease-[steps(3)] motion-safe:group-hover:scale-108 motion-safe:group-focus-visible:scale-108"
        :class="{ 'opacity-60 grayscale': soldOut }"
      >
      <span
        v-if="soldOut"
        class="absolute top-2 left-2 border-2 border-border bg-paper px-2 py-0.5 font-pixel text-xs uppercase"
      >{{ t('domain.stock.soldOut') }}</span>
    </div>
    <div class="flex flex-col gap-1 p-2 lg:gap-1.5 lg:p-3">
      <span class="truncate text-xs font-semibold lg:text-sm">{{ product.name }}</span>
      <div class="flex items-center justify-between gap-2">
        <span class="font-pixel text-xs lg:text-sm">{{ formatCop(product.priceInCents) }}</span>
        <span
          data-testid="stock-label"
          class="text-xs"
          :class="stockToneClass"
        >{{ stockLabel }}</span>
      </div>
    </div>
  </RouterLink>
</template>
