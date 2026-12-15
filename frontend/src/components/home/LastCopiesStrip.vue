<script setup lang="ts">
import { computed, useId } from 'vue';
import { RouterLink } from 'vue-router';
import { copiesLeftLabel } from '@/domain/catalog/copies-left';
import type { Product } from '@/services/types/product';

const props = defineProps<{ products: Product[] }>();

const labelId = useId();
const tags = computed(() =>
  props.products.map((product) => ({
    id: product.id,
    to: `/obras/${product.slug}`,
    text: copiesLeftLabel(product),
  })),
);
</script>

<template>
  <section
    data-testid="last-copies"
    :aria-labelledby="labelId"
    class="border-t-2 border-shelf-edge bg-coffee text-paper"
  >
    <div class="mx-auto flex max-w-240 items-center gap-2.5 overflow-x-auto whitespace-nowrap px-4 py-2">
      <h2 :id="labelId" class="shrink-0 font-pixel text-xs text-butter">¡Últimas copias!</h2>
      <RouterLink
        v-for="tag in tags"
        :key="tag.id"
        :to="tag.to"
        class="shrink-0 border-2 border-butter px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >{{ tag.text }}</RouterLink>
    </div>
  </section>
</template>
