<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ShippingRatesSkeleton from '@/components/layout/ShippingRatesSkeleton.vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';

const store = useAppStore();

const open = computed(() => store.state.ui.shippingOpen);
const cities = computed(
  () =>
    store.getters['catalog/cities'] as { code: string; name: string; deliveryFeeInCents: number }[],
);
const baseFee = computed(() => formatCop(store.getters['catalog/baseFeeInCents']));
const loaded = computed(() => store.state.catalog.delivery !== null);

const failed = ref(false);
const showRetry = computed(() => !loaded.value && failed.value);

async function load() {
  failed.value = false;
  try {
    await store.dispatch('catalog/fetchDeliveryOptions');
  } catch {
    failed.value = true;
  }
}

watch(
  open,
  async (isOpen) => {
    if (isOpen && !loaded.value) await load();
  },
  { immediate: true },
);

async function onOpenChange(value: boolean) {
  if (!value) await store.dispatch('ui/closeShipping');
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent>
      <DialogHeader>
        <DialogTitle class="font-pixel uppercase">Envíos</DialogTitle>
        <DialogDescription>Enviamos a toda Colombia. El costo depende de la ciudad.</DialogDescription>
      </DialogHeader>
      <div v-if="showRetry" class="flex flex-col items-start gap-3">
        <p class="text-sm">{{ FAILURE_COPY.loadDelivery.fallback }}</p>
        <Button type="button" data-testid="shipping-retry" @click="load">Reintentar</Button>
      </div>
      <ShippingRatesSkeleton v-else-if="!loaded" />
      <template v-else>
        <p class="font-pixel text-sm">Tarifa base {{ baseFee }}</p>
        <ul class="flex flex-col divide-y-2 divide-coffee/20 border-2 border-border bg-paper">
          <li v-for="city in cities" :key="city.code" class="flex justify-between px-3 py-2 text-sm">
            <span>{{ city.name }}</span>
            <span class="font-pixel">{{ formatCop(city.deliveryFeeInCents) }}</span>
          </li>
        </ul>
      </template>
    </DialogContent>
  </Dialog>
</template>
