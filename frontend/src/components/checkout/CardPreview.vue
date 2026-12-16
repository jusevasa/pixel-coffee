<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CardBrand } from '@/domain/card/card.types';
import { formatCardNumber } from '@/domain/card/card-number';

const props = defineProps<{
  number: string;
  holder: string;
  expiry: string;
  brand: CardBrand | null;
}>();

const { t } = useI18n();
const formatted = computed(() => formatCardNumber(props.number));
const visaDimmed = computed(() => props.brand !== null && props.brand !== 'VISA');
const mastercardDimmed = computed(() => props.brand !== null && props.brand !== 'MASTERCARD');
const amexDimmed = computed(() => props.brand !== null && props.brand !== 'AMEX');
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
          :class="{ 'opacity-30': visaDimmed }"
        >VISA</span>
        <span
          data-testid="badge-mastercard"
          :data-dimmed="mastercardDimmed"
          class="relative flex h-4 w-7 items-center"
          :class="{ 'opacity-30': mastercardDimmed }"
        >
          <i class="block size-4 rounded-full bg-terracotta" />
          <i class="-ml-2 block size-4 rounded-full bg-butter mix-blend-screen" />
        </span>
        <span
          data-testid="badge-amex"
          :data-dimmed="amexDimmed"
          class="border-2 border-butter px-1 font-pixel text-[10px] leading-none text-butter"
          :class="{ 'opacity-30': amexDimmed }"
        >AMEX</span>
      </span>
    </div>
    <span data-testid="preview-number" class="font-pixel text-base tracking-wider break-all sm:text-lg">{{ formatted || '•••• •••• •••• ••••' }}</span>
    <div class="flex items-center justify-between gap-2 font-pixel text-[10px] uppercase">
      <span class="min-w-0 truncate" data-testid="preview-holder">{{ holder || t('ui.card.previewHolder') }}</span>
      <span data-testid="preview-expiry">{{ expiry || t('ui.card.expiryPlaceholder') }}</span>
    </div>
  </div>
</template>
