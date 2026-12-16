<script setup lang="ts">
import { Pause, Play } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const COPY_COUNT = 6;
const copies = Array.from({ length: COPY_COUNT }, (_, index) => ({
  key: index,
  hidden: index > 0 || undefined,
}));

const paused = ref(false);
const message = computed(() => t('ui.ticker.message'));
const toggleLabel = computed(() => (paused.value ? t('ui.ticker.resume') : t('ui.ticker.pause')));
const trackClass = computed(() => ({ '[animation-play-state:paused]': paused.value }));

function toggle() {
  paused.value = !paused.value;
}
</script>

<template>
  <div class="flex w-full items-center border-b-2 border-border bg-butter font-pixel text-xs uppercase">
    <div class="min-w-0 flex-1 overflow-hidden whitespace-nowrap py-1.5">
      <div
        data-testid="ticker-track"
        class="inline-block animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none"
        :class="trackClass"
      >
        <span v-for="copy in copies" :key="copy.key" class="px-6" :aria-hidden="copy.hidden">{{ message }}</span>
      </div>
    </div>
    <button
      type="button"
      data-testid="ticker-toggle"
      :aria-label="toggleLabel"
      class="inline-flex size-7 shrink-0 items-center justify-center border-l-2 border-border outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:hidden"
      @click="toggle"
    >
      <Play v-if="paused" class="size-3.5" aria-hidden="true" />
      <Pause v-else class="size-3.5" aria-hidden="true" />
    </button>
  </div>
</template>
