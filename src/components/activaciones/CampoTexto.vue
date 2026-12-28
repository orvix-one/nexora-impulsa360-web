<script setup>
defineOptions({ inheritAttrs: false })
defineProps({
  etiqueta: { type: String, required: true },
})
const valor = defineModel({ type: String, default: '' })
</script>

<template>
  <label>
    <span class="field-label">{{ etiqueta }}</span>
    <input v-model="valor" class="input-texto" v-bind="$attrs" />
  </label>
</template>
