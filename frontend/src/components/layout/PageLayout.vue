<script setup lang="ts">
import { useTemplateRef } from 'vue';

withDefaults(defineProps<{ tag?: string }>(), { tag: 'div' });

const element = useTemplateRef<HTMLElement>('element');

defineExpose({ element });
</script>

<template>
  <component :is="tag" ref="element" class="mx-auto w-full max-w-384 px-4 md:px-6 lg:px-8">
    <slot />
  </component>
</template>
