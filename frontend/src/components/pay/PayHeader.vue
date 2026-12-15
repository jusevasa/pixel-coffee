<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import PixelLogo from '@/components/layout/PixelLogo.vue';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
</script>

<template>
  <header class="border-b-2 border-border bg-cream">
    <div class="flex items-center justify-between py-3" :class="PAGE_WIDTH_CLASS">
      <RouterLink to="/" aria-label="Pixel Coffee, ir a la colección"><PixelLogo /></RouterLink>
      <p class="flex items-center gap-2 font-pixel text-xs uppercase">
        <Lock class="size-4" aria-hidden="true" />
        Pago seguro
      </p>
    </div>
  </header>
</template>
