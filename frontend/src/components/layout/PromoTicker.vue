<script setup lang="ts">
const message =
  'Copias numeradas ✦ Envío a toda Colombia ✦ Pago seguro con tarjeta ✦ Ediciones limitadas';
</script>

<template>
  <div class="w-full overflow-hidden whitespace-nowrap border-b-2 border-border bg-butter py-1.5 font-pixel text-[10px] uppercase">
    <div data-testid="ticker-track" class="inline-block animate-marquee motion-reduce:animate-none">
      <span class="px-6">{{ message }}</span>
      <span class="px-6" aria-hidden="true">{{ message }}</span>
    </div>
  </div>
</template>
