<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton';
</script>

<template>
  <main
    role="status"
    aria-busy="true"
    class="mx-auto grid max-w-[960px] gap-4 px-4 pt-4 pb-40 md:grid-cols-2 md:gap-8 md:pb-8"
  >
    <span class="sr-only">Cargando obra…</span>
    <div class="md:col-span-2">
      <Skeleton class="h-4 w-24" />
    </div>
    <div class="border-2 border-border bg-paper shadow-hard">
      <Skeleton class="aspect-square w-full" />
    </div>
    <div class="flex min-w-0 flex-col gap-4">
      <Skeleton class="h-8 w-2/3" />
      <Skeleton class="h-5 w-full" />
      <Skeleton class="h-6 w-full" />
      <Skeleton class="h-6 w-5/6" />
      <Skeleton class="h-6 w-4/6" />
      <Skeleton class="h-5 w-1/3" />
      <Skeleton class="h-8 w-1/3" />
      <Skeleton class="h-11 w-full" />
    </div>
  </main>
</template>
