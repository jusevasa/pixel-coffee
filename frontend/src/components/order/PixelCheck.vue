<script setup lang="ts">
const cells: { x: number; y: number; w: number; h: number }[] = [
  { x: 1, y: 6, w: 2, h: 2 },
  { x: 3, y: 8, w: 2, h: 2 },
  { x: 5, y: 10, w: 2, h: 2 },
  { x: 7, y: 8, w: 2, h: 2 },
  { x: 9, y: 6, w: 2, h: 2 },
  { x: 11, y: 4, w: 2, h: 2 },
  { x: 13, y: 2, w: 2, h: 2 },
];
</script>

<template>
  <svg
    data-testid="pixel-check"
    width="48"
    height="48"
    viewBox="0 0 16 16"
    shape-rendering="crispEdges"
    fill="currentColor"
    aria-hidden="true"
    class="text-primary"
  >
    <rect
      v-for="(cell, index) in cells"
      :key="index"
      :x="cell.x"
      :y="cell.y"
      :width="cell.w"
      :height="cell.h"
    />
  </svg>
</template>
