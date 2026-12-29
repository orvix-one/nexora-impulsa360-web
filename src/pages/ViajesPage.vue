<script setup>
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { EmptyState } from '@/ui/empty-state'
import { FilterBar } from '@/ui/filter-bar'
import { Input } from '@/ui/input'
import { NativeSelect } from '@/ui/native-select'
import { PageHeader } from '@/ui/page-header'
import { RowActions } from '@/ui/row-actions'
import { Skeleton } from '@/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'
import { computed, onMounted, ref } from 'vue'
import { apiRequest } from '../lib/api'
import { formatearFechaHora } from '../lib/fechas'
import {
  getErrorMessage,
  notifyError,
  notifySuccess,
  notifyWarning,
  requestConfirmation,
} from '../lib/feedback'
import {
  activadoresElegibles,
  ESTADOS_VIAJE,
  etiquetaEstadoViaje,
  filtrarViajes,
  opcionesMunicipio,
} from '../lib/viajes'
import SelectorActivadores from '../components/SelectorActivadores.vue'
import SelectorBuscable from '../components/SelectorBuscable.vue'

const VARIANTE_ESTADO = {
  en_curso: 'success',
  programado: 'info',
  finalizado: 'neutral',
  cancelado: 'neutral',
}

const viajes = ref([])
const activadores = ref([])
const municipios = ref([])
const cargando = ref(false)
const guardando = ref(false)
const filtroEstado = ref('')
const filtroTexto = ref('')
const panelAbierto = ref(false)
const formulario = ref(formularioVacio())

const visibles = computed(() =>
  filtrarViajes(viajes.value, { estado: filtroEstado.value, texto: filtroTexto.value }),
)

function formularioVacio() {
  return { activador_ids: [], municipio_id: null, inicio: '', fin: '', nota: '' }
}

async function cargarViajes() {
  cargando.value = true
  try {
    viajes.value = (await apiRequest('/admin/viajes')).viajes ?? []
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    cargando.value = false
  }
}

