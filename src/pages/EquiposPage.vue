<script setup>
import { computed, onMounted, ref } from 'vue'
import { apiRequest } from '../lib/api'
import {
  getErrorMessage,
  notifyError,
  notifySuccess,
  requestPasswordConfirmation,
} from '../lib/feedback'
import { deduplicarPlazasCatalogo } from '../lib/plazas'
import { esRol } from '../lib/usuarios'
import { filtrarEquipos } from '../lib/equipos'
import DetalleEquipo from '../components/equipos/DetalleEquipo.vue'
import FormularioEquipo from '../components/equipos/FormularioEquipo.vue'
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/ui/dialog'
import { FilterBar } from '@/ui/filter-bar'
import { EmptyState } from '@/ui/empty-state'
import { Input } from '@/ui/input'
import { NativeSelect } from '@/ui/native-select'
import { PageHeader } from '@/ui/page-header'
import { RowActions } from '@/ui/row-actions'
import { Skeleton } from '@/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'

const catalogo = ref({ equipos: [], plazas: [], facturadores: [] })
const usuarios = ref([])
const loading = ref(false)
const procesando = ref(false)
const formulario = ref(null)
const detalle = ref(null)
const filtros = ref({ texto: '', plazaId: '' })

const lideres = computed(() =>
  usuarios.value.filter((u) => esRol(u, 'lider') && u.estado === 'activo'),
)
const plazasCatalogo = computed(() => deduplicarPlazasCatalogo(catalogo.value.plazas))
const usuariosPorId = computed(() =>
  Object.fromEntries(usuarios.value.map((u) => [u.usuario_id, u])),
)
const plazasPorId = computed(() => Object.fromEntries(plazasCatalogo.value.map((p) => [p.id, p])))
const facturadoresPorId = computed(() =>
  Object.fromEntries((catalogo.value.facturadores ?? []).map((f) => [f.id, f])),
)

function liderNombre(id) {
  return id ? (usuariosPorId.value[id]?.nombre ?? 'Lider no disponible') : 'Sin lider'
}
function facturadorNombre(id) {
  return id ? (facturadoresPorId.value[id]?.nombre ?? 'Facturador no disponible') : 'Sin facturador'
}
async function cargar() {
  loading.value = true
  try {
    const [teams, users] = await Promise.all([
      apiRequest('/admin/teams'),
      apiRequest('/admin/users'),
    ])
    catalogo.value = teams
    usuarios.value = users.users ?? []
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    loading.value = false
  }
}

const visibles = computed(() => filtrarEquipos(catalogo.value.equipos, filtros.value, liderNombre))

