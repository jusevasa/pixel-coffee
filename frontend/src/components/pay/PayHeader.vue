<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import LocaleSwitch from '@/components/layout/LocaleSwitch.vue';
import PageLayout from '@/components/layout/PageLayout.vue';
import PixelLogo from '@/components/layout/PixelLogo.vue';

const { t } = useI18n();
</script>

<template>
  <header class="border-b-2 border-border bg-cream">
    <PageLayout class="flex items-center justify-between py-3">
      <RouterLink to="/" :aria-label="t('header.homeLink')"><PixelLogo /></RouterLink>
      <div class="flex items-center gap-3">
        <p class="flex items-center gap-2 font-pixel text-xs uppercase">
          <Lock class="size-4" aria-hidden="true" />
          {{ t('header.secureCheckout') }}
        </p>
        <LocaleSwitch />
      </div>
    </PageLayout>
  </header>
</template>
