<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next';
import { computed } from 'vue';
import { Button } from '@/components/ui/button';

const props = defineProps<{ modelValue: number; max: number; disabled?: boolean }>();
const emit = defineEmits<(event: 'update:modelValue', value: number) => void>();

const canDecrease = computed(() => !props.disabled && props.max > 0 && props.modelValue > 1);
const canIncrease = computed(() => !props.disabled && props.modelValue < props.max);

function decrease() {
  emit('update:modelValue', props.modelValue - 1);
}

function increase() {
  emit('update:modelValue', props.modelValue + 1);
}
</script>

<template>
  <div class="inline-flex items-center gap-3">
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Quitar una"
      :disabled="!canDecrease"
      @click="decrease"
    >
      <Minus />
    </Button>
    <span aria-live="polite" class="min-w-6 text-center font-pixel text-lg">{{ modelValue }}</span>
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Agregar una"
      :disabled="!canIncrease"
      @click="increase"
    >
      <Plus />
    </Button>
  </div>
</template>
