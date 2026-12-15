<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { HERO_WORK_CLASSES } from '@/components/home/hero-work-classes.constants';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import { Button } from '@/components/ui/button';
import type { Product } from '@/services/types/product';

const props = defineProps<{ works: Product[]; countLine: string | null }>();
const emit = defineEmits<{ browse: [] }>();

const shelf = computed(() =>
  props.works.map((work, index) => ({
    work,
    to: `/obras/${work.slug}`,
    classes: HERO_WORK_CLASSES[index] ?? '',
  })),
);
</script>

<template>
  <section data-testid="home-hero" class="bg-coffee text-paper">
    <div class="flex flex-col items-center pt-5 text-center lg:pt-8" :class="PAGE_WIDTH_CLASS">
      <h1 class="font-pixel text-sm uppercase md:text-lg lg:text-2xl">Café en píxeles, para tu pared</h1>
      <p v-if="countLine" class="mt-1.5 text-xs opacity-85 lg:text-sm">{{ countLine }}</p>
      <Button
        type="button"
        class="mt-3 border-2 border-border shadow-hard-ink"
        @click="emit('browse')"
      >Ver colección</Button>
      <div class="mt-4 flex min-h-15 justify-center gap-2.5 md:min-h-18 md:gap-3.5 lg:mt-6 lg:min-h-32 lg:gap-5">
        <RouterLink v-for="item in shelf" :key="item.work.id" :to="item.to" :class="item.classes">
          <img
            :src="item.work.imageUrl"
            :alt="item.work.name"
            width="512"
            height="512"
            class="pixelated block size-full"
          >
        </RouterLink>
      </div>
    </div>
    <div class="mt-2 h-2.5 w-full border-t-4 border-shelf-edge bg-shelf" />
  </section>
</template>
