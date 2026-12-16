<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { parseHomeQuery } from '@/domain/search/home-query';
import { SEARCH_DEBOUNCE_MS } from '@/domain/search/search.constants';
import { searchLocation } from '@/domain/search/search-location';
import PixelSearch from './PixelSearch.vue';
import SearchField from './SearchField.vue';

const { t } = useI18n();
const COLLECTION_ROUTE = 'collection';

const route = useRoute();
const router = useRouter();

const routeQuery = computed(() => parseHomeQuery(route.query).q);
const text = ref(routeQuery.value);
const open = ref(route.name === COLLECTION_ROUTE && routeQuery.value !== '');
const bar = useTemplateRef<HTMLElement>('bar');
const toggle = useTemplateRef<HTMLButtonElement>('toggle');

let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer === null) return;
  clearTimeout(timer);
  timer = null;
}

async function send() {
  const location = searchLocation(route.name, route.query, text.value);
  if (!location) return;
  await (location.replace ? router.replace(location.to) : router.push(location.to));
}

function onInput(value: string) {
  text.value = value;
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    send().catch(() => undefined);
  }, SEARCH_DEBOUNCE_MS);
}

function onSubmit() {
  clearTimer();
  return send();
}

async function openBar() {
  open.value = true;
  await nextTick();
  bar.value?.querySelector('input')?.focus();
}

async function closeBar() {
  clearTimer();
  open.value = false;
  text.value = '';
  await nextTick();
  toggle.value?.focus();
  await send();
}

const stopGuard = router.beforeEach((to, from) => {
  if (to.path !== from.path && to.name !== COLLECTION_ROUTE) clearTimer();
});

watch(
  () => route.path,
  () => {
    if (route.name !== COLLECTION_ROUTE) {
      open.value = false;
      return;
    }
    if (routeQuery.value !== '') open.value = true;
  },
);

watch(
  () => route.fullPath,
  () => {
    if (timer !== null || route.name !== COLLECTION_ROUTE) return;
    if (text.value.trim() !== routeQuery.value) text.value = routeQuery.value;
  },
);

onBeforeUnmount(() => {
  clearTimer();
  stopGuard();
});
</script>

<template>
  <div class="flex items-center">
    <div data-testid="header-search" class="hidden w-58 md:flex lg:w-72">
      <SearchField :model-value="text" @update:model-value="onInput" @submit="onSubmit" />
    </div>
    <button
      ref="toggle"
      type="button"
      :aria-label="t('ui.search.label')"
      data-testid="mobile-search-toggle"
      :aria-expanded="open"
      class="inline-flex size-11 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:hidden"
      @click="openBar"
    >
      <PixelSearch />
    </button>
    <div
      v-if="open"
      ref="bar"
      data-testid="mobile-search"
      class="absolute inset-0 z-10 flex items-center gap-2 bg-cream px-4 md:hidden"
      @keydown.esc="closeBar"
    >
      <div class="flex-1">
        <SearchField :model-value="text" @update:model-value="onInput" @submit="onSubmit" />
      </div>
      <button
        type="button"
        :aria-label="t('ui.search.close')"
        class="inline-flex size-11 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        @click="closeBar"
      >
        <X aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
