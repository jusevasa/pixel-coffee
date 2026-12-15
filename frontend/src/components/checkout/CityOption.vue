<script setup lang="ts">
import { Check } from 'lucide-vue-next';
import { SelectItem, SelectItemIndicator, SelectItemText } from 'reka-ui';
import { useId } from 'vue';

defineProps<{ value: string; name: string; fee: string }>();

const feeId = useId();
</script>

<template>
  <SelectItem
    data-slot="select-item"
    :value="value"
    :aria-describedby="feeId"
    class="focus:bg-accent focus:text-accent-foreground relative flex w-full cursor-default items-center gap-0 py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted-foreground"
  >
    <span class="absolute right-2 flex size-3.5 items-center justify-center">
      <SelectItemIndicator>
        <Check class="size-4" />
      </SelectItemIndicator>
    </span>
    <SelectItemText>{{ name }}</SelectItemText>
    <span aria-hidden="true" class="whitespace-pre"> · </span>
    <span :id="feeId">{{ fee }}</span>
  </SelectItem>
</template>
