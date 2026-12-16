<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import LocaleSwitch from '@/components/layout/LocaleSwitch.vue';
import PixelLogo from '@/components/layout/PixelLogo.vue';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';

const { t } = useI18n();
</script>

<template>
  <header class="border-b-2 border-border bg-cream">
    <div class="flex items-center justify-between py-3" :class="PAGE_WIDTH_CLASS">
      <RouterLink to="/" :aria-label="t('header.homeLink')"><PixelLogo /></RouterLink>
      <div class="flex items-center gap-3">
        <p class="flex items-center gap-2 font-pixel text-xs uppercase">
          <Lock class="size-4" aria-hidden="true" />
          {{ t('header.secureCheckout') }}
        </p>
        <LocaleSwitch />
      </div>
    </div>
  </header>
</template>
