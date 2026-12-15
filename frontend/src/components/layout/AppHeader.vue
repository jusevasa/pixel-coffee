<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/store';
import CartButton from './CartButton.vue';
import PixelLogo from './PixelLogo.vue';

const store = useAppStore();
const copies = computed(() => store.getters['cart/totalCopies'] as number);

function openCart() {
  return store.dispatch('ui/openCart');
}
</script>

<template>
  <header class="border-b-2 border-border bg-cream">
    <div class="mx-auto flex max-w-240 items-center justify-between px-4 py-3">
      <RouterLink to="/" aria-label="Pixel Coffee, ir a la colección"><PixelLogo /></RouterLink>
      <nav class="flex items-center gap-5 font-pixel text-xs uppercase">
        <RouterLink to="/" class="hidden underline-offset-4 hover:underline md:inline">Colección</RouterLink>
        <CartButton :count="copies" @open="openCart" />
      </nav>
    </div>
  </header>
</template>
