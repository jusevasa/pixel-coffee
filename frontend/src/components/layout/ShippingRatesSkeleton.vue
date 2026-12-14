<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton';
</script>

<template>
  <div role="status" aria-busy="true" class="flex flex-col gap-4">
    <span class="sr-only">Cargando tarifas…</span>
    <Skeleton class="h-5 w-1/3" />
    <div class="flex flex-col divide-y-2 divide-coffee/20 border-2 border-border bg-paper">
      <div
        v-for="index in 10"
        :key="index"
        data-testid="rate-row"
        class="flex items-center justify-between px-3 py-2"
      >
        <Skeleton class="h-5 w-1/3" />
        <Skeleton class="h-5 w-16" />
      </div>
    </div>
  </div>
</template>
