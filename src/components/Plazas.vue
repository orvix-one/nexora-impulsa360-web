<script setup>
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/dialog'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'
import { PageHeader } from '@/ui/page-header'
import { RowActions } from '@/ui/row-actions'
import { Skeleton } from '@/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'
import { computed, onMounted, ref } from 'vue'
import { apiRequest } from '../lib/api'
import {
  getErrorMessage,
  notifyError,
  notifySuccess,
  notifyWarning,
  requestPasswordConfirmation,
} from '../lib/feedback'
import { filasPlazas, municipiosConvertibles } from '../lib/plazasYolopago'
import SelectorBuscable from './SelectorBuscable.vue'

const plazas = ref([])
const municipios = ref([])
const vinculos = ref([])
const cargando = ref(false)
const procesando = ref(false)
const editandoId = ref(null)
const nombreEdicion = ref('')
const conversion = ref(null)

const filas = computed(() => filasPlazas(plazas.value, vinculos.value, municipios.value))
const convertibles = computed(() =>
  municipiosConvertibles(filas.value, vinculos.value, municipios.value),
)
const elegido = computed(
  () => convertibles.value.find((m) => m.id === conversion.value?.municipio_id) ?? null,
)

async function cargar() {
  cargando.value = true
  try {
    const [p, m, v] = await Promise.all([
      apiRequest('/admin/plazas'),
      apiRequest('/admin/municipios'),
      apiRequest('/admin/plaza-municipios'),
    ])
    plazas.value = p.plazas ?? []
    municipios.value = m.municipios ?? []
    vinculos.value = v.vinculos ?? []
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    cargando.value = false
  }
}

function editar(fila) {
  editandoId.value = fila.id
  nombreEdicion.value = fila.nombre
}

