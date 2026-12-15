<script setup lang="ts">
import { COLLECTION_GRID_CLASS } from '@/components/catalog/collection-grid.constants';
import ProductCardSkeleton from '@/components/catalog/ProductCardSkeleton.vue';

withDefaults(defineProps<{ count?: number }>(), { count: 8 });
</script>

<template>
  <div role="status" aria-busy="true">
    <span class="sr-only">Cargando obras…</span>
    <div :class="COLLECTION_GRID_CLASS">
      <ProductCardSkeleton v-for="index in count" :key="index" />
    </div>
  </div>
</template>
