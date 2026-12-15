<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { parseHomeQuery } from '@/domain/search/home-query';
import { SEARCH_DEBOUNCE_MS } from '@/domain/search/search.constants';
import { searchLocation } from '@/domain/search/search-location';
import PixelSearch from './PixelSearch.vue';
import SearchField from './SearchField.vue';

const route = useRoute();
const router = useRouter();

const routeQuery = computed(() => parseHomeQuery(route.query).q);
const text = ref(routeQuery.value);
const open = ref(route.name === 'collection' && routeQuery.value !== '');
const bar = useTemplateRef<HTMLElement>('bar');
const toggle = useTemplateRef<HTMLButtonElement>('toggle');

let timer: ReturnType<typeof setTimeout> | null = null;
let lastSent: string | null = null;

function clearTimer() {
  if (timer === null) return;
  clearTimeout(timer);
  timer = null;
}

async function send() {
  const location = searchLocation(route.name, route.query, text.value);
  if (!location) return;
  const sent = parseHomeQuery({ q: text.value }).q;
  lastSent = sent;
  await (location.replace ? router.replace(location.to) : router.push(location.to));
  if (lastSent === sent) lastSent = null;
}

function onInput(value: string) {
  text.value = value;
  clearTimer();
  timer = setTimeout(() => {
    timer = null;
    void send();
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
  await send();
  await nextTick();
  toggle.value?.focus();
}

watch(
  () => route.fullPath,
  () => {
    if (lastSent !== null && routeQuery.value === lastSent) {
      lastSent = null;
      return;
    }
    if (text.value.trim() !== routeQuery.value) text.value = routeQuery.value;
  },
);

watch(
  () => route.path,
  () => {
    clearTimer();
    if (route.name !== 'collection') open.value = false;
  },
);

onBeforeUnmount(clearTimer);
</script>

<template>
  <div class="flex items-center">
    <div data-testid="header-search" class="hidden w-58 md:flex">
      <SearchField :model-value="text" @update:model-value="onInput" @submit="onSubmit" />
    </div>
    <button
      ref="toggle"
      type="button"
      aria-label="Buscar obra"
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
      class="absolute inset-0 flex items-center gap-2 bg-cream px-4 md:hidden"
      @keydown.esc="closeBar"
    >
      <div class="flex-1">
        <SearchField :model-value="text" @update:model-value="onInput" @submit="onSubmit" />
      </div>
      <button
        type="button"
        aria-label="Cerrar búsqueda"
        class="inline-flex size-11 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        @click="closeBar"
      >
        <X aria-hidden="true" />
      </button>
    </div>
  </div>
</template>
