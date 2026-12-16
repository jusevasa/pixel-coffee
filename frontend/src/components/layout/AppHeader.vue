<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import PageLayout from '@/components/layout/PageLayout.vue';
import { useAppStore } from '@/store';
import CartButton from './CartButton.vue';
import HeaderSearch from './HeaderSearch.vue';
import LocaleSwitch from './LocaleSwitch.vue';
import PixelLogo from './PixelLogo.vue';
import PromoTicker from './PromoTicker.vue';

const { t } = useI18n();
const store = useAppStore();
const copies = computed(() => store.getters['cart/totalCopies']);

function openCart() {
  return store.dispatch('ui/openCart');
}
</script>

<template>
  <PromoTicker />
  <header class="border-b-2 border-border bg-cream">
    <PageLayout class="relative flex items-center gap-3 py-3">
      <RouterLink to="/" class="mr-auto" :aria-label="t('header.homeLink')"><PixelLogo /></RouterLink>
      <HeaderSearch />
      <LocaleSwitch />
      <CartButton :count="copies" @open="openCart" />
    </PageLayout>
  </header>
</template>
