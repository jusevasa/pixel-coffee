<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { COLLECTION_GRID_CLASS } from '@/components/catalog/collection-grid.constants';
import ProductCardSkeleton from '@/components/catalog/ProductCardSkeleton.vue';

withDefaults(defineProps<{ count?: number }>(), { count: 8 });

const { t } = useI18n();
</script>

<template>
  <div role="status" aria-busy="true">
    <span class="sr-only">{{ t('ui.catalog.loadingWorks') }}</span>
    <div :class="COLLECTION_GRID_CLASS">
      <ProductCardSkeleton v-for="index in count" :key="index" />
    </div>
  </div>
</template>
