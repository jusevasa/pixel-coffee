<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import PixelSkeleton from '@/components/feedback/PixelSkeleton.vue';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';

const { t } = useI18n();
</script>

<template>
  <main class="grid gap-4 pt-4 pb-40 md:grid-cols-2 md:gap-8 md:pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12" :class="PAGE_WIDTH_CLASS">
    <div role="status" aria-busy="true" class="contents">
      <span class="sr-only">{{ t('ui.catalog.loadingWork') }}</span>
      <div class="flex h-6 items-center md:col-span-2">
        <PixelSkeleton class="h-4 w-24" />
      </div>
      <div class="border-2 border-border bg-paper shadow-hard">
        <PixelSkeleton class="aspect-square w-full" />
      </div>
      <div class="flex min-w-0 flex-col gap-4">
        <PixelSkeleton class="h-8 w-2/3" />
        <PixelSkeleton class="h-5 w-full" />
        <PixelSkeleton class="h-6 w-full" />
        <PixelSkeleton class="h-6 w-5/6" />
        <PixelSkeleton class="h-6 w-4/6" />
        <PixelSkeleton class="h-5 w-1/3" />
        <PixelSkeleton class="h-8 w-1/3" />
        <PixelSkeleton class="h-11 w-34" />
        <div class="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t-2 border-border bg-cream p-3 md:static md:border-0 md:bg-transparent md:p-0">
          <PixelSkeleton class="h-12 w-full" />
          <PixelSkeleton class="mx-auto h-4 w-4/5 md:mx-0" />
        </div>
      </div>
    </div>
  </main>
</template>
