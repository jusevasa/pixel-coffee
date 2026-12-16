<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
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

const { t } = useI18n();
const testId = computed(() => `step-${props.value}`);
const editId = computed(() => `edit-${props.value}`);
const editLabel = computed(() => t('ui.pay.editLabel', { step: props.title.toLowerCase() }));
const locked = computed(() => props.state === 'locked');
const done = computed(() => props.state === 'done');
const closed = computed(() => props.state !== 'open');
const contentClass =
  'px-4 in-data-[state=open]:animate-opacity-in in-data-[state=closed]:animate-opacity-out motion-reduce:animate-none!';
const heading = useTemplateRef<HTMLElement>('heading');

async function focusTrigger() {
  await nextTick();
  heading.value?.querySelector<HTMLElement>('[data-slot="accordion-trigger"]')?.focus();
}

watch(
  () => props.state,
  (state) => {
    if (state === 'open') return focusTrigger();
  },
);

const itemClass = computed(() => [
  'border-2 border-border bg-paper shadow-hard last:border-b-2 [&_[data-slot=accordion-content]]:motion-reduce:animate-none!',
  { 'opacity-60': locked.value },
]);
</script>

<template>
  <AccordionItem :value="value" :disabled="closed" :data-testid="testId" :class="itemClass">
    <div class="flex items-center gap-2 px-4">
      <div ref="heading" class="min-w-0 flex-1">
        <AccordionTrigger class="items-center font-pixel text-xs uppercase hover:no-underline disabled:opacity-100">
          <span class="flex items-center gap-3">
            <span class="grid size-6 place-content-center border-2 border-border bg-butter text-xs">{{ number }}</span>
            {{ title }}
          </span>
          <template #icon><span aria-hidden="true" /></template>
        </AccordionTrigger>
      </div>
      <Button
        v-if="done"
        type="button"
        variant="outline"
        size="sm"
        class="ml-auto"
        :data-testid="editId"
        :aria-label="editLabel"
        @click="$emit('edit')"
      >
        {{ t('ui.pay.edit') }}
      </Button>
    </div>
    <p v-if="done" class="px-4 pb-4 text-sm">{{ summary }}</p>
    <AccordionContent :class="contentClass">
      <slot />
    </AccordionContent>
  </AccordionItem>
</template>
