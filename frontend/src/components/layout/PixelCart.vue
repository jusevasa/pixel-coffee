<script setup lang="ts">
const cells: { x: number; y: number; w: number; h: number }[] = [
  { x: 0, y: 1, w: 2, h: 1 },
  { x: 2, y: 2, w: 1, h: 1 },
  { x: 3, y: 3, w: 8, h: 1 },
  { x: 3, y: 4, w: 8, h: 3 },
  { x: 3, y: 7, w: 7, h: 1 },
  { x: 3, y: 9, w: 2, h: 2 },
  { x: 8, y: 9, w: 2, h: 2 },
];
</script>

<template>
  <svg
    width="24"
    height="24"
    viewBox="0 0 12 12"
    shape-rendering="crispEdges"
    fill="currentColor"
    aria-hidden="true"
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
