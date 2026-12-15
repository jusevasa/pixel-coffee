<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import PixelLogo from '@/components/layout/PixelLogo.vue';
</script>

<template>
  <header class="border-b-2 border-border bg-cream">
    <div class="mx-auto flex max-w-240 items-center justify-between px-4 py-3">
      <RouterLink to="/" aria-label="Pixel Coffee, ir a la colección"><PixelLogo /></RouterLink>
      <p class="flex items-center gap-2 font-pixel text-xs uppercase">
        <Lock class="size-4" aria-hidden="true" />
        Pago seguro
      </p>
    </div>
  </header>
</template>
