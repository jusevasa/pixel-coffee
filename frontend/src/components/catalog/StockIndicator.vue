<script setup lang="ts">
import { computed } from 'vue';
import { stockIndicator } from '@/domain/stock/stock-indicator';

const props = defineProps<{ stock: number; editionSize: number }>();

const indicator = computed(() => stockIndicator(props.stock, props.editionSize));
</script>

<template>
  <div
    role="img"
    :aria-label="indicator.label"
    :data-tone="indicator.tone"
    class="inline-flex items-center gap-2 text-sm"
    :class="indicator.tone === 'low' ? 'font-semibold text-terracotta' : 'text-coffee'"
  >
    <span class="inline-flex gap-0.5" aria-hidden="true">
      <i
        v-for="index in indicator.total"
        :key="index"
        data-square
        :data-filled="index <= indicator.filled"
        class="block size-2 border border-current"
        :class="index <= indicator.filled ? 'bg-current' : 'bg-transparent'"
      />
    </span>
    <span>{{ indicator.label }}</span>
  </div>
</template>
