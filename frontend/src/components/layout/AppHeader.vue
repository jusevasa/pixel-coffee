<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/store';
import PixelLogo from './PixelLogo.vue';
import ShippingDialog from './ShippingDialog.vue';

const store = useAppStore();

function openShipping() {
  return store.dispatch('ui/openShipping');
}
</script>

<template>
  <header class="border-b-2 border-border bg-cream">
    <div class="mx-auto flex max-w-240 items-center justify-between px-4 py-3">
      <RouterLink to="/" aria-label="Pixel Coffee, ir a la colección"><PixelLogo /></RouterLink>
      <nav class="flex items-center gap-5 font-pixel text-xs uppercase">
        <RouterLink to="/" class="hidden underline-offset-4 hover:underline md:inline">Colección</RouterLink>
        <button type="button" class="uppercase underline-offset-4 hover:underline" @click="openShipping">Envíos</button>
      </nav>
    </div>
    <ShippingDialog />
  </header>
</template>
