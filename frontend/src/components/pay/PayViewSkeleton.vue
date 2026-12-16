<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import PixelSkeleton from '@/components/feedback/PixelSkeleton.vue';

const { t } = useI18n();
const steps = [0, 1, 2];
</script>

<template>
  <div role="status" aria-busy="true" class="flex flex-col gap-4">
    <span class="sr-only">{{ t('ui.pay.loading') }}</span>
    <PixelSkeleton class="h-12 w-full md:hidden" />
    <div class="grid gap-4 md:grid-cols-3 md:items-start md:gap-8">
      <div class="flex flex-col gap-3 md:col-span-2">
        <div v-for="step in steps" :key="step" class="flex items-center gap-3 border-2 border-border bg-paper p-4 shadow-hard">
          <PixelSkeleton class="size-6" />
          <PixelSkeleton class="h-4 w-1/3" />
        </div>
      </div>
      <div class="hidden flex-col gap-3 border-2 border-border bg-paper p-4 shadow-hard md:flex">
        <PixelSkeleton class="h-4 w-1/3" />
        <PixelSkeleton class="h-4 w-full" />
        <PixelSkeleton class="h-4 w-full" />
        <PixelSkeleton class="h-6 w-1/2" />
      </div>
    </div>
  </div>
</template>
