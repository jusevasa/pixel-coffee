<script setup lang="ts">
import { computed } from 'vue';
import type { CardBrand } from '@/domain/card/card.types';
import { formatCardNumber } from '@/domain/card/card-number';

const props = defineProps<{
  number: string;
  holder: string;
  expiry: string;
  brand: CardBrand | null;
}>();

const formatted = computed(() => formatCardNumber(props.number));
const visaDimmed = computed(() => props.brand !== null && props.brand !== 'VISA');
const mastercardDimmed = computed(() => props.brand !== null && props.brand !== 'MASTERCARD');
</script>

<template>
  <div
    class="flex flex-col gap-3 border-2 border-border bg-coffee p-4 text-paper shadow-hard"
    aria-hidden="true"
  >
    <div class="flex items-center justify-between">
      <span class="block h-5 w-7 bg-butter" />
      <span class="flex items-center gap-2">
        <span
          data-testid="badge-visa"
          :data-dimmed="visaDimmed"
          class="font-pixel text-xs text-butter"
          :class="visaDimmed ? 'opacity-30' : ''"
        >VISA</span>
        <span
          data-testid="badge-mastercard"
          :data-dimmed="mastercardDimmed"
          class="relative flex h-4 w-7 items-center"
          :class="mastercardDimmed ? 'opacity-30' : ''"
        >
          <i class="block size-4 rounded-full bg-terracotta" />
          <i class="-ml-2 block size-4 rounded-full bg-butter mix-blend-screen" />
        </span>
      </span>
    </div>
    <span data-testid="preview-number" class="font-pixel text-base tracking-wider break-all sm:text-lg">{{ formatted || '•••• •••• •••• ••••' }}</span>
    <div class="flex items-center justify-between gap-2 font-pixel text-[10px] uppercase">
      <span class="min-w-0 truncate" data-testid="preview-holder">{{ holder || 'Nombre Apellido' }}</span>
      <span data-testid="preview-expiry">{{ expiry || 'MM/AA' }}</span>
    </div>
  </div>
</template>
