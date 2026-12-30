<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    price: string;
    oldPrice: string;
    unit?: string;
    toFixed?: number;

    style?: Record<string, string>;
    oldPriceStyle?: Record<string, string>;
  }>(),
  {
    price: '',
    /**
     * 老价格 带航线
     */
    oldPrice: '',

    unit: '$',
    toFixed: 2,
    style: () => ({}),
    oldPriceStyle: () => ({}),
  },
);

const formatPrice = (val: string | number) => {
  const raw = String(val ?? '').replace(/[^0-9.-]/g, '');
  const num = parseFloat(raw);
  const fixed = isNaN(num) ? '0.00' : num.toFixed(props.toFixed);
  return `${props.unit}${fixed}`;
};
</script>

<template>
  <div class="price-cell">
    <span class="price-cell__current" :style="props.style">
      {{ formatPrice(price) }}
    </span>
    <span v-if="oldPrice" class="price-cell__old" :style="props.oldPriceStyle">
      {{ formatPrice(oldPrice) }}
    </span>
  </div>
</template>

<style scoped lang="scss">
.price-cell__current {
  color: red;
}

.price-cell__old {
  margin-left: 4px;
  text-decoration: line-through;
}
</style>
