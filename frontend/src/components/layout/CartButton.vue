<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import PixelCart from './PixelCart.vue';

const props = defineProps<{ count: number }>();
const emit = defineEmits<(event: 'open') => void>();

const { t } = useI18n();
const hasCopies = computed(() => props.count > 0);
const label = computed(() => {
  if (props.count === 0) return t('ui.cart.buttonEmpty');
  return t('ui.cart.button', props.count);
});
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    data-testid="cart-button"
    class="relative inline-flex size-11 items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    @click="emit('open')"
  >
    <PixelCart />
    <span
      v-if="hasCopies"
      data-testid="cart-count"
      aria-hidden="true"
      class="absolute top-0 right-0 min-w-5 border-2 border-border bg-primary px-1 text-center font-pixel text-[10px] leading-4 text-primary-foreground"
    >{{ count }}</span>
  </button>
</template>
