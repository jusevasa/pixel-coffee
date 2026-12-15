<script setup lang="ts">
const squares = [0, 1, 2];

function squareStyle(index: number) {
  return { animationDelay: `${index * 160}ms` };
}
</script>

<template>
  <span class="inline-flex items-center gap-1" aria-hidden="true">
    <i
      v-for="index in squares"
      :key="index"
      class="block size-2 bg-current motion-safe:animate-pulse motion-reduce:animate-none"
      :style="squareStyle(index)"
    />
  </span>
</template>
