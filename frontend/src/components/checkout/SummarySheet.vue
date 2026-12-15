<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import BusyButton from '@/components/checkout/BusyButton.vue';
import { installmentsLabel } from '@/domain/card/installments-label';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';

const store = useAppStore();
const router = useRouter();

const quote = computed(() => store.state.checkout.quote);
const cardMeta = computed(() => store.state.checkout.cardMeta);
const delivery = computed(() => store.state.checkout.delivery);
const catalog = computed(() => store.state.catalog);
const paying = computed(() => store.state.payment.busy === 'paying');
const error = computed(() => store.state.payment.error);

const lines = computed(() => {
  const { products, current } = catalog.value;
  return (quote.value?.items ?? []).map((item) => {
    const product =
      products.find((candidate) => candidate.id === item.productId) ??
      (current?.id === item.productId ? current : null);
    return {
      item,
      product,
      title: `${product?.name ?? ''} × ${item.quantity}`,
      unitPrice: `${formatCop(item.unitPriceInCents)} c/u`,
      subtotal: formatCop(item.subtotalInCents),
    };
  });
});

const payAmountLabel = computed(() =>
  quote.value ? `Pagar ${formatCop(quote.value.totalInCents)}` : '',
);

const cardLine = computed(() => {
  const meta = cardMeta.value;
  if (!meta) return '';
  return `${meta.brand} •••• ${meta.last4} · ${installmentsLabel(meta.installments)}`;
});

const addressLine = computed(() => {
  const detail = delivery.value.addressDetail.trim();
  const parts = [delivery.value.addressLine.trim(), detail, quote.value?.cityName ?? ''];
  return parts.filter((part) => part !== '').join(', ');
});

async function pay() {
  const id = await store.dispatch('payment/pay');
  if (id) await router.push({ name: 'order', params: { id } });
}

function editDetails() {
  return store.dispatch('checkout/editDetails');
}
</script>

<template>
  <section
    v-if="quote && cardMeta"
    aria-label="Resumen"
    class="fixed inset-0 z-40 overflow-x-hidden overflow-y-auto bg-coffee"
  >
    <div class="mx-auto flex max-w-120 flex-col gap-1 px-4 pt-4 pb-6 text-paper">
      <div class="flex items-center justify-between gap-3">
        <button
          type="button"
          class="font-pixel text-xs uppercase hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          data-testid="edit-details"
          :disabled="paying"
          @click="editDetails"
        >
          ‹ Editar datos
        </button>
        <span class="font-pixel text-[10px] text-secondary">Paso 3 de 4</span>
      </div>
      <h2 class="font-pixel text-base uppercase">Resumen</h2>
      <p class="text-xs opacity-80">Revisa antes de pagar. Aún no se ha cobrado nada.</p>
    </div>
    <div class="mx-auto min-h-[calc(100%-7rem)] max-w-120 border-2 border-border bg-paper p-4 pb-40 text-coffee shadow-hard md:mb-8 md:min-h-0 md:pb-4">
      <div
        v-for="line in lines"
        :key="line.item.productId"
        class="flex items-center gap-3 not-first:mt-3"
        data-testid="summary-item"
      >
        <img
          v-if="line.product"
          :src="line.product.imageUrl"
          :alt="line.product.name"
          width="56"
          height="56"
          class="pixelated size-14 shrink-0 border-2 border-border"
        >
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">{{ line.title }}</p>
          <p class="text-xs">{{ line.unitPrice }}</p>
        </div>
        <p class="font-pixel text-sm">{{ line.subtotal }}</p>
      </div>
      <dl class="mt-4 flex flex-col gap-2 text-sm">
        <div class="flex justify-between gap-3">
          <dt>Subtotal</dt>
          <dd>{{ formatCop(quote.subtotalInCents) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt>Tarifa base</dt>
          <dd>{{ formatCop(quote.baseFeeInCents) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt>Envío · {{ quote.cityName }}</dt>
          <dd>{{ formatCop(quote.deliveryFeeInCents) }}</dd>
        </div>
      </dl>
      <hr class="my-3 border-0 border-t-2 border-dashed border-border">
      <div class="flex items-center justify-between gap-3">
        <span class="font-pixel text-sm uppercase">Total</span>
        <span class="font-pixel text-lg" data-testid="total">{{ formatCop(quote.totalInCents) }}</span>
      </div>
      <dl class="mt-4 flex flex-col gap-2 border-2 border-border bg-cream p-3 text-xs">
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Tarjeta</dt>
          <dd class="text-right">{{ cardLine }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Entrega</dt>
          <dd class="min-w-0 text-right break-words">{{ addressLine }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Contacto</dt>
          <dd class="min-w-0 text-right break-all">{{ delivery.email }}</dd>
        </div>
      </dl>
      <p v-if="error" role="alert" data-testid="pay-error" class="mt-4 border-2 border-border bg-cream p-3 text-sm text-destructive">
        {{ error }}
      </p>
    </div>
    <div class="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 border-t-2 border-border bg-cream p-3 md:static md:mx-auto md:mb-8 md:max-w-120 md:border-0 md:bg-transparent md:p-0">
      <BusyButton
        type="button"
        size="lg"
        class="w-full"
        data-testid="summary-pay"
        :busy="paying"
        busy-label="Procesando…"
        @click="pay"
      >
        {{ payAmountLabel }}
      </BusyButton>
    </div>
  </section>
</template>
