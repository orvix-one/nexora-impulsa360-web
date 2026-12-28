<script setup>
import { computed, ref } from 'vue'
import { actualizarActivacion } from '../../lib/activacionesService'
import { columnaNombreComercial, columnaResultado, construirCambios, crearFormulario, validarEdicion } from '../../lib/activaciones/edicion'
import { tieneValor } from '../../lib/activaciones/detalle'
import { getErrorMessage, notifyError, notifySuccess, notifyWarning } from '../../lib/feedback'
import {
  ACTIVATION_CATEGORIES,
  ACTIVATION_ERROR_TYPES,
  ACTIVATION_TYPES_BY_CATEGORY,
  COMMERCE_CATEGORIES,
  STORE_SIZES,
  isCreditosEligible,
  isGeneralCommerce,
  isRemesasEligible,
  normalizeActivationClassification,
  secondaryPhotoLabel,
} from '../../../shared/activationEditing.js'
import CampoOpciones from './CampoOpciones.vue'
import CampoSiNo from './CampoSiNo.vue'
import CampoTexto from './CampoTexto.vue'
import ReemplazoFoto from './ReemplazoFoto.vue'

const PASOS = [
  { key: 'descargo_app', label: 'Descargó la app' },
  { key: 'registro', label: 'Registro' },
  { key: 'cash_in', label: 'Cash-In' },
  { key: 'cash_out', label: 'Cash-Out' },
  { key: 'p2p', label: 'P2P' },
  { key: 'qr_fisico', label: 'QR físico' },
  { key: 'respaldo', label: 'Respaldo' },
]

const props = defineProps({
  activacion: { type: Object, required: true },
})
const emit = defineEmits(['actualizada', 'terminar'])
const ocupado = defineModel('ocupado', { type: Boolean, required: true })

const inicial = crearFormulario(props.activacion)
const form = ref({ ...inicial })
const motivo = ref('')
const guardando = ref(false)

const esPersona = computed(() => ['transeunte', 'cliente_antiguo'].includes(form.value.tipo_grupo))
const nombresVisible = computed(() => esPersona.value || tieneValor(props.activacion.nombres_cliente))
const nombreComercialVisible = computed(() => {
  const columna = columnaNombreComercial(props.activacion)
  return Boolean(columna) && (!esPersona.value || tieneValor(props.activacion[columna]))
})
const esComercio = computed(() => isGeneralCommerce(form.value.tipo_grupo, form.value.tipo_activacion))
const productos = computed(() => [
  { key: 'creditos', label: 'Créditos', visible: isCreditosEligible(form.value) || form.value.creditos },
  { key: 'remesas', label: 'Remesas', visible: isRemesasEligible(form.value) || form.value.remesas },
].filter(({ visible }) => visible))
const fotos = computed(() => [
  { tipo: 'principal', etiqueta: 'principal' },
  { tipo: 'cash-in', etiqueta: secondaryPhotoLabel(props.activacion) },
])
const motivoFaltante = computed(() => !motivo.value.trim())

function reclasificar(cambios) {
  form.value = normalizeActivationClassification({ ...form.value, ...cambios })
}

function cambiarCategoria(categoria) {
  if (window.confirm('Cambiar la categoría limpiará únicamente los campos incompatibles. ¿Continuar?')) {
    reclasificar({ tipo_grupo: categoria, tipo_activacion: '' })
  }
}

function cambiarSubtipo(subtipo) {
  const limpiaComercio = esComercio.value && !isGeneralCommerce(form.value.tipo_grupo, subtipo)
  if (!limpiaComercio || window.confirm('Este tipo no utiliza datos de rubro comercial. ¿Cambiar y limpiar esos campos?')) {
    reclasificar({ tipo_activacion: subtipo })
  }
}

async function guardar() {
  const error = validarEdicion(form.value, motivo.value, props.activacion)
  if (error) {
    notifyWarning(error)
    return
  }
  guardando.value = true
  ocupado.value = true
  try {
    const activacion = await actualizarActivacion(props.activacion.id, {
      cambios: construirCambios(form.value, inicial, props.activacion),
      motivo: motivo.value,
      categoria: form.value.tipo_grupo,
    })
    emit('actualizada', activacion)
    emit('terminar')
    notifySuccess('Activacion actualizada correctamente.')
  } catch (errorGuardado) {
    notifyError(getErrorMessage(errorGuardado))
  } finally {
    guardando.value = false
    ocupado.value = false
  }
}
</script>

