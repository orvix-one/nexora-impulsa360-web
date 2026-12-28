<script setup>
import { computed, nextTick } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  etiqueta: { type: String, required: true },
  vacio: { type: String, required: true },
  opciones: { type: Array, required: true },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

const normalizadas = computed(() => props.opciones.map((opcion) =>
  (typeof opcion === 'string' ? { key: opcion, label: opcion } : opcion)))
const esHistorico = computed(() => Boolean(props.modelValue) &&
  !normalizadas.value.some(({ key }) => key === props.modelValue))

async function cambiar({ target }) {
  emit('update:modelValue', target.value)
  // The parent may reject the change; the native select would keep showing the rejected option.
  await nextTick()
  target.value = props.modelValue ?? ''
}
</script>

<template>
  <label>
    <span class="field-label">{{ etiqueta }}</span>
    <select :value="modelValue ?? ''" class="input-texto" :disabled="disabled" @change="cambiar">
      <option value="">{{ vacio }}</option>
      <option v-if="esHistorico" :value="modelValue">Histórico: {{ modelValue }}</option>
      <option v-for="{ key, label } in normalizadas" :key="key" :value="key">{{ label }}</option>
    </select>
  </label>
</template>
