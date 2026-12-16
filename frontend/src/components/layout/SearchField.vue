<script setup lang="ts">
import { useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { Input } from '@/components/ui/input';
import { MAX_QUERY_LENGTH } from '@/domain/search/search.constants';
import PixelClear from './PixelClear.vue';
import PixelSearch from './PixelSearch.vue';

defineProps<{ modelValue: string }>();
const emit = defineEmits<{
  'update:modelValue': [value: string];
  submit: [];
}>();

const { t } = useI18n();
const inputId = useId();

function update(value: string | number) {
  emit('update:modelValue', String(value));
}

function clear() {
  emit('update:modelValue', '');
  document.getElementById(inputId)?.focus();
}
</script>

<template>
  <form role="search" class="relative w-full" @submit.prevent="emit('submit')">
    <label :for="inputId" class="sr-only">{{ t('ui.search.label') }}</label>
    <PixelSearch class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" />
    <Input
      :id="inputId"
      type="search"
      class="pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
      :placeholder="t('ui.search.placeholder')"
      autocomplete="off"
      enterkeyhint="search"
      :maxlength="MAX_QUERY_LENGTH"
      :model-value="modelValue"
      @update:model-value="update"
    />
    <button
      v-if="modelValue !== ''"
      type="button"
      :aria-label="t('ui.search.clear')"
      class="absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 items-center justify-center text-coffee outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
      @click="clear"
    >
      <PixelClear />
    </button>
  </form>
</template>
