<script setup lang="ts">
import { X } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import BusyButton from '@/components/checkout/BusyButton.vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { useAppStore } from '@/store';
import type { DetailsTab } from '@/store/types/ui-state';
import CardForm from './CardForm.vue';
import DeliveryForm from './DeliveryForm.vue';

const store = useAppStore();

const open = computed(() => store.state.ui.detailsOpen);
const tab = computed(() => store.state.ui.detailsTab);
const hasToken = computed(() => Boolean(store.state.payment.cardToken));
const tokenizing = computed(() => store.state.payment.busy === 'tokenizing');
const cardError = computed(() => {
  const message = store.state.payment.error;
  return message && message !== FAILURE_COPY.loadTerms.fallback ? message : null;
});
const quoteError = computed(() => store.state.checkout.quoteError);
const submitting = ref(false);
const cardTabLabel = computed(() => (hasToken.value ? '1 Tarjeta ✓' : '1 Tarjeta'));
const showQuoteError = computed(() => Boolean(quoteError.value) && tab.value === 'delivery');

const dialogClass =
  'top-auto bottom-0 left-0 flex max-h-[90dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden p-0 sm:max-w-none md:top-1/2 md:bottom-auto md:left-1/2 md:max-w-120 md:-translate-x-1/2 md:-translate-y-1/2';

watch(
  open,
  async (isOpen) => {
    if (isOpen && !store.state.payment.acceptance) {
      await store.dispatch('payment/loadAcceptanceLinks');
    }
  },
  { immediate: true },
);

function setTab(value: DetailsTab) {
  return store.dispatch('ui/setDetailsTab', value);
}

function onTabChange(value: string | number) {
  return setTab(value as DetailsTab);
}

async function onOpenChange(value: boolean) {
  if (!value) await store.dispatch('checkout/backToProduct');
}

async function onContinue() {
  const hasSecrets = store.getters['checkout/card/hasSecrets'] as boolean;
  if (!hasSecrets && hasToken.value) {
    await setTab('delivery');
    return;
  }
  const valid = await store.dispatch('checkout/card/submit');
  if (valid) await setTab('delivery');
}

async function onSummary() {
  if (submitting.value) return;
  submitting.value = true;
  try {
    const tokenized = await store.dispatch('payment/tokenizeCard');
    if (tokenized && open.value) {
      await store.dispatch('checkout/goToSummary');
      if (store.state.checkout.step === 'summary') await store.dispatch('ui/closeDetails');
    } else if (!tokenized && cardError.value) {
      await setTab('card');
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent :show-close-button="false" :class="dialogClass">
      <div class="flex items-center justify-between gap-3 border-b-2 border-border p-4">
        <DialogTitle class="font-pixel text-sm uppercase">Pago y entrega</DialogTitle>
        <DialogClose class="flex size-8 items-center justify-center hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">
          <X class="size-4" />
          <span class="sr-only">Cerrar</span>
        </DialogClose>
      </div>
      <DialogDescription class="sr-only">
        Datos de la tarjeta y de entrega para completar tu compra
      </DialogDescription>
      <Tabs :model-value="tab" class="min-h-0 flex-1 gap-0" @update:model-value="onTabChange">
        <TabsList class="grid h-auto w-full grid-cols-2 gap-1 bg-transparent p-3 pb-0">
          <TabsTrigger value="card" class="border-border font-pixel text-xs uppercase data-[state=active]:bg-secondary">
            {{ cardTabLabel }}
          </TabsTrigger>
          <TabsTrigger value="delivery" class="border-border font-pixel text-xs uppercase data-[state=active]:bg-secondary">
            2 Entrega
          </TabsTrigger>
        </TabsList>
        <TabsContent value="card" class="min-h-0 flex-1 overflow-y-auto p-4">
          <div class="flex flex-col gap-4">
            <CardForm />
            <p v-if="cardError" role="alert" data-testid="card-error" class="border-2 border-border bg-paper p-3 text-sm text-destructive">
              {{ cardError }}
            </p>
          </div>
        </TabsContent>
        <TabsContent value="delivery" class="min-h-0 flex-1 overflow-y-auto p-4">
          <DeliveryForm />
        </TabsContent>
      </Tabs>
      <div class="flex flex-col gap-2 border-t-2 border-border bg-card p-4">
        <p v-if="showQuoteError" role="alert" data-testid="quote-error" class="text-sm text-destructive">
          {{ quoteError }}
        </p>
        <Button v-if="tab === 'card'" type="button" size="lg" class="w-full" @click="onContinue">
          Continuar a entrega
        </Button>
        <BusyButton
          v-else
          type="button"
          size="lg"
          class="w-full"
          :busy="tokenizing"
          busy-label="Validando tarjeta…"
          :disabled="submitting"
          @click="onSummary"
        >
          Ver resumen
        </BusyButton>
      </div>
    </DialogContent>
  </Dialog>
</template>
