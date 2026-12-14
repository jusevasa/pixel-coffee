<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <main class="mx-auto flex max-w-[960px] flex-col items-start gap-4 p-4">
    <h1 class="font-pixel text-2xl uppercase">Esta página no existe</h1>
    <p>La obra o la página que buscas no está en la colección.</p>
    <RouterLink to="/" class="border-2 border-border bg-paper px-4 py-2 font-pixel text-xs uppercase shadow-hard">Volver a la colección</RouterLink>
  </main>
</template>
