<script setup lang="ts">
import ProductCardSkeleton from '@/components/catalog/ProductCardSkeleton.vue';

withDefaults(defineProps<{ count?: number }>(), { count: 8 });
</script>

<template>
  <div role="status" aria-busy="true">
    <span class="sr-only">Cargando obras…</span>
    <div class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      <ProductCardSkeleton v-for="index in count" :key="index" />
    </div>
  </div>
</template>
