<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { LOCALES, type Locale } from '@/i18n/locale.constants';
import { useAppStore } from '@/store';

const { t } = useI18n();
const store = useAppStore();
const active = computed(() => store.state.ui.locale);

function choose(locale: Locale) {
  if (locale === active.value) return;
  return store.dispatch('ui/changeLocale', locale);
}
</script>

<template>
  <div role="group" :aria-label="t('header.language')" data-testid="locale-switch" class="flex border-2 border-border">
    <button
      v-for="locale in LOCALES"
      :key="locale"
      :lang="locale"
      type="button"
      :aria-label="t(`header.languageName.${locale}`)"
      :aria-pressed="locale === active"
      class="min-h-11 min-w-11 px-2 font-pixel text-xs uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      @click="choose(locale)"
    >{{ locale.toUpperCase() }}</button>
  </div>
</template>
