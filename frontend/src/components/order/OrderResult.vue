<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import OrderResultSkeleton from '@/components/order/OrderResultSkeleton.vue';
import PixelMark from '@/components/order/PixelMark.vue';
import { Button } from '@/components/ui/button';
import { BRAND_NAMES } from '@/domain/card/brand-names';
import { orderNotice, workLine } from '@/domain/order/copies';
import { declinedStatusOf } from '@/domain/order/declined-status';
import { deliveryEstimate } from '@/domain/order/delivery-estimate';
import {
  copiesInOrder,
  orderMessage,
  reviewMessage,
  worksLabel,
} from '@/domain/order/order-message';
import { orderView } from '@/domain/order/order-view';
import { DECLINED_REASON, ORDER_VIEW_COPY, STATUS_LABEL } from '@/domain/order/order-view.map';
import { useAppStore } from '@/store';

const props = defineProps<{ orderId: string }>();

const { t } = useI18n();
const store = useAppStore();
const router = useRouter();

const transaction = computed(() => {
  const current = store.state.payment.transaction;
  return current && current.id === props.orderId ? current : null;
});
const polling = computed(() => store.state.payment.polling);
const status = computed(() => transaction.value?.status ?? null);

const view = computed(() =>
  orderView({ polling: polling.value, status: transaction.value?.status ?? null }),
);
const copy = computed(() => ORDER_VIEW_COPY[view.value]);

const items = computed(() => transaction.value?.items ?? []);
const copyCount = computed(() => copiesInOrder(items.value));
const message = computed(() => orderMessage(view.value, copyCount.value));
const reviewText = computed(() => reviewMessage(copyCount.value));
const worksTitle = computed(() => worksLabel(items.value.length));

const awaitingReview = computed(
  () =>
    Boolean(transaction.value?.needsReview) &&
    items.value.every((item) => item.assignedCopies.length === 0),
);

const workLines = computed(() =>
  items.value.map((item) => ({
    key: item.product.id,
    text: workLine({
      name: item.product.name,
      copies: item.assignedCopies,
      quantity: item.quantity,
    }),
  })),
);

const deliveryLine = computed(() => {
  const current = transaction.value;
  if (!current) return '';
  const detail = current.delivery.addressDetail?.trim() ?? '';
  return [current.delivery.addressLine, detail, current.delivery.cityName]
    .filter((part) => part !== '')
    .join(', ');
});

const estimate = computed(() => {
  const current = transaction.value;
  return current ? deliveryEstimate(current.delivery.cityCode) : '';
});

const cardLine = computed(() => {
  const card = transaction.value?.card;
  return card ? `${BRAND_NAMES[card.brand]} •••• ${card.last4}` : '';
});

const declinedStatus = computed(() => declinedStatusOf(status.value));
const declinedReason = computed(() => {
  const declined = declinedStatus.value;
  return declined ? DECLINED_REASON[declined] : null;
});
const statusLabel = computed(() => {
  const declined = declinedStatus.value;
  return declined ? STATUS_LABEL[declined] : null;
});

const waiting = computed(() => view.value === 'pending' || view.value === 'timeout');

const isCurrent = computed(() => store.state.payment.transactionId === props.orderId);
const retryable = computed(() => view.value === 'declined' || view.value === 'error');
const canRetryCard = computed(() => retryable.value && isCurrent.value);
const closing = computed(() => retryable.value || view.value === 'expired');

function loaderSquareStyle(index: number) {
  return { animationDelay: `${index * 120}ms` };
}

function recheck() {
  return store.dispatch('payment/pollTransaction', props.orderId);
}

async function backToStore() {
  const current = transaction.value;
  if (!current) return;
  if (current.status === 'APPROVED') {
    const text = orderNotice(
      current.items.map((item) => ({ name: item.product.name, copies: item.assignedCopies })),
    );
    if (text) await store.dispatch('ui/queueNotice', text);
  }
  if (isCurrent.value) await store.dispatch('checkout/resetFlow');
  await router.push({ name: 'collection' });
}

function goHome() {
  return router.push({ name: 'collection' });
}

async function retryWithNewCard() {
  await store.dispatch('payment/retryWithNewCard');
  await router.push({ name: 'pay' });
}
</script>

