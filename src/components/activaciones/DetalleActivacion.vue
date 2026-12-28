<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { eliminarActivacion, fetchActivacionDetalle } from '../../lib/activacionesService'
import { clienteOComercio, esUrl, formatearValor, seccionesDetalle } from '../../lib/activaciones/detalle'
import { useAuth } from '../../lib/authStore'
import { getErrorMessage, notifyError, notifySuccess, notifyWarning, requestPasswordConfirmation } from '../../lib/feedback'
import { logClientError } from '../../lib/logging'
import EdicionActivacion from './EdicionActivacion.vue'

const props = defineProps({
  activacion: { type: Object, required: true },
})
const emit = defineEmits(['cerrar', 'actualizada', 'eliminada'])

const { isAdmin } = useAuth()
const detalle = ref(props.activacion)
const cargando = ref(false)
const editando = ref(false)
const guardando = ref(false)
const eliminando = ref(false)
const secciones = computed(() => seccionesDetalle(detalle.value))
let abierto = true

async function cargar() {
  if (!props.activacion.id) return
  cargando.value = true
  try {
    const completa = await fetchActivacionDetalle(props.activacion.id)
    if (completa) detalle.value = completa
  } catch (error) {
    if (!abierto) return
    logClientError('activaciones.detalle', error)
    notifyError(getErrorMessage(error))
  } finally {
    cargando.value = false
  }
}

function cerrar() {
  if (!guardando.value && !eliminando.value) emit('cerrar')
}

function onActualizada(activacion) {
  detalle.value = activacion
  emit('actualizada', { activation: activacion })
}

async function eliminar() {
  const password = await requestPasswordConfirmation({
    title: 'Eliminar activacion',
    message: 'Ingresa tu contraseña actual para eliminar el registro y sus fotos de forma permanente.',
    confirmLabel: 'Eliminar definitivamente',
  })
  if (!password) return

  eliminando.value = true
  try {
    const { id } = detalle.value
    const resultado = await eliminarActivacion(id, password)
    emit('eliminada', { id })
    if (resultado?.photoDelete?.ok === false) {
      notifyWarning('Activacion eliminada, pero no fue posible borrar la foto en Storage. Revisa limpieza manual.')
    } else {
      notifySuccess(resultado?.photoDelete?.attempted
        ? 'Activacion y foto eliminadas correctamente.'
        : 'Activacion eliminada correctamente.')
    }
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    eliminando.value = false
  }
}

onBeforeUnmount(() => { abierto = false })
cargar()
</script>

<template>
  <Teleport to="body">
    <div class="detalle-overlay" @click.self="cerrar">
      <aside class="detalle-activacion" role="dialog" aria-modal="true" aria-label="Detalle de activacion">
        <header class="detalle-header">
          <div>
            <p class="view-kicker">Registro de activacion</p>
            <h3 class="detalle-title">{{ clienteOComercio(detalle) }}</h3>
          </div>
          <button
            v-if="isAdmin && !editando"
            type="button"
            class="boton boton-editar"
            :disabled="!detalle.id || cargando || eliminando"
            @click="editando = true"
          >
            Editar
          </button>
          <button type="button" class="detalle-close" aria-label="Cerrar detalle" @click="cerrar">×</button>
        </header>

        <p v-if="cargando" class="panel-empty">Cargando detalle completo...</p>
        <EdicionActivacion
          v-if="editando"
          v-model:ocupado="guardando"
          :activacion="detalle"
          @actualizada="onActualizada"
          @terminar="editando = false"
        />

        <div v-else class="detalle-body">
          <section v-for="seccion in secciones" :key="seccion.title" class="detalle-section">
            <h4>{{ seccion.title }}</h4>
            <dl class="detalle-grid">
              <div
                v-for="campo in seccion.fields"
                :key="campo.key"
                class="detalle-field"
                :class="{ 'detalle-field-wide': campo.image || typeof campo.value === 'object' }"
              >
                <dt>{{ campo.label }}</dt>
                <dd v-if="campo.image">
                  <a v-if="campo.fotoUrl" :href="campo.fotoUrl" target="_blank" rel="noreferrer">
                    <img :src="campo.fotoUrl" :alt="campo.label" class="detalle-thumbnail" />
                  </a>
                  <span v-else>No disponible</span>
                </dd>
                <dd v-else-if="esUrl(campo.value)">
                  <a :href="campo.value" target="_blank" rel="noreferrer" class="link-foto">Abrir enlace</a>
                </dd>
                <dd v-else>{{ formatearValor(campo.value, campo.key) }}</dd>
              </div>
            </dl>
          </section>
          <div v-if="isAdmin" class="confirm-actions">
            <button type="button" class="boton boton-eliminar" :disabled="eliminando || !detalle.id" @click="eliminar">
              {{ eliminando ? 'Eliminando...' : 'Eliminar activacion' }}
            </button>
          </div>
        </div>
      </aside>
    </div>
  </Teleport>
</template>
