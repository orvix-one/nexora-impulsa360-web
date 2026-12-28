<script setup>
import { computed, ref, useTemplateRef } from 'vue'
import { reemplazarFotoActivacion } from '../../lib/activacionesService'
import { TIPOS_FOTO, validarFoto } from '../../lib/activaciones/edicion'
import { getErrorMessage, notifyError, notifySuccess, notifyWarning } from '../../lib/feedback'

const props = defineProps({
  activacionId: { type: String, required: true },
  tipo: { type: String, required: true },
  etiqueta: { type: String, required: true },
})
const emit = defineEmits(['reemplazada'])
const ocupado = defineModel('ocupado', { type: Boolean, required: true })

const input = useTemplateRef('input')
const archivo = ref(null)
const subiendo = ref(false)
const textoBoton = computed(() => {
  if (subiendo.value) return 'Reemplazando...'
  return props.tipo === 'principal' ? 'Reemplazar evidencia' : `Reemplazar ${props.etiqueta}`
})

function limpiar() {
  archivo.value = null
  if (input.value) input.value.value = ''
}

function seleccionar(event) {
  const seleccionado = event.target.files?.[0] ?? null
  const error = seleccionado && validarFoto(seleccionado)
  if (error) {
    limpiar()
    notifyWarning(error)
    return
  }
  archivo.value = seleccionado
}

async function reemplazar() {
  subiendo.value = true
  ocupado.value = true
  try {
    const { activation, warning } = await reemplazarFotoActivacion(props.activacionId, props.tipo, archivo.value)
    emit('reemplazada', activation)
    limpiar()
    if (warning) notifyWarning(warning)
    else notifySuccess(`Evidencia ${props.etiqueta} reemplazada.`)
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    subiendo.value = false
    ocupado.value = false
  }
}
</script>

<template>
  <label>
    <span class="field-label">Evidencia {{ etiqueta }}</span>
    <input ref="input" type="file" :accept="TIPOS_FOTO.join(',')" class="input-texto" @change="seleccionar" />
    <button type="button" class="boton boton-editar" :disabled="!archivo" @click="reemplazar">{{ textoBoton }}</button>
  </label>
</template>
