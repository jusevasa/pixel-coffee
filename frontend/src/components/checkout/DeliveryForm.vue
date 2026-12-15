<script setup lang="ts">
import { computed, onMounted, useId } from 'vue';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  SelectContent,
  Select as SelectRoot,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { formatCop } from '@/domain/money';
import { useAppStore } from '@/store';
import CityOption from './CityOption.vue';
import { errorClass, fieldClass, labelClass } from './field-classes.constants';

const CITY_AUTOCOMPLETE = 'address-level2';
const store = useAppStore();
const ids = {
  fullName: useId(),
  email: useId(),
  phone: useId(),
  cityCode: useId(),
  addressLine: useId(),
  addressDetail: useId(),
  acceptedTerms: useId(),
};

const delivery = computed(() => store.state.checkout.delivery);
const errors = computed(
  () => store.getters['checkout/visibleDeliveryErrors'] as Partial<Record<DeliveryField, string>>,
);
const cities = computed(
  () =>
    store.getters['catalog/cities'] as { code: string; name: string; deliveryFeeInCents: number }[],
);
const selectedCity = computed(() => delivery.value.cityCode || undefined);
const CITY_PLACEHOLDER = 'Elige tu ciudad';
const cityOptions = computed(() =>
  cities.value.map((city) => ({
    code: city.code,
    name: city.name,
    fee: formatCop(city.deliveryFeeInCents),
  })),
);
const triggerLabel = computed(() => {
  const chosen = cityOptions.value.find((city) => city.code === selectedCity.value);
  return chosen ? `${chosen.name} · ${chosen.fee}` : CITY_PLACEHOLDER;
});
const acceptance = computed(() => store.state.payment.acceptance);
const providerName = computed(() => store.state.payment.providerName ?? 'la pasarela de pago');
const termsFailed = computed(
  () => !acceptance.value && store.state.payment.error === FAILURE_COPY.loadTerms.fallback,
);

onMounted(async () => {
  if (store.state.catalog.delivery) return;
  try {
    await store.dispatch('catalog/fetchDeliveryOptions');
  } catch {
    return;
  }
});

function errorId(field: DeliveryField): string {
  return `${ids[field]}-error`;
}

function describedBy(field: DeliveryField): string | undefined {
  return errors.value[field] ? errorId(field) : undefined;
}

function invalid(field: DeliveryField): true | undefined {
  return errors.value[field] ? true : undefined;
}

function update(patch: Partial<DeliveryInput>) {
  return store.dispatch('checkout/updateDelivery', patch);
}

function touch(field: DeliveryField) {
  return store.dispatch('checkout/touchDelivery', field);
}

async function onText(field: Exclude<DeliveryField, 'acceptedTerms'>, value: string | number) {
  await update({ [field]: String(value) });
}

async function onCity(value: unknown) {
  await update({ cityCode: String(value ?? '') });
}

async function onCityOpen(open: boolean) {
  if (!open) await touch('cityCode');
}

async function onTerms(value: boolean | 'indeterminate') {
  await update({ acceptedTerms: value === true });
  await touch('acceptedTerms');
}

function retryTerms() {
  return store.dispatch('payment/loadAcceptanceLinks');
}
</script>

