<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { Button } from '@/components/ui/button';

defineProps<{ message: string }>();
const emit = defineEmits<{ clear: [] }>();

const { t } = useI18n();
</script>

<template>
  <div data-testid="empty-results" class="flex flex-col items-start gap-3 py-6">
    <p class="text-sm wrap-anywhere">{{ message }}</p>
    <Button type="button" @click="emit('clear')">{{ t('ui.home.clearSearch') }}</Button>
  </div>
</template>
