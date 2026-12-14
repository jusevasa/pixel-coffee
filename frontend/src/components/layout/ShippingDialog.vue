<script setup lang="ts">
import { computed, watch } from 'vue';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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

watch(
  open,
  async (isOpen) => {
    if (!isOpen || loaded.value) return;
    try {
      await store.dispatch('catalog/fetchDeliveryOptions');
    } catch {
      return;
    }
  },
  { immediate: true },
);

async function onOpenChange(value: boolean) {
  await store.dispatch('ui/toggleShipping', value);
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent>
      <DialogHeader>
        <DialogTitle class="font-pixel uppercase">Envíos</DialogTitle>
        <DialogDescription>Enviamos a toda Colombia. El costo depende de la ciudad.</DialogDescription>
      </DialogHeader>
      <p v-if="!loaded" class="text-sm">Cargando tarifas…</p>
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
