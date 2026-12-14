<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { Button } from '@/components/ui/button';
import { formatCop } from '@/domain/money';
import { approvalNotice, copiesLabel } from '@/domain/order';
import { useAppStore } from '@/store';

const props = defineProps<{ orderId: string }>();

const store = useAppStore();
const router = useRouter();

const transaction = computed(() => {
  const current = store.state.payment.transaction;
  return current && current.id === props.orderId ? current : null;
});
const polling = computed(() => store.state.payment.polling);
const status = computed(() => transaction.value?.status ?? null);

const view = computed(() => {
  if (polling.value === 'notFound') return 'notFound';
  if (polling.value === 'error') return 'network';
  if (!transaction.value) return 'loading';
  switch (transaction.value.status) {
    case 'APPROVED':
      return 'approved';
    case 'DECLINED':
    case 'VOIDED':
      return 'declined';
    case 'ERROR':
      return 'error';
    case 'EXPIRED':
      return 'expired';
    default:
      return polling.value === 'timeout' ? 'timeout' : 'pending';
  }
});

const copies = computed(() => transaction.value?.assignedCopies ?? []);

const workLine = computed(() => {
  const current = transaction.value;
  if (!current) return '';
  if (copies.value.length === 0) return current.product.name;
  return `${current.product.name} · ${copiesLabel(copies.value, current.product.editionSize)}`;
});

const deliveryLine = computed(() => {
  const current = transaction.value;
  if (!current) return '';
  const detail = current.delivery.addressDetail?.trim() ?? '';
  return [current.delivery.addressLine, detail, current.delivery.cityName]
    .filter((part) => part !== '')
    .join(', ');
});

const cardLine = computed(() => {
  const card = transaction.value?.card;
  return card ? `${card.brand} •••• ${card.last4}` : '';
});

const declinedReason = computed(
  () => transaction.value?.statusMessage || 'Tu banco no aprobó la transacción',
);
const statusLabel = computed(() => (status.value === 'VOIDED' ? 'Anulada' : 'Declinada'));

const canRetryCard = computed(() => view.value === 'declined' || view.value === 'error');

function recheck() {
  return store.dispatch('payment/pollTransaction', props.orderId);
}

async function backToStore() {
  const current = transaction.value;
  if (!current) return;
  if (current.status === 'APPROVED' && current.assignedCopies.length > 0) {
    await store.dispatch(
      'ui/queueNotice',
      approvalNotice(current.assignedCopies, current.product.stock),
    );
  }
  await store.dispatch('checkout/endFlow');
  await router.push({ name: 'product', params: { slug: current.product.slug } });
}

function goHome() {
  return router.push({ name: 'collection' });
}

async function retryWithNewCard() {
  const current = transaction.value;
  if (!current) return;
  await store.dispatch('payment/retryWithNewCard');
  await router.push({ name: 'product', params: { slug: current.product.slug } });
}
</script>

