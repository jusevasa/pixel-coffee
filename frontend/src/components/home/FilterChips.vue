<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  FILTER_CHIPS,
  type FilterChipId,
  isChipActive,
  toggleChip,
} from '@/domain/search/filter-chips';
import type { HomeQuery } from '@/domain/search/home-query.types';

const props = defineProps<{ query: HomeQuery }>();
const emit = defineEmits<{ change: [next: HomeQuery] }>();

const { t } = useI18n();
const chips = computed(() =>
  FILTER_CHIPS.map((chip) => ({ ...chip, active: isChipActive(chip.id, props.query) })),
);

function pick(id: FilterChipId) {
  emit('change', toggleChip(id, props.query));
}
</script>

<template>
  <div role="group" :aria-label="t('ui.home.filters')" class="flex gap-1.5 overflow-x-auto p-1">
    <button
      v-for="chip in chips"
      :key="chip.id"
      type="button"
      :aria-pressed="chip.active"
      class="min-h-8 shrink-0 border-2 border-border px-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      :class="{ 'bg-butter': chip.active, 'bg-paper': !chip.active }"
      @click="pick(chip.id)"
    >{{ chip.label }}</button>
  </div>
</template>
