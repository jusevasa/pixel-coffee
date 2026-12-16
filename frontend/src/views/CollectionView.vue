<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import CollectionSkeleton from '@/components/catalog/CollectionSkeleton.vue';
import { COLLECTION_GRID_CLASS } from '@/components/catalog/collection-grid.constants';
import ProductCard from '@/components/catalog/ProductCard.vue';
import EmptyResults from '@/components/home/EmptyResults.vue';
import FilterChips from '@/components/home/FilterChips.vue';
import HomeHero from '@/components/home/HomeHero.vue';
import LastCopiesStrip from '@/components/home/LastCopiesStrip.vue';
import PageLayout from '@/components/layout/PageLayout.vue';
import { Button } from '@/components/ui/button';
import { lastCopies } from '@/domain/catalog/last-copies';
import { shelfWorks } from '@/domain/catalog/shelf-works';
import { worksCountLine } from '@/domain/catalog/works-count';
import { emptyResultsMessage } from '@/domain/search/empty-results';
import { isFiltered, parseHomeQuery, toLocationQuery } from '@/domain/search/home-query';
import type { HomeQuery } from '@/domain/search/home-query.types';
import { resultsCountLabel } from '@/domain/search/results-count';
import { collectionHead } from '@/domain/seo/page-heads';
import { usePageHead } from '@/lib/page-head';
import { useAppStore } from '@/store';

const { t } = useI18n();
const store = useAppStore();
const route = useRoute();
const router = useRouter();

const section = useTemplateRef<InstanceType<typeof PageLayout>>('section');
const heading = useTemplateRef<HTMLElement>('heading');

const gridClass = COLLECTION_GRID_CLASS;
const query = computed(() => parseHomeQuery(route.query));
const filtered = computed(() => isFiltered(query.value));

usePageHead(() => collectionHead(query.value));

const listed = computed(() => store.state.catalog.listed);
const products = computed(() => store.state.catalog.products);
const loadFailed = computed(() => store.state.catalog.status === 'error');
const loadError = computed(() => store.state.catalog.error);

const searchResults = computed(() => store.state.search.results);
const searchError = computed(() => store.state.search.error);
const searchFailed = computed(() => store.state.search.status === 'error');
const searchLoading = computed(() => store.state.search.status === 'loading');
const searchedText = computed(() => store.state.search.query?.q ?? '');

const shownProducts = computed(() =>
  filtered.value ? (searchResults.value ?? []) : products.value,
);
const showError = computed(() =>
  filtered.value ? searchFailed.value : !listed.value && loadFailed.value,
);
const errorText = computed(() => (filtered.value ? searchError.value : loadError.value));
const showSkeleton = computed(() => {
  if (showError.value) return false;
  return filtered.value ? searchResults.value === null : !listed.value;
});
const showEmpty = computed(
  () =>
    filtered.value &&
    !showError.value &&
    searchResults.value !== null &&
    searchResults.value.length === 0 &&
    !searchLoading.value,
);
const showGrid = computed(() => !showError.value && !showSkeleton.value && !showEmpty.value);
const busyAttr = computed(() =>
  filtered.value && searchLoading.value && searchResults.value !== null ? 'true' : undefined,
);
const countLabel = computed(() => {
  const count = searchResults.value?.length ?? 0;
  return filtered.value && count > 0 && !showError.value ? resultsCountLabel(count) : '';
});
const emptyMessage = computed(() => emptyResultsMessage(searchedText.value));
const statusText = computed(() => (showEmpty.value ? emptyMessage.value : countLabel.value));

const showcase = computed(() => query.value.q === '');
const headingTag = computed(() => (showcase.value ? 'h2' : 'h1'));
const heroWorks = computed(() => (listed.value ? shelfWorks(products.value) : []));
const heroCountLine = computed(() => (listed.value ? worksCountLine(products.value.length) : null));
const stripProducts = computed(() => (listed.value ? lastCopies(products.value) : []));
const showStrip = computed(() => showcase.value && stripProducts.value.length > 0);

let controller: AbortController | null = null;
let searchController: AbortController | null = null;

function load() {
  controller?.abort();
  const current = new AbortController();
  controller = current;
  return store.dispatch('catalog/fetchProducts', { signal: current.signal });
}

let firstRun = true;

function holdsAnotherSearch(): boolean {
  const stored = store.state.search.query;
  return stored !== null && JSON.stringify(stored) !== JSON.stringify(query.value);
}

function runQuery() {
  searchController?.abort();
  const stale = firstRun && holdsAnotherSearch();
  firstRun = false;
  if (stale) void store.dispatch('search/reset');
  if (!filtered.value) {
    searchController = null;
    return store.dispatch('search/reset');
  }
  const current = new AbortController();
  searchController = current;
  return store.dispatch('search/run', { query: query.value, signal: current.signal });
}

function retry() {
  return filtered.value ? runQuery() : load();
}

function changeFilters(next: HomeQuery) {
  return router.replace({ name: 'collection', query: toLocationQuery(next) });
}

function clearSearch() {
  return router.replace({ name: 'collection' });
}

function browse() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.value?.element?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  heading.value?.focus({ preventScroll: true });
}

async function showNotice() {
  if (store.state.ui.pendingNotice === null) return;
  const text = await store.dispatch('ui/takeNotice');
  if (text) toast(text);
}

onMounted(load);
watch(() => JSON.stringify(query.value), runQuery, { immediate: true });
watch(() => store.state.ui.pendingNotice, showNotice, { immediate: true });
onBeforeUnmount(() => {
  controller?.abort();
  searchController?.abort();
});
onBeforeRouteLeave((to) => {
  if (to.name !== 'product') void store.dispatch('search/reset');
});
</script>

<template>
  <main>
    <template v-if="showcase">
      <HomeHero :works="heroWorks" :count-line="heroCountLine" @browse="browse" />
      <LastCopiesStrip v-if="showStrip" :products="stripProducts" />
    </template>
    <PageLayout tag="section" id="coleccion" ref="section" class="flex flex-col gap-3 py-4 lg:gap-4 lg:py-6">
      <component :is="headingTag" ref="heading" tabindex="-1" class="sr-only">{{ t('ui.catalog.collection') }}</component>
      <FilterChips :query="query" @change="changeFilters" />
      <p role="status" data-testid="results-status" class="sr-only">{{ statusText }}</p>
      <div v-if="showError" class="flex flex-col items-start gap-3">
        <p>{{ errorText }}</p>
        <Button type="button" @click="retry">{{ t('ui.retry') }}</Button>
      </div>
      <CollectionSkeleton v-else-if="showSkeleton" />
      <EmptyResults v-else-if="showEmpty" :message="emptyMessage" @clear="clearSearch" />
      <div
        v-else-if="showGrid"
        data-testid="collection-grid"
        :aria-busy="busyAttr"
        :class="gridClass"
      >
        <ProductCard v-for="product in shownProducts" :key="product.id" :product="product" />
      </div>
    </PageLayout>
  </main>
</template>
