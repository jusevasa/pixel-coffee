<script setup lang="ts">
import { computed } from 'vue';
import { markDelay, PIXEL_MARKS, type PixelMarkKind, pixelDelay } from '@/domain/order/pixel-marks';

const props = defineProps<{ kind: PixelMarkKind }>();

const MARK_CLASS: Record<PixelMarkKind, string> = {
  check: 'text-primary motion-safe:animate-mark-hop',
  cross: 'text-destructive motion-safe:animate-mark-shake',
};

const cells = computed(() =>
  PIXEL_MARKS[props.kind].map((cell, index) => ({ ...cell, delay: pixelDelay(index) })),
);
const markClass = computed(() => MARK_CLASS[props.kind]);
const delay = computed(() => markDelay(props.kind));
const testId = computed(() => `pixel-${props.kind}`);
</script>

<template>
  <svg
    :data-testid="testId"
    width="48"
    height="48"
    viewBox="0 0 16 16"
    shape-rendering="crispEdges"
    fill="currentColor"
    aria-hidden="true"
    :class="markClass"
    :style="{ animationDelay: delay }"
  >
    <rect
      v-for="cell in cells"
      :key="`${cell.x}-${cell.y}`"
      :x="cell.x"
      :y="cell.y"
      width="2"
      height="2"
      class="motion-safe:animate-pixel-in"
      :style="{ animationDelay: cell.delay }"
    />
  </svg>
</template>
