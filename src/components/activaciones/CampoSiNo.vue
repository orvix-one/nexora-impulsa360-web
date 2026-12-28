<script setup>
defineProps({
  etiqueta: { type: String, required: true },
})
const valor = defineModel({ type: Boolean, required: true })
</script>

<template>
  <label>
    <span class="field-label">{{ etiqueta }}</span>
    <select v-model="valor" class="input-texto">
      <option :value="false">No</option>
      <option :value="true">Sí</option>
    </select>
  </label>
</template>
