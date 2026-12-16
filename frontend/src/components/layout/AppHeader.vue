<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/store';
import CartButton from './CartButton.vue';
import HeaderSearch from './HeaderSearch.vue';
import LocaleSwitch from './LocaleSwitch.vue';
import PixelLogo from './PixelLogo.vue';
import PromoTicker from './PromoTicker.vue';
import { PAGE_WIDTH_CLASS } from './page-width.constants';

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
    <div class="relative flex items-center gap-3 py-3" :class="PAGE_WIDTH_CLASS">
      <RouterLink to="/" class="mr-auto" :aria-label="t('header.homeLink')"><PixelLogo /></RouterLink>
      <HeaderSearch />
      <LocaleSwitch />
      <CartButton :count="copies" @open="openCart" />
    </div>
  </header>
</template>
