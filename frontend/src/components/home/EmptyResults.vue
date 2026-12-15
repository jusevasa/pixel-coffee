<script setup lang="ts">
import { Button } from '@/components/ui/button';

defineProps<{ message: string }>();
const emit = defineEmits<{ clear: [] }>();
</script>

<template>
  <div data-testid="empty-results" class="flex flex-col items-start gap-3 py-6">
    <p class="text-sm wrap-anywhere">{{ message }}</p>
    <Button type="button" @click="emit('clear')">Limpiar búsqueda</Button>
  </div>
</template>
