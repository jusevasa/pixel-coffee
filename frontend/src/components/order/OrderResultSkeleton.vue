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
    <div class="flex w-full flex-col gap-2 border-2 border-border bg-paper p-3 shadow-hard">
      <Skeleton class="h-4 w-full" />
      <Skeleton class="h-4 w-3/4" />
      <Skeleton class="h-4 w-1/2" />
    </div>
    <Skeleton class="h-12 w-full" />
  </div>
</template>
