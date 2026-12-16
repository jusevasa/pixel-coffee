<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import PixelCup from '@/components/layout/PixelCup.vue';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';
import type { CartItem } from '@/store/modules/cart/state';
import { payGuard } from '@/store/resume/pay-guard';
import CartLineItem from './CartLineItem.vue';

const { t } = useI18n();
const store = useAppStore();
const router = useRouter();
const route = useRoute();

const open = computed(() => store.state.ui.cartOpen);
const frozen = computed(() => store.state.payment.payAttempted);
const lines = computed(() => store.getters['cart/lines']);
const isEmpty = computed(() => store.getters['cart/isEmpty']);
const subtotal = computed(() => formatCop(store.getters['cart/subtotalInCents']));

function capFor(productId: string): number {
  return store.getters['cart/capFor'](productId);
}

function setQuantity(productId: string, quantity: number) {
  return store.dispatch('cart/setQuantity', { productId, quantity });
}

function remove(productId: string) {
  return store.dispatch('cart/remove', productId);
}

async function emptyCart() {
  const removed: CartItem[] = await store.dispatch('cart/empty');
  if (removed.length === 0) return;
  toast(t('ui.cart.cleared'), {
    action: { label: t('ui.cart.undo'), onClick: () => store.dispatch('cart/restore', removed) },
  });
}

function close() {
  return store.dispatch('ui/closeCart');
}

function changeOpen(value: boolean) {
  return store.dispatch(value ? 'ui/openCart' : 'ui/closeCart');
}

async function proceed() {
  await close();
  await router.push(payGuard(store.state, isEmpty.value) ?? { name: 'pay' });
}

async function viewCollection() {
  await close();
  await router.push({ name: 'collection' });
}

watch(
  () => route.fullPath,
  () => {
    if (open.value) return close();
  },
);

watch(open, (value) => {
  if (value && !store.state.catalog.listed) return store.dispatch('catalog/fetchProducts');
});
</script>

<template>
  <Sheet :open="open" @update:open="changeOpen">
    <SheetContent
      class="w-full gap-0 border-l-2 border-border p-0 data-[state=closed]:duration-200 data-[state=open]:duration-200 motion-reduce:animate-none motion-reduce:transition-none sm:w-82.5 sm:max-w-none"
    >
      <SheetHeader class="flex-row items-center justify-between gap-3 border-b-2 border-border pr-14">
        <SheetTitle class="font-pixel text-base uppercase">{{ t('ui.cart.title') }}</SheetTitle>
        <Button
          v-if="!isEmpty && !frozen"
          type="button"
          variant="link"
          size="sm"
          class="h-auto p-0 text-xs text-destructive"
          @click="emptyCart"
        >
          {{ t('ui.cart.clear') }}
        </Button>
        <SheetDescription class="sr-only">{{ t('ui.cart.description') }}</SheetDescription>
      </SheetHeader>
      <div
        v-if="isEmpty"
        class="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
      >
        <PixelCup :size="64" />
        <p class="font-pixel text-sm uppercase">{{ t('ui.cart.empty') }}</p>
        <Button type="button" @click="viewCollection">{{ t('ui.home.viewCollection') }}</Button>
      </div>
      <template v-else>
        <ul class="min-h-0 flex-1 overflow-y-auto">
          <CartLineItem
            v-for="line in lines"
            :key="line.product.id"
            :line="line"
            :cap="capFor(line.product.id)"
            :frozen="frozen"
            @update:quantity="setQuantity(line.product.id, $event)"
            @remove="remove(line.product.id)"
          />
        </ul>
        <SheetFooter class="gap-3 border-t-2 border-border bg-paper">
          <p class="flex items-baseline justify-between font-pixel text-sm uppercase">
            <span>{{ t('ui.summary.subtotal') }}</span>
            <span data-testid="cart-subtotal">{{ subtotal }}</span>
          </p>
          <p class="text-xs">{{ t('ui.cart.shippingNote') }}</p>
          <Button type="button" size="lg" class="w-full" @click="proceed">{{ t('ui.cart.proceed') }}</Button>
          <Button type="button" variant="outline" class="w-full" @click="close">{{ t('ui.cart.keepShopping') }}</Button>
        </SheetFooter>
      </template>
    </SheetContent>
  </Sheet>
</template>