<template>
  <section class="flex flex-col items-center gap-4 border-2 border-border bg-paper p-4 text-center shadow-hard md:p-6">
    <OrderResultSkeleton v-if="view === 'loading'" :label="copy.title" />

    <template v-else-if="view === 'notFound'">
      <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
      <p class="text-sm">{{ message }}</p>
      <Button type="button" size="lg" class="w-full" @click="goHome">{{ copy.buttons.back }}</Button>
    </template>

    <template v-else-if="view === 'network'">
      <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
      <Button type="button" data-testid="recheck" @click="recheck">{{ copy.buttons.recheck }}</Button>
    </template>

    <template v-else-if="waiting">
      <div class="grid grid-cols-4 gap-1" aria-hidden="true" data-testid="loader">
        <i
          v-for="index in 8"
          :key="index"
          class="block size-4 bg-primary motion-safe:animate-pulse motion-reduce:animate-none"
          :class="{ 'opacity-30': index > 4 }"
          :style="loaderSquareStyle(index)"
        />
      </div>
      <template v-if="view === 'pending'">
        <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
        <p class="text-sm">{{ message }}</p>
        <span class="border-2 border-border bg-paper px-3 py-1 text-xs">{{ t('ui.order.pendingBadge', { reference: transaction?.reference }) }}</span>
      </template>
      <template v-else>
        <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
        <p class="text-sm">{{ message }} {{ t('ui.order.referenceLine', { reference: transaction?.reference }) }}</p>
        <Button type="button" data-testid="recheck" @click="recheck">{{ copy.buttons.recheck }}</Button>
      </template>
    </template>

    <template v-else-if="view === 'approved'">
      <PixelMark kind="check" />
      <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
      <p v-if="awaitingReview" class="text-sm">{{ reviewText }}</p>
      <p v-else class="text-sm">{{ message }}</p>
      <dl class="flex w-full flex-col gap-2 border-2 border-border bg-paper p-3 text-left text-xs shadow-hard">
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">{{ worksTitle }}</dt>
          <dd class="min-w-0 text-right font-semibold break-words">
            <p v-for="line in workLines" :key="line.key" data-testid="order-item">{{ line.text }}</p>
          </dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">{{ t('ui.order.order') }}</dt>
          <dd class="min-w-0 break-all">{{ transaction?.reference }}</dd>
        </div>
        <div v-if="transaction?.gatewayTransactionId" class="flex justify-between gap-3">
          <dt class="shrink-0">{{ t('ui.order.paymentRef') }}</dt>
          <dd class="min-w-0 break-all">{{ transaction.gatewayTransactionId }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">{{ t('ui.pay.delivery') }}</dt>
          <dd class="min-w-0 text-right break-words">{{ deliveryLine }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="shrink-0">{{ t('ui.order.estimate') }}</dt>
          <dd class="min-w-0 text-right">{{ estimate }}</dd>
        </div>
      </dl>
      <Button type="button" size="lg" class="w-full" @click="backToStore">{{ copy.buttons.back }}</Button>
    </template>

    <template v-else-if="view === 'declined'">
      <PixelMark kind="cross" />
      <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
      <p class="text-sm">{{ declinedReason }}</p>
      <p class="text-sm">{{ message }}</p>
      <dl class="flex w-full flex-col gap-2 border-2 border-border bg-paper p-3 text-left text-xs shadow-hard">
        <div class="flex justify-between gap-3">
          <dt>{{ t('ui.order.order') }}</dt>
          <dd class="min-w-0 break-all">{{ transaction?.reference }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt>{{ t('ui.order.status') }}</dt>
          <dd class="font-semibold text-destructive">{{ statusLabel }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt>{{ t('ui.pay.card') }}</dt>
          <dd>{{ cardLine }}</dd>
        </div>
      </dl>
    </template>

    <template v-else-if="view === 'error'">
      <PixelMark kind="cross" />
      <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
      <p class="text-sm">{{ message }}</p>
    </template>

    <template v-else-if="view === 'expired'">
      <h1 class="font-pixel text-lg uppercase">{{ copy.title }}</h1>
      <p class="text-sm">{{ message }}</p>
    </template>

    <div v-if="closing" class="flex w-full flex-col gap-2">
      <Button v-if="canRetryCard" type="button" size="lg" class="w-full" @click="retryWithNewCard">
        {{ copy.buttons.retry }}
      </Button>
      <Button
        type="button"
        size="lg"
        :variant="canRetryCard ? 'outline' : 'default'"
        class="w-full"
        @click="backToStore"
      >
        {{ copy.buttons.back }}
      </Button>
    </div>
  </section>
</template>