async function guardar(datos) {
  const equipo = formulario.value.equipo
  procesando.value = true
  try {
    await apiRequest(equipo ? `/admin/teams/${equipo.id}` : '/admin/teams', {
      method: equipo ? 'PATCH' : 'POST',
      body: datos,
    })
    formulario.value = null
    await cargar()
    notifySuccess(equipo ? 'Equipo actualizado correctamente.' : 'Equipo creado correctamente.')
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}
async function cambiarEstado(team) {
  procesando.value = true
  try {
    await apiRequest(`/admin/teams/${team.id}`, {
      method: 'PATCH',
      body: {
        numero: team.numero,
        nombre: team.nombre,
        plaza_id: team.plaza_id,
        facturador_id: team.facturador_id ?? null,
        lider_id: team.lider_actual_id,
        activo: !team.activo,
      },
    })
    await cargar()
    notifySuccess(team.activo ? 'Equipo desactivado.' : 'Equipo activado.')
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}
async function verDetalle(team) {
  try {
    const result = await apiRequest(`/admin/teams/${team.id}`)
    detalle.value = { team, ...result }
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

function accionesDe(team) {
  return [
    { texto: 'Editar', ejecutar: () => (formulario.value = { equipo: team }) },
    {
      texto: team.activo ? 'Desactivar' : 'Activar',
      deshabilitada: procesando.value,
      ejecutar: () => cambiarEstado(team),
    },
    {
      texto: 'Eliminar',
      destructiva: true,
      deshabilitada: procesando.value,
      ejecutar: () => eliminarEquipo(team),
    },
  ]
}

async function eliminarEquipo(team) {
  const password = await requestPasswordConfirmation({
    title: `Eliminar equipo #${team.numero}`,
    message: 'Ingresa tu contraseña actual para eliminar definitivamente este registro.',
    confirmLabel: 'Eliminar definitivamente',
  })
  if (!password) return
  procesando.value = true
  try {
    const result = await apiRequest(`/admin/teams/${team.id}`, {
      method: 'DELETE',
      body: { password },
    })
    await cargar()
    notifySuccess(result.message ?? (result.deleted ? 'Equipo eliminado.' : 'Equipo inactivado.'))
  } catch (error) {
    notifyError(
      error?.status === 409
        ? error.message && !error.message.startsWith('Error HTTP')
          ? error.message
          : 'No se puede eliminar este registro porque tiene información relacionada. Puede deshabilitarlo para conservar el historial.'
        : getErrorMessage(error),
    )
  } finally {
    procesando.value = false
  }
}

onMounted(cargar)
</script>

<template>
  <section class="grid gap-4">
    <PageHeader
      titulo="Equipos"
      descripcion="Gestiona equipos estables, responsables e historial de liderazgo."
    >
      <Button @click="formulario = { equipo: null }">Nuevo equipo</Button>
    </PageHeader>
    <FilterBar :total="loading ? null : visibles.length">
      <Input
        v-model="filtros.texto"
        class="sm:w-64"
        placeholder="Buscar por número o líder"
        aria-label="Buscar por número o líder"
      />
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtros.plazaId" aria-label="Plaza">
          <option value="">Todas las plazas</option>
          <option v-for="item in plazasCatalogo" :key="item.id" :value="item.id">
            {{ item.nombre }}
          </option>
        </NativeSelect>
      </div>
    </FilterBar>
    <Skeleton v-if="loading" class="h-48 w-full" />
    <EmptyState v-else-if="!visibles.length">No hay equipos que coincidan.</EmptyState>
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead>Equipo</TableHead>
          <TableHead>Líder y facturador</TableHead>
          <TableHead class="hidden text-right sm:table-cell">Integrantes</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead><span class="sr-only">Acciones</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="team in visibles" :key="team.id">
          <TableCell>
            <span class="font-medium">#{{ team.numero }}</span>
            <span class="block text-xs text-muted-foreground">
              {{ plazasPorId[team.plaza_id]?.nombre ?? 'Sin plaza' }}
            </span>
          </TableCell>
          <TableCell>
            {{ liderNombre(team.lider_actual_id) }}
            <span class="block text-xs text-muted-foreground">
              {{ facturadorNombre(team.facturador_id) }}
            </span>
          </TableCell>
          <TableCell class="hidden text-right tabular-nums sm:table-cell">
            {{ team.integrantes }}
          </TableCell>
          <TableCell>
            <Badge :variant="team.activo ? 'success' : 'neutral'">
              {{ team.activo ? 'Activo' : 'Inactivo' }}
            </Badge>
          </TableCell>
          <TableCell class="text-right">
            <RowActions
              :nombre="`equipo ${team.numero}`"
              :detalle="() => verDetalle(team)"
              :acciones="accionesDe(team)"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <Dialog :open="Boolean(formulario)" @update:open="formulario = null">
      <DialogContent v-if="formulario">
        <DialogHeader>
          <DialogTitle>
            {{ formulario.equipo ? `Editar equipo #${formulario.equipo.numero}` : 'Nuevo equipo' }}
          </DialogTitle>
          <DialogDescription class="sr-only">Datos del equipo</DialogDescription>
        </DialogHeader>
        <FormularioEquipo
          :equipo="formulario.equipo"
          :equipos="catalogo.equipos"
          :plazas="plazasCatalogo"
          :lideres="lideres"
          :facturadores="catalogo.facturadores"
          :ocupado="procesando"
          @cancelar="formulario = null"
          @guardar="guardar"
        />
      </DialogContent>
    </Dialog>
    <Dialog :open="Boolean(detalle)" @update:open="detalle = null">
      <DialogContent v-if="detalle" class="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Equipo #{{ detalle.team.numero }}</DialogTitle>
          <DialogDescription class="sr-only">Integrantes e historial</DialogDescription>
        </DialogHeader>
        <DetalleEquipo :detalle="detalle" :lider-nombre="liderNombre" />
      </DialogContent>
    </Dialog>
  </section>
</template>
