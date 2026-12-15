<script setup lang="ts">
import { computed } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import AppHeader from '@/components/layout/AppHeader.vue';
import PayHeader from '@/components/pay/PayHeader.vue';
import { Toaster } from '@/components/ui/sonner';

const route = useRoute();
const payHeader = computed(() => route.meta.header === 'pay');
</script>

<template>
  <PayHeader v-if="payHeader" />
  <AppHeader v-else />
  <RouterView />
  <Toaster position="top-center" />
</template>
