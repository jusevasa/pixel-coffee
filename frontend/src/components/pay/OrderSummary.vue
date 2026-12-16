<script setup lang="ts">
import { computed } from 'vue';
import { formatCop } from '@/domain/money';
import type { SummaryAmounts, SummaryLine } from '@/domain/order/summary-lines';

const props = defineProps<{
  lines: SummaryLine[];
  amounts: SummaryAmounts | null;
  baseFeeInCents?: number | null;
}>();

const rows = computed(() =>
  props.lines.map((line) => ({
    key: line.key,
    label: line.label,
    price: formatCop(line.subtotalInCents),
  })),
);
const subtotal = computed(() =>
  formatCop(
    props.amounts?.subtotalInCents ??
      props.lines.reduce((sum, line) => sum + line.subtotalInCents, 0),
  ),
);
const baseFee = computed(() => {
  const cents = props.amounts?.baseFeeInCents ?? props.baseFeeInCents;
  return typeof cents === 'number' ? formatCop(cents) : null;
});
const shipping = computed(() =>
  props.amounts
    ? {
        label: `Envío · ${props.amounts.cityName}`,
        price: formatCop(props.amounts.deliveryFeeInCents),
      }
    : null,
);
const total = computed(() => (props.amounts ? formatCop(props.amounts.totalInCents) : null));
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