<template>
  <section class="mx-auto flex max-w-[480px] flex-col items-center gap-4 px-4 py-8 text-center">
    <template v-if="view === 'loading'">
      <p>Cargando pedido…</p>
    </template>

    <template v-else-if="view === 'notFound'">
      <h1 class="font-pixel text-lg uppercase">No encontramos ese pedido</h1>
      <p class="text-sm">Revisa el enlace o vuelve a la tienda.</p>
      <Button type="button" size="lg" class="w-full" @click="goHome">Volver a la tienda</Button>
    </template>

    <template v-else-if="view === 'network'">
      <h1 class="font-pixel text-lg uppercase">No pudimos consultar tu pedido</h1>
      <Button type="button" data-testid="recheck" @click="recheck">Volver a consultar</Button>
    </template>

    <template v-else-if="view === 'pending' || view === 'timeout'">
      <div class="grid grid-cols-4 gap-1" aria-hidden="true" data-testid="loader">
        <i
          v-for="index in 8"
          :key="index"
          class="block size-4 bg-primary motion-safe:animate-pulse motion-reduce:animate-none"
          :class="index > 4 ? 'opacity-30' : ''"
          :style="{ animationDelay: `${index * 120}ms` }"
        />
      </div>
      <template v-if="view === 'pending'">
        <h1 class="font-pixel text-lg uppercase">Procesando tu pago</h1>
        <p class="text-sm">Estamos confirmando con tu banco. Puede tardar unos segundos. Si cierras o recargas, retomamos donde ibas.</p>
        <span class="border-2 border-border bg-paper px-3 py-1 text-xs">Pedido {{ transaction?.reference }} · Pendiente</span>
      </template>
      <template v-else>
        <h1 class="font-pixel text-lg uppercase">Seguimos confirmando</h1>
        <p class="text-sm">Todavía no tenemos la respuesta de tu banco. Pedido {{ transaction?.reference }}.</p>
        <Button type="button" data-testid="recheck" @click="recheck">Volver a consultar</Button>
      </template>
    </template>

    <template v-else-if="view === 'approved'">
      <h1 class="font-pixel text-lg uppercase">¡Pago aprobado!</h1>
      <p v-if="transaction?.needsReview && copies.length === 0" class="text-sm">
        Tu pago se aprobó, pero la última copia se vendió mientras pagabas. Tu pedido quedó en revisión.
      </p>
      <p v-else class="text-sm">Tu lámina ya tiene dueño. Guarda tu número de pedido.</p>
      <dl class="flex w-full flex-col gap-2 border-2 border-border bg-paper p-3 text-left text-xs shadow-hard">
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Obra</dt>
          <dd class="min-w-0 text-right font-semibold break-words">{{ workLine }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Total pagado</dt>
          <dd class="font-semibold">{{ formatCop(transaction?.amounts.totalInCents ?? 0) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Pedido</dt>
          <dd class="min-w-0 break-all">{{ transaction?.reference }}</dd>
        </div>
        <div v-if="transaction?.gatewayTransactionId" class="flex justify-between gap-3">
          <dt class="shrink-0">Ref. de pago</dt>
          <dd class="min-w-0 break-all">{{ transaction.gatewayTransactionId }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">Entrega</dt>
          <dd class="min-w-0 text-right break-words">{{ deliveryLine }}</dd>
        </div>
      </dl>
      <Button type="button" size="lg" class="w-full" @click="backToStore">Volver a la tienda</Button>
    </template>

    <template v-else-if="view === 'declined'">
      <h1 class="font-pixel text-lg uppercase">Pago rechazado</h1>
      <p class="text-sm">{{ declinedReason }}</p>
      <p class="text-sm">No se hizo ningún cobro y la obra sigue disponible para ti.</p>
      <dl class="flex w-full flex-col gap-2 border-2 border-border bg-paper p-3 text-left text-xs shadow-hard">
        <div class="flex justify-between gap-3">
          <dt>Pedido</dt>
          <dd class="min-w-0 break-all">{{ transaction?.reference }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt>Estado</dt>
          <dd class="font-semibold text-destructive">{{ statusLabel }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt>Tarjeta</dt>
          <dd>{{ cardLine }}</dd>
        </div>
      </dl>
    </template>

    <template v-else-if="view === 'error'">
      <h1 class="font-pixel text-lg uppercase">No pudimos completar el pago</h1>
      <p class="text-sm">No se hizo ningún cobro.</p>
    </template>

    <template v-else-if="view === 'expired'">
      <h1 class="font-pixel text-lg uppercase">La reserva venció</h1>
      <p class="text-sm">Pasaron 15 minutos sin confirmar el pago y la copia volvió a la tienda.</p>
    </template>

    <div v-if="canRetryCard" class="flex w-full flex-col gap-2">
      <Button type="button" size="lg" class="w-full" @click="retryWithNewCard">Intentar con otra tarjeta</Button>
      <Button type="button" size="lg" variant="outline" class="w-full" @click="backToStore">Volver a la tienda</Button>
    </div>
    <Button v-else-if="view === 'expired'" type="button" size="lg" class="w-full" @click="backToStore">
      Volver a la tienda
    </Button>
  </section>
</template>
