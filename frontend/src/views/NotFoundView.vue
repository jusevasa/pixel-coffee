<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import { notFoundHead } from '@/domain/seo/page-heads';
import { usePageHead } from '@/lib/page-head';

const { t } = useI18n();
usePageHead(notFoundHead);
</script>

<template>
  <main class="flex flex-col items-start gap-4 py-4" :class="PAGE_WIDTH_CLASS">
    <h1 class="font-pixel text-2xl uppercase">{{ t('ui.notFound.title') }}</h1>
    <p>{{ t('ui.notFound.message') }}</p>
    <RouterLink to="/" class="border-2 border-border bg-paper px-4 py-2 font-pixel text-xs uppercase shadow-hard">{{ t('ui.notFound.back') }}</RouterLink>
  </main>
</template>
