<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { formatCop } from '@/domain/money';

const props = defineProps<{ totalInCents: number; open: boolean; controls: string }>();

defineEmits<{ toggle: [] }>();

const { t } = useI18n();
const label = computed(() => t('ui.summary.bar', { total: formatCop(props.totalInCents) }));
const iconClass = computed(() => ({ 'rotate-180': props.open }));
</script>

<template>
  <button
    type="button"
    data-testid="summary-toggle"
    class="flex w-full items-center justify-between border-2 border-border bg-paper px-4 py-3 font-pixel text-xs uppercase shadow-hard md:hidden"
    :aria-expanded="open"
    :aria-controls="controls"
    @click="$emit('toggle')"
  >
    {{ label }}
    <ChevronDown class="size-4 transition-transform duration-200 motion-reduce:transition-none" :class="iconClass" aria-hidden="true" />
  </button>
</template>
