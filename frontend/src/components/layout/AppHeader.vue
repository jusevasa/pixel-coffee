<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/store';
import CartButton from './CartButton.vue';
import HeaderSearch from './HeaderSearch.vue';
import PixelLogo from './PixelLogo.vue';
import PromoTicker from './PromoTicker.vue';

const store = useAppStore();
const copies = computed(() => store.getters['cart/totalCopies'] as number);

function openCart() {
  return store.dispatch('ui/openCart');
}
</script>

<template>
  <PromoTicker />
  <header class="border-b-2 border-border bg-cream">
    <div class="relative mx-auto flex max-w-240 items-center gap-3 px-4 py-3">
      <RouterLink to="/" class="mr-auto" aria-label="Pixel Coffee, ir a la colección"><PixelLogo /></RouterLink>
      <HeaderSearch />
      <CartButton :count="copies" @open="openCart" />
    </div>
  </header>
</template>