<template>
  <form class="detalle-body" @submit.prevent="guardar">
    <fieldset class="edicion-activacion" :disabled="ocupado">
      <CampoTexto v-if="nombreComercialVisible" v-model="form.nombre_comercial" etiqueta="Nombre del cliente o comercio" />
      <template v-if="nombresVisible">
        <CampoTexto v-model="form.nombres_cliente" etiqueta="Nombres" />
        <CampoTexto v-model="form.apellidos_cliente" etiqueta="Apellidos" />
        <CampoTexto v-model="form.ci_cliente" etiqueta="Cédula de identidad" />
      </template>
      <CampoTexto v-model="form.telefono_cliente" etiqueta="Telefono" inputmode="tel" />
      <CampoTexto v-model="form.email_cliente" etiqueta="Correo" type="email" />
      <CampoTexto :model-value="form.plaza" etiqueta="Municipio (por GPS)" disabled />
      <CampoTexto v-model="form.zona_activacion" etiqueta="Barrio / zona" />
      <CampoOpciones
        :model-value="form.tipo_grupo"
        etiqueta="Categoría"
        vacio="Selecciona categoría"
        :opciones="ACTIVATION_CATEGORIES"
        @update:model-value="cambiarCategoria"
      />
      <CampoOpciones
        :model-value="form.tipo_activacion"
        etiqueta="Subtipo"
        vacio="Selecciona subtipo"
        :opciones="ACTIVATION_TYPES_BY_CATEGORY[form.tipo_grupo] ?? []"
        :disabled="!form.tipo_grupo"
        @update:model-value="cambiarSubtipo"
      />
      <CampoOpciones
        v-if="form.tipo_grupo === 'tienda_barrio'"
        v-model="form.tamano_tienda"
        etiqueta="Tamaño de tienda"
        vacio="Selecciona tamaño"
        :opciones="STORE_SIZES"
      />
      <CampoTexto v-if="columnaResultado(activacion)" v-model="form.resultado" etiqueta="Resultado o estado" />
      <template v-if="esComercio">
        <CampoOpciones v-model="form.rubro_comercio" etiqueta="Rubro del comercio" vacio="Selecciona rubro" :opciones="COMMERCE_CATEGORIES" />
        <CampoTexto v-if="form.rubro_comercio === 'Otro'" v-model="form.rubro_comercio_otro" etiqueta="Otro rubro" />
        <label>
          <span class="field-label">Comercio fuera de mercado</span>
          <select v-model="form.comercio_fuera_mercado" class="input-texto">
            <option :value="null">Selecciona</option>
            <option :value="false">No</option>
            <option :value="true">Si</option>
          </select>
        </label>
      </template>
      <CampoSiNo v-for="{ key, label } in [...productos, ...PASOS]" :key="key" v-model="form[key]" :etiqueta="label" />
      <label class="edicion-field-wide">
        <span class="field-label">Observaciones</span>
        <textarea v-model="form.observaciones" class="input-texto" rows="3"></textarea>
      </label>
      <CampoSiNo v-model="form.hubo_error" etiqueta="Hubo error" />
      <CampoOpciones v-if="form.hubo_error" v-model="form.tipo_error" etiqueta="Tipo de error" vacio="Selecciona tipo" :opciones="ACTIVATION_ERROR_TYPES" />
      <label v-if="form.hubo_error && form.tipo_error === 'Otro'" class="edicion-field-wide">
        <span class="field-label">Descripcion del error</span>
        <textarea v-model="form.descripcion_error" class="input-texto" rows="3"></textarea>
      </label>
      <ReemplazoFoto
        v-for="foto in fotos"
        :key="foto.tipo"
        v-model:ocupado="ocupado"
        v-bind="foto"
        :activacion-id="activacion.id"
        @reemplazada="emit('actualizada', $event)"
      />
      <label class="edicion-field-wide">
        <span class="field-label">Motivo de edicion</span>
        <textarea v-model="motivo" class="input-texto" rows="3" placeholder="Obligatorio"></textarea>
      </label>
      <p v-if="motivoFaltante" class="inline-warning edicion-field-wide">Guardar se habilitará cuando ingreses el motivo de edición.</p>
    </fieldset>
    <div class="confirm-actions">
      <button type="button" class="boton boton-cancelar" :disabled="ocupado" @click="emit('terminar')">Cancelar</button>
      <button
        type="submit"
        class="boton boton-guardar"
        :disabled="ocupado || motivoFaltante"
        :title="motivoFaltante ? 'Ingresa el motivo de edición para guardar.' : ''"
      >
        {{ guardando ? 'Guardando...' : 'Guardar cambios' }}
      </button>
    </div>
  </form>
</template>
