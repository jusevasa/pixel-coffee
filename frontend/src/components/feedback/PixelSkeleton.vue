<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
  <Skeleton :class="cn('motion-safe:skeleton-band motion-safe:animate-shimmer', props.class)" />
</template>
