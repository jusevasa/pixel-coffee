<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import { notFoundHead } from '@/domain/seo/page-heads';
import { usePageHead } from '@/lib/page-head';

usePageHead(notFoundHead);
</script>

<template>
  <main class="flex flex-col items-start gap-4 py-4" :class="PAGE_WIDTH_CLASS">
    <h1 class="font-pixel text-2xl uppercase">Esta página no existe</h1>
    <p>La obra o la página que buscas no está en la colección.</p>
    <RouterLink to="/" class="border-2 border-border bg-paper px-4 py-2 font-pixel text-xs uppercase shadow-hard">Volver a la colección</RouterLink>
  </main>
</template>
