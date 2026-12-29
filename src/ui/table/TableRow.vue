<script setup>
import { cn } from 'cn'

const props = defineProps({
  class: {
    type: [Boolean, null, String, Object, Array],
    required: false,
    skipCheck: true,
  },
})
</script>

<template>
  <tr
    data-slot="table-row"
    :class="
      cn('data-[state=selected]:bg-muted border-b', props.class)
    "
  >
    <slot />
  </tr>
</template>
