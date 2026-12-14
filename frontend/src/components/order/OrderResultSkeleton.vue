<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton';

defineProps<{ label: string }>();
</script>

<template>
  <div role="status" aria-busy="true" class="flex w-full flex-col items-center gap-4">
    <span class="sr-only">{{ label }}</span>
    <Skeleton class="h-7 w-2/3" />
    <Skeleton class="h-5 w-full" />
    <Skeleton class="h-5 w-4/5" />
    <Skeleton class="h-11 w-full" />
  </div>
</template>
