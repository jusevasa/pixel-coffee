<script setup lang="ts">
import { RouterView } from 'vue-router';
import AppHeader from '@/components/layout/AppHeader.vue';
import { Toaster } from '@/components/ui/sonner';
</script>

<template>
  <AppHeader />
  <RouterView />
  <Toaster position="top-center" />
</template>
