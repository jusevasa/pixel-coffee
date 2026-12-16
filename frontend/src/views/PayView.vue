<script setup lang="ts">
import { computed, onMounted, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import BusyButton from '@/components/checkout/BusyButton.vue';
import CardForm from '@/components/checkout/CardForm.vue';
import DeliveryForm from '@/components/checkout/DeliveryForm.vue';
import TermsField from '@/components/checkout/TermsField.vue';
import { PAGE_WIDTH_CLASS } from '@/components/layout/page-width.constants';
import { ACTION_BAR_CLASS } from '@/components/pay/action-bar.constants';
import ConfirmingPayment from '@/components/pay/ConfirmingPayment.vue';
import OrderSummary from '@/components/pay/OrderSummary.vue';
import OrderSummaryBar from '@/components/pay/OrderSummaryBar.vue';
import PayStepItem from '@/components/pay/PayStepItem.vue';
import PayViewSkeleton from '@/components/pay/PayViewSkeleton.vue';
import ReviewStep from '@/components/pay/ReviewStep.vue';
import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { cityNameOf } from '@/domain/checkout/city-name';
import { paymentMessage } from '@/domain/checkout/payment-message';
import { cardSummary, deliverySummary } from '@/domain/checkout/step-summary';
import { cartSummaryLines } from '@/domain/order/summary-lines';
import { privateHead } from '@/domain/seo/page-heads';
import { usePageHead } from '@/lib/page-head';
import { useAppStore } from '@/store';
import { payGuard } from '@/store/resume/pay-guard';
import type { PayStep } from '@/store/types/pay-step';

type StepState = 'open' | 'done' | 'locked';

const { t } = useI18n();
const store = useAppStore();
const router = useRouter();
const actionBar = ACTION_BAR_CLASS;

const ready = ref(false);
const summaryOpen = ref(false);
const showPanel = ref(false);
const leaving = ref(false);
const summaryId = useId();

usePageHead(() => privateHead(t('seo.pay')));

const unanswered = computed(
  () => store.state.payment.payAttempted && store.state.payment.busy !== 'paying',
);
const step = computed(() => store.state.checkout.step);
const completed = computed(() => store.state.checkout.completed);
const lines = computed(() => store.getters['cart/lines']);
const summaryLines = computed(() => cartSummaryLines(lines.value));
const quote = computed(() => store.state.checkout.quote);
const fresh = computed(() => store.getters['checkout/quoteFresh']);
const freshQuote = computed(() => (fresh.value ? quote.value : null));
const baseFee = computed(() => store.state.catalog.delivery?.baseFeeInCents ?? null);
const cities = computed(() => store.getters['catalog/cities']);
const barTotal = computed(
  () => freshQuote.value?.totalInCents ?? store.getters['cart/subtotalInCents'],
);
const reviewing = computed(
  () => store.state.payment.busy === 'tokenizing' || store.state.checkout.quoting,
);
const cardMessage = computed(() =>
  paymentMessage(store.state.payment.error, store.state.checkout.quoteError),
);
const frozenTotal = ref(0);
const summaryClass = computed(() => ({ 'hidden md:block': !summaryOpen.value }));

const deliveryLine = computed(() =>
  deliverySummary(
    store.state.checkout.delivery,
    cityNameOf(cities.value, store.state.checkout.delivery.cityCode),
  ),
);
const cardLine = computed(() => {
  const meta = store.state.checkout.cardMeta;
  return meta ? cardSummary(meta) : '';
});

const STEP_ORDER: PayStep[] = ['delivery', 'card', 'review'];

function stateOf(value: PayStep): StepState {
  if (step.value === value) return 'open';
  if (value === 'review') return 'locked';
  const reachable = completed.value[value] && completed.value.delivery;
  return reachable ? 'done' : 'locked';
}

const states = computed(
  () =>
    Object.fromEntries(STEP_ORDER.map((value) => [value, stateOf(value)])) as Record<
      PayStep,
      StepState
    >,
);

function editStep(value: PayStep) {
  return store.dispatch('checkout/editStep', value);
}

function continueToCard() {
  return store.dispatch('checkout/completeDelivery');
}

function reviewOrder() {
  return store.dispatch('checkout/reviewOrder');
}

function toggleSummary() {
  summaryOpen.value = !summaryOpen.value;
}

async function showNotice() {
  if (store.state.ui.pendingNotice === null) return;
  const text = await store.dispatch('ui/takeNotice');
  if (text) toast(text);
}

async function redirectIfGuarded(): Promise<boolean> {
  const target = payGuard(store.state, store.getters['cart/isEmpty']);
  if (!target) return false;
  await router.replace(target);
  return true;
}

async function ensureProducts() {
  if (!store.state.catalog.listed) await store.dispatch('catalog/fetchProducts');
}

async function ensureCities() {
  if (store.state.catalog.delivery) return;
  try {
    await store.dispatch('catalog/fetchDeliveryOptions');
  } catch {
    return;
  }
}

async function prepare() {
  if (await redirectIfGuarded()) return;
  if (unanswered.value) {
    showPanel.value = true;
    return;
  }
  await ensureProducts();
  const adjusted: string | null = await store.dispatch('cart/reconcile');
  if (adjusted) toast(adjusted);
  if (await redirectIfGuarded()) return;
  await ensureCities();
  if (!store.state.payment.acceptance) await store.dispatch('payment/loadAcceptanceLinks');
  if (store.state.checkout.step === 'review') await store.dispatch('checkout/enterReview');
  ready.value = true;
}

async function settled(id: string) {
  await router.replace({ name: 'order', params: { id } });
}

function released() {
  showPanel.value = false;
  return prepare();
}

async function leaveEmptied() {
  await showNotice();
  await store.dispatch('checkout/clearCartEmptied');
  await router.replace({ name: 'collection' });
}

onMounted(prepare);
watch(() => store.state.ui.pendingNotice, showNotice, { immediate: true });
watch(
  () => store.state.checkout.cartEmptied,
  (emptied) => {
    if (emptied) return leaveEmptied();
  },
);
watch(
  () => store.state.payment.transactionId,
  (id) => {
    if (!id || leaving.value) return;
    frozenTotal.value = barTotal.value;
    leaving.value = true;
  },
  { flush: 'sync' },
);
watch(unanswered, (now) => {
  if (now) showPanel.value = true;
});
</script>

<template>
  <main class="flex flex-col gap-4 pt-4 pb-40 md:pb-8" :class="PAGE_WIDTH_CLASS">
    <h1 v-if="!showPanel" class="sr-only">{{ t('seo.pay') }}</h1>
    <ConfirmingPayment v-if="showPanel" @settled="settled" @released="released" />
    <section v-else-if="leaving" class="flex flex-col gap-4" aria-live="polite">
      <OrderSummaryBar :total-in-cents="frozenTotal" :open="false" :controls="summaryId" />
      <BusyButton type="button" size="lg" class="w-full" data-testid="pay" :busy="true" :busy-label="t('ui.pay.processing')">
        {{ t('ui.pay.pay') }}
      </BusyButton>
    </section>
    <template v-else-if="ready">
      <OrderSummaryBar :total-in-cents="barTotal" :open="summaryOpen" :controls="summaryId" @toggle="toggleSummary" />
      <div class="grid gap-4 md:grid-cols-3 md:items-start md:gap-8">
        <Accordion type="single" :model-value="step" class="flex flex-col gap-3 md:col-span-2">
          <PayStepItem value="delivery" :number="1" :title="t('ui.pay.delivery')" :state="states.delivery" :summary="deliveryLine" @edit="editStep('delivery')">
            <DeliveryForm class="pb-4" @submit="continueToCard">
              <div :class="actionBar">
                <Button type="submit" size="lg" class="w-full" data-testid="continue-card">
                  {{ t('ui.pay.continueToCard') }}
                </Button>
              </div>
            </DeliveryForm>
          </PayStepItem>
          <PayStepItem value="card" :number="2" :title="t('ui.pay.card')" :state="states.card" :summary="cardLine" @edit="editStep('card')">
            <div class="flex flex-col gap-4 pb-4">
              <fieldset :disabled="reviewing" class="flex min-w-0 flex-col gap-4 disabled:opacity-60">
                <CardForm />
                <TermsField />
              </fieldset>
              <p v-if="cardMessage" role="alert" class="text-sm font-medium text-destructive">{{ cardMessage }}</p>
              <div :class="actionBar">
                <BusyButton
                  type="button"
                  size="lg"
                  class="w-full"
                  data-testid="review-order"
                  :busy="reviewing"
                  :busy-label="t('ui.pay.validatingCard')"
                  @click="reviewOrder"
                >
                  {{ t('ui.pay.reviewOrder') }}
                </BusyButton>
              </div>
            </div>
          </PayStepItem>
          <PayStepItem value="review" :number="3" :title="t('ui.pay.reviewStep')" :state="states.review" summary="">
            <ReviewStep />
          </PayStepItem>
        </Accordion>
        <aside :id="summaryId" data-testid="order-summary" class="order-first md:sticky md:top-4 md:order-none" :class="summaryClass">
          <OrderSummary :lines="summaryLines" :amounts="freshQuote" :base-fee-in-cents="baseFee" />
        </aside>
      </div>
    </template>
    <PayViewSkeleton v-else />
  </main>
</template>
