<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';
import PixelProgress from '@/components/checkout/PixelProgress.vue';
import { Button } from '@/components/ui/button';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { useAppStore } from '@/store';

const emit = defineEmits<{ settled: [id: string]; released: [] }>();

const store = useAppStore();
const running = ref(false);
const stalled = ref(false);
const heading = useTemplateRef<HTMLElement>('heading');

const conflict = computed(() => {
  const message = store.state.payment.error;
  return stalled.value && message === FAILURE_COPY.pay.byCode.IDEMPOTENCY_CONFLICT ? message : null;
});

async function replay() {
  running.value = true;
  stalled.value = false;
  const id: string | null = await store.dispatch('payment/replayUntilSettled');
  running.value = false;
  if (id) emit('settled', id);
  else if (store.state.payment.payAttempted) stalled.value = true;
  else emit('released');
}

onMounted(() => {
  heading.value?.focus();
  return replay();
});
watch(
  () => store.state.payment.payAttempted,
  (attempted) => {
    if (!attempted && stalled.value) emit('released');
  },
);
</script>

<template>
  <section class="flex flex-col items-start gap-4 border-2 border-border bg-paper p-6 shadow-hard" aria-live="polite">
    <h1 ref="heading" tabindex="-1" class="font-pixel text-xl uppercase outline-none">Estamos confirmando tu pago anterior</h1>
    <p v-if="running" class="flex items-center gap-2 text-sm">
      <PixelProgress />
      Si cierras o recargas, retomamos donde ibas.
    </p>
    <template v-else-if="stalled">
      <p v-if="conflict" role="alert" class="text-sm font-medium text-destructive">{{ conflict }}</p>
      <Button type="button" data-testid="replay-retry" @click="replay">Volver a intentar</Button>
    </template>
  </section>
</template>
