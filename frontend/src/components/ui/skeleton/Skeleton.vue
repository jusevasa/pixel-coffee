<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
  <div
    data-slot="skeleton"
    aria-hidden="true"
    :class="cn('bg-coffee/10 motion-safe:animate-pulse', props.class)"
  />
</template>
