<script setup lang="ts">
const cells: { x: number; y: number; w: number; h: number; fill: string }[] = [
  { x: 3, y: 1, w: 1, h: 2, fill: '#F3E7D3' },
  { x: 6, y: 0, w: 1, h: 2, fill: '#F3E7D3' },
  { x: 9, y: 1, w: 1, h: 2, fill: '#F3E7D3' },
  { x: 1, y: 4, w: 9, h: 1, fill: '#3B2418' },
  { x: 1, y: 5, w: 9, h: 4, fill: '#3B2418' },
  { x: 2, y: 5, w: 7, h: 1, fill: '#F3E7D3' },
  { x: 10, y: 5, w: 2, h: 1, fill: '#3B2418' },
  { x: 11, y: 6, w: 1, h: 2, fill: '#3B2418' },
  { x: 10, y: 8, w: 1, h: 1, fill: '#3B2418' },
  { x: 2, y: 9, w: 7, h: 1, fill: '#3B2418' },
  { x: 3, y: 10, w: 5, h: 1, fill: '#3B2418' },
];
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <svg
      width="24"
      height="24"
      viewBox="0 0 12 12"
      shape-rendering="crispEdges"
      aria-hidden="true"
      data-testid="pixel-logo-cup"
    >
      <rect
        v-for="(cell, index) in cells"
        :key="index"
        :x="cell.x"
        :y="cell.y"
        :width="cell.w"
        :height="cell.h"
        :fill="cell.fill"
      />
    </svg>
    <span class="font-pixel text-coffee">Pixel Coffee</span>
  </span>
</template>