async function abrirNuevo() {
  formulario.value = formularioVacio()
  panelAbierto.value = true
  if (activadores.value.length && municipios.value.length) return
  try {
    const [usuarios, catalogo] = await Promise.all([
      apiRequest('/admin/users'),
      apiRequest('/admin/municipios'),
    ])
    activadores.value = activadoresElegibles(usuarios.users ?? [])
    municipios.value = opcionesMunicipio(catalogo.municipios ?? [])
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

async function guardar() {
  const form = formulario.value
  if (!form.activador_ids.length || !form.municipio_id || !form.inicio || !form.fin) {
    notifyWarning('Elige activadores, destino, inicio y fin.')
    return
  }
  guardando.value = true
  try {
    await apiRequest('/admin/viajes', {
      method: 'POST',
      body: {
        ...form,
        inicio: new Date(form.inicio).toISOString(),
        fin: new Date(form.fin).toISOString(),
      },
    })
    panelAbierto.value = false
    notifySuccess(
      form.activador_ids.length === 1
        ? 'Viaje creado.'
        : `${form.activador_ids.length} viajes creados.`,
    )
    await cargarViajes()
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    guardando.value = false
  }
}

async function cancelar(viaje) {
  const ok = await requestConfirmation({
    title: 'Cancelar viaje',
    message: `${viaje.activador} deja de estar de viaje en ${viaje.destino}. Sus activaciones ya registradas no cambian.`,
    confirmLabel: 'Cancelar viaje',
    tone: 'danger',
  })
  if (!ok) return
  try {
    await apiRequest(`/admin/viajes/${viaje.id}/cancelar`, { method: 'POST' })
    notifySuccess('Viaje cancelado.')
    await cargarViajes()
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

onMounted(cargarViajes)
</script>

<template>
  <section class="grid gap-4">
    <PageHeader
      titulo="Viajes"
      descripcion="Activadores que trabajan unos días en otro municipio. Sus activaciones quedan vinculadas al viaje."
    >
      <Button @click="abrirNuevo">Nuevo viaje</Button>
    </PageHeader>

    <FilterBar :total="cargando ? null : visibles.length">
      <Input
        v-model="filtroTexto"
        class="sm:w-64"
        placeholder="Activador o destino"
        aria-label="Activador o destino"
      />
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroEstado" aria-label="Estado">
          <option value="">Todos los estados</option>
          <option v-for="estado in ESTADOS_VIAJE" :key="estado.value" :value="estado.value">
            {{ estado.label }}
          </option>
        </NativeSelect>
      </div>
    </FilterBar>
    <Skeleton v-if="cargando" class="h-48 w-full" />
    <EmptyState v-else-if="!visibles.length"
      >No hay viajes para los filtros seleccionados.</EmptyState
    >
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead>Activador</TableHead>
          <TableHead>Destino y fechas</TableHead>
          <TableHead class="hidden text-right sm:table-cell">Activaciones</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead><span class="sr-only">Acciones</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="viaje in visibles" :key="viaje.id">
          <TableCell>
            <span class="font-medium">{{ viaje.activador || 'Sin nombre' }}</span>
            <span v-if="viaje.nota" class="block text-xs text-muted-foreground">{{
              viaje.nota
            }}</span>
          </TableCell>
          <TableCell>
            {{ viaje.destino }}
            <span class="block text-xs text-muted-foreground"
              >{{ formatearFechaHora(viaje.inicio) }} – {{ formatearFechaHora(viaje.fin) }}</span
            >
          </TableCell>
          <TableCell class="hidden text-right tabular-nums sm:table-cell">{{
            viaje.activaciones
          }}</TableCell>
          <TableCell
            ><Badge :variant="VARIANTE_ESTADO[viaje.estado]">{{
              etiquetaEstadoViaje(viaje.estado)
            }}</Badge></TableCell
          >
          <TableCell class="text-right">
            <RowActions
              v-if="viaje.estado === 'en_curso' || viaje.estado === 'programado'"
              :nombre="`viaje de ${viaje.activador}`"
              :acciones="[
                { texto: 'Cancelar viaje', destructiva: true, ejecutar: () => cancelar(viaje) },
              ]"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <Teleport to="body">
      <div v-if="panelAbierto" class="detalle-overlay" @click.self="panelAbierto = false">
        <aside class="detalle-activacion" role="dialog" aria-modal="true" aria-label="Nuevo viaje">
          <header class="detalle-header">
            <div>
              <p class="view-kicker">Viajes</p>
              <h3 class="detalle-title">Nuevo viaje</h3>
            </div>
            <button
              type="button"
              class="detalle-close"
              aria-label="Cerrar"
              @click="panelAbierto = false"
            >
              ×
            </button>
          </header>
          <form class="detalle-body" @submit.prevent="guardar">
            <section class="detalle-section">
              <h4>Activadores</h4>
              <SelectorActivadores v-model="formulario.activador_ids" :opciones="activadores" />
            </section>
            <section class="detalle-section">
              <h4>Destino</h4>
              <SelectorBuscable
                v-model="formulario.municipio_id"
                :opciones="municipios"
                placeholder="Buscar municipio"
              />
            </section>
            <section class="detalle-section viaje-fechas">
              <label
                ><span class="field-label">Desde</span
                ><input v-model="formulario.inicio" type="datetime-local" class="input-texto"
              /></label>
              <label
                ><span class="field-label">Hasta</span
                ><input v-model="formulario.fin" type="datetime-local" class="input-texto"
              /></label>
              <label class="edicion-field-wide"
                ><span class="field-label">Nota (opcional)</span
                ><input
                  v-model="formulario.nota"
                  class="input-texto"
                  placeholder="Ej. apoyo feria regional"
              /></label>
            </section>
            <div class="confirm-actions">
              <button
                type="button"
                class="boton boton-cancelar"
                :disabled="guardando"
                @click="panelAbierto = false"
              >
                Cancelar
              </button>
              <button type="submit" class="boton boton-guardar" :disabled="guardando">
                {{ guardando ? 'Guardando...' : 'Crear viaje' }}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </Teleport>
  </section>
</template>
