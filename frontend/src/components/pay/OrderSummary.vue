<script setup lang="ts">
import { computed } from 'vue';
import type { CartLine } from '@/domain/cart/cart-line';
import { formatCop } from '@/domain/money';
import type { Quote } from '@/services/types/quote';

const props = defineProps<{
  lines: CartLine[];
  quote: Quote | null;
  baseFeeInCents?: number | null;
}>();

const rows = computed(() =>
  props.lines.map((line) => ({
    key: line.product.id,
    label: `${line.product.name} × ${line.quantity}`,
    price: formatCop(line.subtotalInCents),
  })),
);
const subtotal = computed(() =>
  formatCop(
    props.quote?.subtotalInCents ??
      props.lines.reduce((sum, line) => sum + line.subtotalInCents, 0),
  ),
);
const baseFee = computed(() => {
  const cents = props.quote?.baseFeeInCents ?? props.baseFeeInCents;
  return typeof cents === 'number' ? formatCop(cents) : null;
});
const shipping = computed(() =>
  props.quote
    ? { label: `Envío · ${props.quote.cityName}`, price: formatCop(props.quote.deliveryFeeInCents) }
    : null,
);
const total = computed(() => (props.quote ? formatCop(props.quote.totalInCents) : null));
</script>

<template>
  <section class="flex flex-col gap-3 border-2 border-border bg-paper p-4 shadow-hard">
    <h2 class="font-pixel text-sm uppercase">Tu pedido</h2>
    <ul class="flex flex-col gap-2 text-sm">
      <li v-for="row in rows" :key="row.key" class="flex justify-between gap-3">
        <span class="min-w-0">{{ row.label }}</span>
        <span>{{ row.price }}</span>
      </li>
    </ul>
    <dl class="flex flex-col gap-1 border-t-2 border-border pt-3 text-sm">
      <div class="flex justify-between gap-3">
        <dt>Subtotal</dt>
        <dd>{{ subtotal }}</dd>
      </div>
      <div v-if="baseFee" class="flex justify-between gap-3">
        <dt>Tarifa base</dt>
        <dd>{{ baseFee }}</dd>
      </div>
      <div v-if="shipping" class="flex justify-between gap-3">
        <dt>{{ shipping.label }}</dt>
        <dd>{{ shipping.price }}</dd>
      </div>
      <div v-if="total" class="flex justify-between gap-3 font-pixel text-sm uppercase">
        <dt>Total</dt>
        <dd>{{ total }}</dd>
      </div>
    </dl>
  </section>
</template>
