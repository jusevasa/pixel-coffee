<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Button } from '@/components/ui/button';

const props = defineProps<{
  modelValue: number;
  max: number;
  disabled?: boolean;
  itemName?: string;
}>();
const emit = defineEmits<(event: 'update:modelValue', value: number) => void>();

const { t } = useI18n();
const canDecrease = computed(() => !props.disabled && props.max > 0 && props.modelValue > 1);
const canIncrease = computed(() => !props.disabled && props.modelValue < props.max);
function labelled(plain: string, named: string): string {
  return props.itemName ? t(named, { name: props.itemName }) : t(plain);
}

const groupLabel = computed(() => labelled('ui.stepper.quantity', 'ui.stepper.quantityOf'));
const decreaseLabel = computed(() => labelled('ui.stepper.decrease', 'ui.stepper.decreaseOf'));
const increaseLabel = computed(() => labelled('ui.stepper.increase', 'ui.stepper.increaseOf'));

function decrease() {
  emit('update:modelValue', props.modelValue - 1);
}

function increase() {
  emit('update:modelValue', props.modelValue + 1);
}
</script>

<template>
  <div role="group" :aria-label="groupLabel" class="inline-flex items-center gap-3">
    <Button
      type="button"
      variant="outline"
      size="icon"
      :aria-label="decreaseLabel"
      :disabled="!canDecrease"
      @click="decrease"
    >
      <Minus aria-hidden="true" />
    </Button>
    <span aria-live="polite" aria-atomic="true" class="min-w-6 text-center font-pixel text-lg"><span class="sr-only">{{ t('ui.stepper.current') }}</span>{{ modelValue }}</span>
    <Button
      type="button"
      variant="outline"
      size="icon"
      :aria-label="increaseLabel"
      :disabled="!canIncrease"
      @click="increase"
    >
      <Plus aria-hidden="true" />
    </Button>
  </div>
</template>
