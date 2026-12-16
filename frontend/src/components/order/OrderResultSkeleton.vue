<script setup lang="ts">
import PixelSkeleton from '@/components/feedback/PixelSkeleton.vue';

defineProps<{ label: string }>();
</script>

<template>
  <div role="status" aria-busy="true" class="flex w-full flex-col items-center gap-4">
    <span class="sr-only">{{ label }}</span>
    <PixelSkeleton class="h-7 w-2/3" />
    <PixelSkeleton class="h-5 w-full" />
    <PixelSkeleton class="h-5 w-4/5" />
    <div class="flex w-full flex-col gap-2 border-2 border-border bg-paper p-3 shadow-hard">
      <PixelSkeleton class="h-4 w-full" />
      <PixelSkeleton class="h-4 w-3/4" />
      <PixelSkeleton class="h-4 w-1/2" />
    </div>
    <PixelSkeleton class="h-12 w-full" />
  </div>
</template>
