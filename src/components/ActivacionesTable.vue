<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { clienteOComercio, resultadoActivacion } from '../lib/activaciones/detalle'
import { formatearFechaHoraConSegundos, formatearHora } from '../lib/fechas'
import { etiquetaCiudadActivacion } from '../lib/plazas'
import { contarRegistros } from '../../shared/text.js'
import DetalleActivacion from './activaciones/DetalleActivacion.vue'
import ExportarActivaciones from './activaciones/ExportarActivaciones.vue'
import FiltrosActivaciones from './activaciones/FiltrosActivaciones.vue'

const ESPERA_FILTROS_MS = 300
const COLUMNAS = [
  { titulo: 'Fecha', valor: (fila) => fila.fecha_activacion || formatearFechaHoraConSegundos(fila.created_at) },
  { titulo: 'Hora', valor: (fila) => formatearHora(fila.created_at) },
  { titulo: 'Activador o impulsador', valor: (fila) => fila.impulsador || '-' },
  { titulo: 'Cliente o comercio', valor: clienteOComercio },
  { titulo: 'Subtipo', valor: (fila) => fila.tipo_activacion || '-' },
  { titulo: 'Ciudad (plaza)', valor: (fila) => fila.plaza_activacion || '-' },
  { titulo: 'Municipio', valor: etiquetaCiudadActivacion },
]

const props = defineProps({
  activaciones: { type: Array, default: () => [] },
  filtros: { type: Object, required: true },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 50 },
  loading: { type: Boolean, default: false },
})
const emit = defineEmits(['activacion-eliminada', 'activacion-actualizada', 'filtrar', 'cambiar-pagina'])

const seleccionada = ref(null)
const filtrosVigentes = ref(props.filtros)
const totalPaginas = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const rangoVisible = computed(() => {
  if (!props.total) return '0'
  const desde = (props.page - 1) * props.pageSize + 1
  return `${desde}-${Math.min(props.total, desde + props.activaciones.length - 1)}`
})

let temporizador = null
function onCambiarFiltros(filtros) {
  filtrosVigentes.value = filtros
  clearTimeout(temporizador)
  temporizador = setTimeout(() => emit('filtrar', filtros), ESPERA_FILTROS_MS)
}
onBeforeUnmount(() => clearTimeout(temporizador))

function onEliminada(evento) {
  seleccionada.value = null
  emit('activacion-eliminada', evento)
}
</script>

<template>
  <div class="activaciones-container section-block">
    <div class="section-head">
      <h2 class="section-title">Bitacora Completa</h2>
      <p class="section-caption">
        Filtra la base por rango de fechas, impulsador, ciudad (plaza) o municipio y exporta los resultados.
      </p>
    </div>

    <FiltrosActivaciones :filtros="filtros" @cambiar="onCambiarFiltros" />

    <div class="toolbar-line">
      <ExportarActivaciones :filtros="filtrosVigentes" :total="total" />
      <span class="meta-pill">{{ loading ? 'Cargando...' : contarRegistros(total) }}</span>
    </div>

    <p v-if="!activaciones.length" class="panel-empty">
      {{ loading ? 'Cargando activaciones...' : 'No hay registros para los filtros seleccionados.' }}
    </p>

    <div v-else class="table-wrap activaciones-table-wrap activaciones-resumen-wrap" :class="{ 'tabla-cargando': loading }">
      <table class="tabla-activaciones">
        <thead>
          <tr>
            <th v-for="{ titulo } in COLUMNAS" :key="titulo">{{ titulo }}</th>
            <th>Estado o resultado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="fila in activaciones"
            :key="fila.id"
            class="activacion-row"
            tabindex="0"
            @click="seleccionada = fila"
            @keydown.enter="seleccionada = fila"
          >
            <td v-for="{ titulo, valor } in COLUMNAS" :key="titulo">{{ valor(fila) }}</td>
            <td>
              <span class="resultado-etiqueta" :class="{ 'resultado-error': fila.hubo_error === true }">{{ resultadoActivacion(fila) }}</span>
            </td>
            <td>
              <div class="acciones">
                <button class="boton boton-editar" @click.stop="seleccionada = fila">Ver detalle</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="total > pageSize" class="activaciones-paginacion">
      <button type="button" class="boton boton-pequeno" :disabled="loading || page <= 1" @click="emit('cambiar-pagina', page - 1)">Anterior</button>
      <span>{{ rangoVisible }} de {{ total }}</span>
      <button type="button" class="boton boton-pequeno" :disabled="loading || page >= totalPaginas" @click="emit('cambiar-pagina', page + 1)">Siguiente</button>
    </div>

    <DetalleActivacion
      v-if="seleccionada"
      :key="seleccionada.id"
      :activacion="seleccionada"
      @cerrar="seleccionada = null"
      @actualizada="emit('activacion-actualizada', $event)"
      @eliminada="onEliminada"
    />
  </div>
</template>
