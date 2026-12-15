<script setup lang="ts">
const message =
  'Copias numeradas ✦ Envío a toda Colombia ✦ Pago seguro con tarjeta ✦ Ediciones limitadas';
const COPY_COUNT = 6;
const copies = Array.from({ length: COPY_COUNT }, (_, index) => ({
  key: index,
  hidden: index > 0 || undefined,
}));
</script>

<template>
  <div class="w-full overflow-hidden whitespace-nowrap border-b-2 border-border bg-butter py-1.5 font-pixel text-[10px] uppercase">
    <div data-testid="ticker-track" class="inline-block animate-marquee motion-reduce:animate-none">
      <span v-for="copy in copies" :key="copy.key" class="px-6" :aria-hidden="copy.hidden">{{ message }}</span>
    </div>
  </div>
</template>