async function guardarNombre(fila) {
  if (!nombreEdicion.value.trim()) {
    notifyWarning('El nombre es obligatorio.')
    return
  }
  procesando.value = true
  try {
    await apiRequest(`/admin/plazas/${fila.id}`, {
      method: 'PATCH',
      body: { nombre: nombreEdicion.value.trim() },
    })
    editandoId.value = null
    await cargar()
    notifySuccess('Plaza renombrada.')
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}

async function cambiarEstado(fila) {
  procesando.value = true
  try {
    await apiRequest(`/admin/plazas/${fila.id}`, {
      method: 'PATCH',
      body: { activa: !fila.activa },
    })
    await cargar()
    notifySuccess(fila.activa ? 'Plaza desactivada.' : 'Plaza activada.')
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}

function accionesDe(fila) {
  return [
    { texto: 'Renombrar', ejecutar: () => editar(fila) },
    {
      texto: fila.activa ? 'Desactivar' : 'Activar',
      deshabilitada: procesando.value,
      ejecutar: () => cambiarEstado(fila),
    },
  ]
}

function abrirConversion() {
  conversion.value = { municipio_id: null, activaciones: null }
}

async function elegirMunicipio(id) {
  conversion.value = { municipio_id: id, activaciones: null }
  if (!id) return
  try {
    const { activaciones } = await apiRequest(`/admin/municipios/${id}/conversion`)
    if (conversion.value?.municipio_id === id) conversion.value.activaciones = activaciones
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

async function convertir() {
  const municipio = elegido.value
  if (!municipio) {
    notifyWarning('Elige el municipio que se convierte en plaza.')
    return
  }
  const password = await requestPasswordConfirmation({
    title: `Extraer la plaza ${municipio.nombre}`,
    message: `Todas las activaciones hechas en ${municipio.nombre} pasan de ${municipio.plaza} a la nueva plaza, incluido el historial. Ingresa tu contraseña para confirmar.`,
    confirmLabel: 'Extraer plaza',
  })
  if (!password) return
  procesando.value = true
  try {
    const resultado = await apiRequest(`/admin/municipios/${municipio.id}/convertir-en-plaza`, {
      method: 'POST',
      body: { password },
    })
    conversion.value = null
    await cargar()
    notifySuccess(
      `${resultado.plaza} ya es una plaza: ${resultado.activaciones} activaciones movidas.`,
    )
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}

onMounted(cargar)
</script>

<template>
  <section class="grid gap-4">
    <PageHeader
      titulo="Yolopago"
      descripcion="Plazas del banco. Cada departamento agrupa sus municipios hasta que uno se convierte en plaza propia (como Riberalta)."
    >
      <Button @click="abrirConversion">Extraer plaza</Button>
    </PageHeader>

    <Skeleton v-if="cargando" class="h-48 w-full" />
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead>Plaza</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead><span class="sr-only">Acciones</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow
          v-for="fila in filas"
          :key="fila.id"
          :class="{ 'text-muted-foreground': !fila.activa }"
        >
          <TableCell>
            <span class="font-medium">{{ fila.nombre }}</span>
            <span class="block text-xs text-muted-foreground">{{
              [fila.tipo, fila.departamento].filter(Boolean).join(' · ')
            }}</span>
          </TableCell>
          <TableCell
            ><Badge :variant="fila.activa ? 'success' : 'neutral'">{{
              fila.activa ? 'Activa' : 'Inactiva'
            }}</Badge></TableCell
          >
          <TableCell class="text-right">
            <RowActions :nombre="`plaza ${fila.nombre}`" :acciones="accionesDe(fila)" />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <Dialog :open="editandoId !== null" @update:open="editandoId = null">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Renombrar plaza</DialogTitle>
          <DialogDescription class="sr-only">Nuevo nombre de la plaza</DialogDescription>
        </DialogHeader>
        <form class="grid gap-4" @submit.prevent="guardarNombre({ id: editandoId })">
          <div class="grid gap-1.5">
            <Label for="plaza-nombre">Nombre</Label>
            <Input id="plaza-nombre" v-model="nombreEdicion" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" @click="editandoId = null">Cancelar</Button>
            <Button type="submit" :disabled="procesando">Guardar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Teleport to="body">
      <div v-if="conversion" class="detalle-overlay" @click.self="conversion = null">
        <aside
          class="detalle-activacion"
          role="dialog"
          aria-modal="true"
          aria-label="Extraer plaza"
        >
          <header class="detalle-header">
            <div>
              <p class="view-kicker">Yolopago</p>
              <h3 class="detalle-title">Extraer plaza de un municipio</h3>
            </div>
            <button
              type="button"
              class="detalle-close"
              aria-label="Cerrar"
              @click="conversion = null"
            >
              ×
            </button>
          </header>
          <form class="detalle-body" @submit.prevent="convertir">
            <section class="detalle-section">
              <h4>Municipio</h4>
              <SelectorBuscable
                :model-value="conversion.municipio_id"
                :opciones="convertibles"
                placeholder="Buscar municipio (ej. Montero, Yacuiba)"
                @update:model-value="elegirMunicipio"
              />
            </section>
            <section v-if="elegido" class="detalle-section">
              <h4>Qué va a pasar</h4>
              <ul class="conversion-resumen">
                <li>
                  Se crea la plaza <strong>{{ elegido.nombre }}</strong
                  >.
                </li>
                <li>
                  {{ elegido.nombre }} deja de agruparse en <strong>{{ elegido.plaza }}</strong
                  >.
                </li>
                <li v-if="conversion.activaciones === null">Contando activaciones...</li>
                <li v-else>
                  <strong>{{ conversion.activaciones }}</strong> activaciones hechas en
                  {{ elegido.nombre }} pasan a la nueva plaza, incluido el historial.
                </li>
                <li>
                  Las activaciones futuras en {{ elegido.nombre }} salen con la nueva plaza, sea
                  cual sea el equipo.
                </li>
                <li>Equipos y activadores no cambian de plaza base.</li>
              </ul>
            </section>
            <div class="confirm-actions">
              <button
                type="button"
                class="boton boton-cancelar"
                :disabled="procesando"
                @click="conversion = null"
              >
                Cancelar
              </button>
              <button type="submit" class="boton boton-guardar" :disabled="procesando || !elegido">
                Extraer plaza
              </button>
            </div>
          </form>
        </aside>
      </div>
    </Teleport>
  </section>
</template>
