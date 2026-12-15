<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton';
</script>

<template>
  <div class="block min-w-0 border-2 border-border bg-paper shadow-hard">
    <div class="border-b-2 border-border">
      <Skeleton class="aspect-square w-full" />
    </div>
    <div class="flex flex-col gap-1 p-2 lg:gap-1.5 lg:p-3">
      <Skeleton class="h-4 w-3/4 lg:h-5" />
      <div class="flex items-center justify-between gap-2">
        <Skeleton class="h-4 w-1/3 lg:h-5" />
        <Skeleton class="h-3 w-1/4 lg:h-4" />
      </div>
    </div>
  </div>
</template>