<template>
  <form class="flex flex-col gap-4" novalidate @submit.prevent>
    <div class="flex flex-col gap-1">
      <label :for="ids.fullName" :class="labelClass">Nombre completo</label>
      <Input
        :id="ids.fullName"
        autocomplete="name"
        maxlength="120"
        :model-value="delivery.fullName"
        :aria-invalid="invalid('fullName')"
        :aria-describedby="describedBy('fullName')"
        @update:model-value="onText('fullName', $event)"
        @blur="touch('fullName')"
      />
      <p v-if="errors.fullName" :id="errorId('fullName')" :class="errorClass">{{ errors.fullName }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.email" :class="labelClass">Correo</label>
      <Input
        :id="ids.email"
        type="email"
        autocomplete="email"
        maxlength="254"
        :model-value="delivery.email"
        :aria-invalid="invalid('email')"
        :aria-describedby="describedBy('email')"
        @update:model-value="onText('email', $event)"
        @blur="touch('email')"
      />
      <p v-if="errors.email" :id="errorId('email')" :class="errorClass">{{ errors.email }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.phone" :class="labelClass">Celular</label>
      <div class="flex">
        <span
          data-testid="phone-prefix"
          class="flex items-center border-2 border-r-0 border-input bg-cream px-3 text-sm font-medium"
        >+57</span>
        <Input
          :id="ids.phone"
          type="text"
          inputmode="tel"
          autocomplete="tel-national"
          maxlength="20"
          :model-value="delivery.phone"
          :aria-invalid="invalid('phone')"
          :aria-describedby="describedBy('phone')"
          @update:model-value="onText('phone', $event)"
          @blur="touch('phone')"
        />
      </div>
      <p v-if="errors.phone" :id="errorId('phone')" :class="errorClass">{{ errors.phone }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.cityCode" :class="labelClass">Ciudad</label>
      <SelectRoot
        name="cityCode"
        :autocomplete="CITY_AUTOCOMPLETE"
        :model-value="selectedCity"
        @update:model-value="onCity"
        @update:open="onCityOpen"
      >
        <SelectTrigger
          :id="ids.cityCode"
          :class="fieldClass"
          :aria-invalid="invalid('cityCode')"
          :aria-describedby="describedBy('cityCode')"
        >
          <SelectValue :placeholder="CITY_PLACEHOLDER">{{ triggerLabel }}</SelectValue>
        </SelectTrigger>
        <SelectContent class="motion-reduce:animate-none">
          <CityOption
            v-for="city in cityOptions"
            :key="city.code"
            :value="city.code"
            :name="city.name"
            :fee="city.fee"
          />
        </SelectContent>
      </SelectRoot>
      <p v-if="errors.cityCode" :id="errorId('cityCode')" :class="errorClass">{{ errors.cityCode }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.addressLine" :class="labelClass">Dirección</label>
      <Input
        :id="ids.addressLine"
        autocomplete="address-line1"
        maxlength="160"
        :model-value="delivery.addressLine"
        :aria-invalid="invalid('addressLine')"
        :aria-describedby="describedBy('addressLine')"
        @update:model-value="onText('addressLine', $event)"
        @blur="touch('addressLine')"
      />
      <p v-if="errors.addressLine" :id="errorId('addressLine')" :class="errorClass">{{ errors.addressLine }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <label :for="ids.addressDetail" :class="labelClass">Apto, torre, indicaciones (opcional)</label>
      <Input
        :id="ids.addressDetail"
        autocomplete="address-line2"
        maxlength="120"
        :model-value="delivery.addressDetail"
        :aria-invalid="invalid('addressDetail')"
        :aria-describedby="describedBy('addressDetail')"
        @update:model-value="onText('addressDetail', $event)"
        @blur="touch('addressDetail')"
      />
      <p v-if="errors.addressDetail" :id="errorId('addressDetail')" :class="errorClass">{{ errors.addressDetail }}</p>
    </div>
    <div class="flex flex-col gap-1">
      <div class="flex items-start gap-3">
        <Checkbox
          :id="ids.acceptedTerms"
          data-testid="terms-checkbox"
          class="mt-0.5"
          :model-value="delivery.acceptedTerms"
          :aria-invalid="invalid('acceptedTerms')"
          :aria-describedby="describedBy('acceptedTerms')"
          @update:model-value="onTerms"
        />
        <Label
          :for="ids.acceptedTerms"
          data-testid="terms-label"
          class="block text-sm leading-snug font-normal"
        >
          <template v-if="acceptance">
            Acepto los
            <a :href="acceptance.acceptancePermalink" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2">términos y condiciones</a>
            y la
            <a :href="acceptance.personalAuthPermalink" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2">autorización de datos personales</a>
            de {{ providerName }}
          </template>
          <template v-else>
            Acepto los términos y condiciones y la autorización de datos personales de {{ providerName }}
          </template>
        </Label>
      </div>
      <p v-if="termsFailed" class="text-xs">
        {{ FAILURE_COPY.loadTerms.fallback }}.
        <button
          type="button"
          class="underline underline-offset-2 hover:text-primary"
          data-testid="terms-retry"
          @click="retryTerms"
        >
          Reintentar
        </button>
      </p>
      <p v-if="errors.acceptedTerms" :id="errorId('acceptedTerms')" :class="errorClass">{{ errors.acceptedTerms }}</p>
    </div>
  </form>
</template>
