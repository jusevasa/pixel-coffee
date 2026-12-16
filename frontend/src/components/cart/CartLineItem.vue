<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import QuantityStepper from '@/components/catalog/QuantityStepper.vue';
import { Button } from '@/components/ui/button';
import type { CartLine } from '@/domain/cart/cart-line';
import { formatCop } from '@/domain/money';
import { stockIndicator } from '@/domain/stock/stock-indicator';

const props = defineProps<{ line: CartLine; cap: number; frozen: boolean }>();
const emit = defineEmits<{
  (event: 'update:quantity', value: number): void;
  (event: 'remove'): void;
}>();

const { t } = useI18n();
const removeLabel = computed(() => t('ui.cart.removeLabel', { name: props.line.product.name }));
const unitPrice = computed(() => formatCop(props.line.product.priceInCents));
const lowStockNotice = computed(() => {
  const indicator = stockIndicator(props.line.product.stock, props.line.product.editionSize);
  return indicator.tone === 'low' ? indicator.label : null;
});
</script>

<template>
  <li class="flex gap-3 border-b-2 border-border p-4">
    <img
      :src="line.product.imageUrl"
      alt=""
      width="72"
      height="72"
      loading="lazy"
      class="pixelated block size-18 shrink-0 border-2 border-border bg-paper"
    >
    <div class="flex min-w-0 flex-1 flex-col gap-2">
      <p class="font-pixel text-sm uppercase">{{ line.product.name }}</p>
      <p class="text-sm">{{ unitPrice }}</p>
      <p v-if="lowStockNotice" class="text-sm font-semibold text-terracotta">{{ lowStockNotice }}</p>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <QuantityStepper
          :model-value="line.quantity"
          :item-name="line.product.name"
          :max="cap"
          :disabled="frozen"
          @update:model-value="emit('update:quantity', $event)"
        />
        <Button type="button" variant="link" size="sm" :aria-label="removeLabel" :disabled="frozen" @click="emit('remove')">{{ t('ui.cart.remove') }}</Button>
      </div>
    </div>
  </li>
</template>
