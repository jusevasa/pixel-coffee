<script setup lang="ts">
import { useId } from 'vue';
import { Input } from '@/components/ui/input';
import { MAX_QUERY_LENGTH } from '@/domain/search/search.constants';
import PixelSearch from './PixelSearch.vue';

defineProps<{ modelValue: string }>();
const emit = defineEmits<{
  'update:modelValue': [value: string];
  submit: [];
}>();

const inputId = useId();

function update(value: string | number) {
  emit('update:modelValue', String(value));
}
</script>

<template>
  <form role="search" class="relative w-full" @submit.prevent="emit('submit')">
    <label :for="inputId" class="sr-only">Buscar obra</label>
    <PixelSearch class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
    <Input
      :id="inputId"
      type="search"
      class="pl-9 [&::-webkit-search-cancel-button]:appearance-none"
      placeholder="Buscar obra…"
      autocomplete="off"
      enterkeyhint="search"
      :maxlength="MAX_QUERY_LENGTH"
      :model-value="modelValue"
      @update:model-value="update"
    />
  </form>
</template>
