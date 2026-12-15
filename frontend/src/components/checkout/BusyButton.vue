<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import PixelProgress from '@/components/checkout/PixelProgress.vue';
import { Button } from '@/components/ui/button';

defineOptions({ inheritAttrs: false });

const props = defineProps<{ busy: boolean; busyLabel: string }>();

const attrs = useAttrs();

const isDisabled = computed(() => props.busy || Boolean(attrs.disabled) || attrs.disabled === '');
const ariaBusy = computed(() => (props.busy ? true : undefined));
const busyClasses =
  'disabled:border-border disabled:bg-primary disabled:text-primary-foreground disabled:shadow-hard';
const extraClass = computed(() => (props.busy ? busyClasses : ''));
const forwarded = computed(() => {
  const { disabled: _disabled, ...rest } = attrs;
  return rest;
});
</script>

<template>
  <Button v-bind="forwarded" :class="extraClass" :disabled="isDisabled" :aria-busy="ariaBusy">
    <template v-if="busy">
      <PixelProgress />
      {{ busyLabel }}
    </template>
    <slot v-else />
  </Button>
</template>
