<script setup lang="ts">
import { computed } from 'vue';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import type { PayStep } from '@/store/types/pay-step';

const props = defineProps<{
  value: PayStep;
  number: number;
  title: string;
  state: 'open' | 'done' | 'locked';
  summary: string;
}>();

defineEmits<{ edit: [] }>();

const testId = computed(() => `step-${props.value}`);
const editId = computed(() => `edit-${props.value}`);
const locked = computed(() => props.state === 'locked');
const ariaDisabled = computed(() => (locked.value ? 'true' : undefined));
const done = computed(() => props.state === 'done');
const itemClass = computed(() => [
  'border-2 border-border bg-paper shadow-hard last:border-b-2 [&_[data-slot=accordion-content]]:motion-reduce:animate-none!',
  { 'opacity-60': locked.value },
]);
</script>

<template>
  <AccordionItem
    :value="value"
    :disabled="state !== 'open'"
    :data-testid="testId"
    :aria-disabled="ariaDisabled"
    :class="itemClass"
  >
    <div class="flex items-center gap-2 px-4">
      <AccordionTrigger class="items-center font-pixel text-xs uppercase hover:no-underline disabled:opacity-100">
        <span class="flex items-center gap-3">
          <span class="grid size-6 place-content-center border-2 border-border bg-butter text-[10px]">{{ number }}</span>
          {{ title }}
        </span>
      </AccordionTrigger>
      <Button v-if="done" type="button" variant="outline" size="sm" :data-testid="editId" @click="$emit('edit')">
        Editar
      </Button>
    </div>
    <p v-if="done" class="px-4 pb-4 text-sm">{{ summary }}</p>
    <AccordionContent class="px-4">
      <slot />
    </AccordionContent>
  </AccordionItem>
</template>
