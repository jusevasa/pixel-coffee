<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import { toast } from 'vue-sonner';
import CollectionSkeleton from '@/components/catalog/CollectionSkeleton.vue';
import ProductCard from '@/components/catalog/ProductCard.vue';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/store';

const store = useAppStore();

const listed = computed(() => store.state.catalog.listed);
const products = computed(() => store.state.catalog.products);
const loadFailed = computed(() => store.state.catalog.status === 'error');
const loadError = computed(() => store.state.catalog.error);

let controller: AbortController | null = null;

function load() {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  return store.dispatch('catalog/fetchProducts', { signal: current.signal });
}

async function showNotice() {
  if (store.state.ui.pendingNotice === null) return;
  const text = await store.dispatch('ui/takeNotice');
  if (text) toast(text);
}

onMounted(load);
watch(() => store.state.ui.pendingNotice, showNotice, { immediate: true });
onBeforeUnmount(() => controller?.abort());
</script>

<template>
  <main class="mx-auto max-w-240 p-4">
    <h1 class="font-pixel text-2xl uppercase">Ilustraciones curiosas de café</h1>
    <p class="mt-2 text-sm">Láminas numeradas en ediciones limitadas. Envío a toda Colombia.</p>
    <div v-if="listed" class="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      <ProductCard v-for="product in products" :key="product.id" :product="product" />
    </div>
    <div v-else-if="loadFailed" class="mt-6 flex flex-col items-start gap-3">
      <p>{{ loadError }}</p>
      <Button type="button" @click="load">Reintentar</Button>
    </div>
    <CollectionSkeleton v-else class="mt-6" />
  </main>
</template>
