<script setup lang="ts">
const cells: { x: number; y: number }[] = [
  { x: 1, y: 1 },
  { x: 2, y: 2 },
  { x: 3, y: 3 },
  { x: 4, y: 4 },
  { x: 5, y: 5 },
  { x: 6, y: 6 },
  { x: 6, y: 1 },
  { x: 5, y: 2 },
  { x: 4, y: 3 },
  { x: 3, y: 4 },
  { x: 2, y: 5 },
  { x: 1, y: 6 },
];
</script>

<template>
  <svg
    width="12"
    height="12"
    viewBox="0 0 8 8"
    shape-rendering="crispEdges"
    fill="currentColor"
    aria-hidden="true"
  >
    <rect v-for="cell in cells" :key="`${cell.x}-${cell.y}`" :x="cell.x" :y="cell.y" width="1" height="1" />
  </svg>
</template>
