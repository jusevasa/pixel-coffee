<script setup lang="ts">
const cells: { x: number; y: number; w: number; h: number }[] = [
  { x: 3, y: 1, w: 5, h: 1 },
  { x: 2, y: 2, w: 1, h: 1 },
  { x: 8, y: 2, w: 1, h: 1 },
  { x: 1, y: 3, w: 1, h: 5 },
  { x: 9, y: 3, w: 1, h: 5 },
  { x: 2, y: 8, w: 1, h: 1 },
  { x: 8, y: 8, w: 1, h: 1 },
  { x: 3, y: 9, w: 5, h: 1 },
  { x: 9, y: 9, w: 2, h: 2 },
  { x: 11, y: 11, w: 2, h: 2 },
  { x: 13, y: 13, w: 2, h: 2 },
];
</script>

<template>
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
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
