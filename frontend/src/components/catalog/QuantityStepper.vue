<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next';
import { computed } from 'vue';
import { Button } from '@/components/ui/button';

const props = defineProps<{
  modelValue: number;
  max: number;
  disabled?: boolean;
  itemName?: string;
}>();
const emit = defineEmits<(event: 'update:modelValue', value: number) => void>();

const canDecrease = computed(() => !props.disabled && props.max > 0 && props.modelValue > 1);
const canIncrease = computed(() => !props.disabled && props.modelValue < props.max);
const suffix = computed(() => (props.itemName ? ` de ${props.itemName}` : ''));
const groupLabel = computed(() => `Cantidad${suffix.value}`);
const decreaseLabel = computed(() => `Quitar una copia${suffix.value}`);
const increaseLabel = computed(() => `Agregar una copia${suffix.value}`);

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
    <span aria-live="polite" aria-atomic="true" class="min-w-6 text-center font-pixel text-lg"><span class="sr-only">Cantidad: </span>{{ modelValue }}</span>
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
