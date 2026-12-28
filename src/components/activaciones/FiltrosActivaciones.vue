<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { fetchTerritorio } from '../../lib/activacionesService'
import { mismosFiltros } from '../../lib/filtrosActivaciones'
import { municipioPorEtiqueta, opcionesMunicipio } from '../../lib/filtrosTerritorio'
import { logClientError } from '../../lib/logging'

const props = defineProps({
  filtros: { type: Object, required: true },
})
const emit = defineEmits(['cambiar'])

const plazas = ref([])
const municipios = ref([])
const plaza = ref(props.filtros.plaza)
const municipioTexto = ref('')
const impulsador = ref(props.filtros.impulsador)
const fechaDesde = ref(props.filtros.fechaDesde)
const fechaHasta = ref(props.filtros.fechaHasta)

const opciones = computed(() => opcionesMunicipio(municipios.value, plaza.value))
const municipio = computed(() =>
  municipios.value.length ? municipioPorEtiqueta(opciones.value, municipioTexto.value) : props.filtros.municipio,
)
const municipioNoReconocido = computed(() => Boolean(municipioTexto.value.trim()) && !municipio.value)

function mostrarMunicipio(id) {
  municipioTexto.value = opciones.value.find((opcion) => opcion.id === id)?.etiqueta ?? ''
}

function filtrosActuales() {
  return {
    plaza: plaza.value,
    municipio: municipio.value ?? '',
    impulsador: impulsador.value.trim(),
    fechaDesde: fechaDesde.value,
    fechaHasta: fechaHasta.value,
  }
}

onMounted(async () => {
  try {
    const territorio = await fetchTerritorio()
    plazas.value = territorio.plazas
    municipios.value = territorio.municipios
    if (!municipioTexto.value) mostrarMunicipio(props.filtros.municipio)
  } catch (error) {
    logClientError('activaciones.territorio', error)
  }
})

watch(plaza, () => {
  if (municipioNoReconocido.value) municipioTexto.value = ''
})

watch(
  () => props.filtros,
  (filtros) => {
    if (mismosFiltros(filtros, filtrosActuales())) return
    plaza.value = filtros.plaza
    impulsador.value = filtros.impulsador
    fechaDesde.value = filtros.fechaDesde
    fechaHasta.value = filtros.fechaHasta
    mostrarMunicipio(filtros.municipio)
  },
)

watch([plaza, municipio, impulsador, fechaDesde, fechaHasta], () => emit('cambiar', filtrosActuales()))
</script>

<template>
  <div class="filtros filtros-grid filtros-activaciones">
    <label>
      <span class="field-label">Fecha desde</span>
      <input v-model="fechaDesde" type="date" class="input-texto" />
    </label>

    <label>
      <span class="field-label">Fecha hasta</span>
      <input v-model="fechaHasta" type="date" class="input-texto" />
    </label>

    <label>
      <span class="field-label">Impulsador</span>
      <input v-model="impulsador" type="text" placeholder="Buscar impulsador" class="input-texto" />
    </label>

    <label>
      <span class="field-label">Ciudad (plaza)</span>
      <select v-model="plaza" class="input-texto">
        <option value="">Todas</option>
        <option v-for="opcion in plazas" :key="opcion.id" :value="opcion.id">{{ opcion.nombre }}</option>
      </select>
    </label>

    <label>
      <span class="field-label">Municipio</span>
      <input
        v-model="municipioTexto"
        type="text"
        list="filtro-municipios"
        placeholder="Todos"
        class="input-texto"
        :aria-invalid="municipioNoReconocido"
        :title="municipioNoReconocido ? 'Elige un municipio de la lista' : ''"
      />
      <datalist id="filtro-municipios">
        <option v-for="opcion in opciones" :key="opcion.id" :value="opcion.etiqueta" />
      </datalist>
    </label>
  </div>
</template>
