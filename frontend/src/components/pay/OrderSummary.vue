<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { formatCop } from '@/domain/money';
import type { SummaryAmounts, SummaryLine } from '@/domain/order/summary-lines';

const props = defineProps<{
  lines: SummaryLine[];
  amounts: SummaryAmounts | null;
  baseFeeInCents?: number | null;
}>();

const { t } = useI18n();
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
        label: t('ui.summary.shipping', { city: props.amounts.cityName }),
        price: formatCop(props.amounts.deliveryFeeInCents),
      }
    : null,
);
const total = computed(() => (props.amounts ? formatCop(props.amounts.totalInCents) : null));
</script>

<template>
  <section class="flex flex-col gap-3 border-2 border-border bg-paper p-4 shadow-hard">
    <h2 class="font-pixel text-sm uppercase">{{ t('ui.summary.title') }}</h2>
    <ul class="flex flex-col gap-2 text-sm">
      <li v-for="row in rows" :key="row.key" class="flex justify-between gap-3">
        <span class="min-w-0">{{ row.label }}</span>
        <span>{{ row.price }}</span>
      </li>
    </ul>
    <dl class="flex flex-col gap-1 border-t-2 border-border pt-3 text-sm">
      <div class="flex justify-between gap-3">
        <dt>{{ t('ui.summary.subtotal') }}</dt>
        <dd>{{ subtotal }}</dd>
      </div>
      <div v-if="baseFee" class="flex justify-between gap-3">
        <dt>{{ t('ui.summary.baseFee') }}</dt>
        <dd>{{ baseFee }}</dd>
      </div>
      <div v-if="shipping" class="flex justify-between gap-3">
        <dt>{{ shipping.label }}</dt>
        <dd>{{ shipping.price }}</dd>
      </div>
      <div v-if="total" class="flex justify-between gap-3 font-pixel text-sm uppercase">
        <dt>{{ t('ui.summary.total') }}</dt>
        <dd>{{ total }}</dd>
      </div>
    </dl>
  </section>
</template>
