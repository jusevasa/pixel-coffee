<script setup lang="ts">
import { computed } from 'vue';
import { stockIndicator } from '@/domain/stock/stock-indicator';

const props = defineProps<{ stock: number; editionSize: number }>();

const indicator = computed(() => stockIndicator(props.stock, props.editionSize));
const toneClass = computed(() =>
  indicator.value.tone === 'low' ? 'font-semibold text-terracotta' : 'text-coffee',
);

function isFilled(index: number): boolean {
  return index <= indicator.value.filled;
}

function squareClass(index: number): string {
  return isFilled(index) ? 'bg-current' : 'bg-transparent';
}
</script>

<template>
  <div
    role="img"
    :aria-label="indicator.label"
    :data-tone="indicator.tone"
    class="inline-flex items-center gap-2 text-sm"
    :class="toneClass"
  >
    <span class="inline-flex gap-0.5" aria-hidden="true">
      <i
        v-for="index in indicator.total"
        :key="index"
        data-square
        :data-filled="isFilled(index)"
        class="block size-2 border border-current"
        :class="squareClass(index)"
      />
    </span>
    <span>{{ indicator.label }}</span>
  </div>
</template>
