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
import { EmptyState } from '@/ui/empty-state'
import { FilterBar } from '@/ui/filter-bar'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'
import { NativeSelect } from '@/ui/native-select'
import { PageHeader } from '@/ui/page-header'
import { RowActions } from '@/ui/row-actions'
import { Skeleton } from '@/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'
import { computed, onMounted, ref } from 'vue'
import { apiRequest } from '../lib/api'
import { useAuth } from '../lib/authStore'
import { formatearFechaHora } from '../lib/fechas'
import { getErrorMessage, notifyError, notifySuccess, notifyWarning } from '../lib/feedback'
import { containsNormalized } from '../../shared/text.js'

const { isAdmin } = useAuth()
const initializing = ref(true)
const accessError = ref(null)

const usuarios = ref([])
const notificaciones = ref([])
const cargandoNotificaciones = ref(false)
const errorNotificaciones = ref(null)
const enviando = ref(false)
const redactando = ref(false)
const detalle = ref(null)

const titulo = ref('')
const mensaje = ref('')
const alcance = ref('all')
const usuarioObjetivoIds = ref([])
const busquedaUsuario = ref('')

const filtroTexto = ref('')
const filtroAlcance = ref('')

const usuariosOrdenados = computed(() => {
  return [...usuarios.value].sort((a, b) => {
    const left = (a.nombre || a.email || '').toLowerCase()
    const right = (b.nombre || b.email || '').toLowerCase()
    return left.localeCompare(right, 'es', { sensitivity: 'base' })
  })
})
const usuariosSeleccionables = computed(() =>
  usuariosOrdenados.value.filter(
    (usuario) =>
      containsNormalized(usuario.nombre, busquedaUsuario.value) ||
      containsNormalized(usuario.email, busquedaUsuario.value),
  ),
)

const notificacionesFiltradas = computed(() => {
  return notificaciones.value.filter((item) => {
    const targetLabel = `${getTargetLabel(item)} ${item.usuarioObjetivo?.nombre || ''} ${item.usuarioObjetivo?.email || ''}`

    const coincideTexto =
      containsNormalized(item.titulo, filtroTexto.value) ||
      containsNormalized(item.mensaje, filtroTexto.value) ||
      containsNormalized(item.creado_por, filtroTexto.value) ||
      containsNormalized(targetLabel, filtroTexto.value)

    const coincideAlcance =
      !filtroAlcance.value || (item.tipo_audiencia ?? item.alcance) === filtroAlcance.value

    return coincideTexto && coincideAlcance
  })
})

function getTargetLabel(item) {
  const audience = item.tipo_audiencia ?? (item.alcance === 'user' ? 'users' : 'all')
  if (audience === 'all') return 'Todos los usuarios activos'
  if (audience === 'role') return `${etiquetaRol(item.rol_objetivo)} activos`
  if ((item.destinatarios_total ?? 0) > 1) return `${item.destinatarios_total} usuarios específicos`

  if (!item.usuarioObjetivo) {
    return 'Usuario especifico'
  }

  return (
    item.usuarioObjetivo.nombre || item.usuarioObjetivo.email || item.usuarioObjetivo.usuario_id
  )
}
function etiquetaRol(rol) {
  return { activador: 'Activadores', lider: 'Líderes', facturador: 'Facturadores' }[rol] ?? 'Rol'
}
function getAudienceLabel(item) {
  const audience = item.tipo_audiencia ?? (item.alcance === 'user' ? 'users' : 'all')
  if (audience === 'role') return etiquetaRol(item.rol_objetivo)
  return audience === 'users' ? 'Usuarios específicos' : 'Todos'
}

function resetForm() {
  titulo.value = ''
  mensaje.value = ''
  alcance.value = 'all'
  usuarioObjetivoIds.value = []
  busquedaUsuario.value = ''
}

async function cargarUsuarios() {
  const result = await apiRequest('/admin/users')
  usuarios.value = (result.users ?? []).filter(
    (usuario) => (usuario.estado ?? 'activo') === 'activo',
  )
}

async function cargarNotificaciones() {
  cargandoNotificaciones.value = true
  errorNotificaciones.value = null

  try {
    const result = await apiRequest('/admin/notifications?limit=120')
    notificaciones.value = result.notifications ?? []
  } catch (error) {
    errorNotificaciones.value = getErrorMessage(error)
    notifyError(errorNotificaciones.value)
  } finally {
    cargandoNotificaciones.value = false
  }
}

async function enviarNotificacion() {
  if (!isAdmin.value || enviando.value) {
    return
  }

  const tituloNormalizado = titulo.value.trim()
  const mensajeNormalizado = mensaje.value.trim()

  if (tituloNormalizado.length < 3) {
    notifyWarning('El titulo debe tener al menos 3 caracteres.')
    return
  }

  if (mensajeNormalizado.length < 3) {
    notifyWarning('El mensaje debe tener al menos 3 caracteres.')
    return
  }

  if (alcance.value === 'users' && !usuarioObjetivoIds.value.length) {
    notifyWarning('Selecciona al menos un usuario para el envio especifico.')
    return
  }

  enviando.value = true

  try {
    const payload = {
      titulo: tituloNormalizado,
      mensaje: mensajeNormalizado,
      tipoAudiencia: alcance.value === 'all' ? 'all' : alcance.value === 'users' ? 'users' : 'role',
      rolObjetivo: ['activador', 'lider', 'facturador'].includes(alcance.value)
        ? alcance.value
        : null,
      usuarioObjetivoIds: alcance.value === 'users' ? usuarioObjetivoIds.value : [],
    }

    const result = await apiRequest('/admin/notifications', {
      method: 'POST',
      body: payload,
    })

    const enviados = result?.notification?.destinatarios_total ?? 0
    resetForm()
    redactando.value = false
    await cargarNotificaciones()
    notifySuccess(`Notificacion enviada. Destinatarios: ${enviados}.`)
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  if (!isAdmin.value) {
    accessError.value = 'Este modulo esta disponible solo para administradores activos.'
    initializing.value = false
    return
  }

  try {
    await Promise.all([cargarUsuarios(), cargarNotificaciones()])
  } catch (error) {
    accessError.value = getErrorMessage(error)
    notifyError(accessError.value)
  } finally {
    initializing.value = false
  }
})
</script>

<template>
  <section class="grid gap-4">
    <PageHeader titulo="Notificaciones" descripcion="Comunicados internos y su estado de lectura.">
      <Button variant="outline" :disabled="cargandoNotificaciones" @click="cargarNotificaciones"
        >Recargar</Button
      >
      <Button :disabled="initializing || Boolean(accessError)" @click="redactando = true"
        >Nueva notificación</Button
      >
    </PageHeader>

    <Skeleton v-if="initializing" class="h-48 w-full" />
    <p v-else-if="accessError" class="mensaje-error">{{ accessError }}</p>
    <template v-else>
      <FilterBar :total="cargandoNotificaciones ? null : notificacionesFiltradas.length">
        <Input
          v-model="filtroTexto"
          class="sm:w-72"
          placeholder="Título, mensaje, usuario o creador"
          aria-label="Buscar"
        />
        <div class="w-full sm:w-48">
          <NativeSelect v-model="filtroAlcance" aria-label="Alcance">
            <option value="">Todos los alcances</option>
            <option value="all">Todos los usuarios</option>
            <option value="role">Por rol</option>
            <option value="users">Usuarios específicos</option>
          </NativeSelect>
        </div>
      </FilterBar>

      <Skeleton v-if="cargandoNotificaciones" class="h-48 w-full" />
      <p v-else-if="errorNotificaciones" class="mensaje-error">{{ errorNotificaciones }}</p>
      <EmptyState v-else-if="notificacionesFiltradas.length === 0">
        No hay notificaciones para los filtros seleccionados.
      </EmptyState>
      <Table v-else class="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead>Mensaje</TableHead>
            <TableHead class="hidden w-1/4 md:table-cell">Destino</TableHead>
            <TableHead class="w-28">Leídas</TableHead>
            <TableHead class="w-14 sm:w-36"><span class="sr-only">Acciones</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="item in notificacionesFiltradas" :key="item.id">
            <TableCell>
              <span class="block truncate font-medium">{{ item.titulo }}</span>
              <span class="block truncate text-xs text-muted-foreground">{{ item.mensaje }}</span>
              <span class="block text-xs text-muted-foreground"
                >{{ formatearFechaHora(item.created_at) }} · {{ item.creado_por }}</span
              >
            </TableCell>
            <TableCell class="hidden md:table-cell">
              {{ getTargetLabel(item) }}
              <span class="block text-xs text-muted-foreground">{{ getAudienceLabel(item) }}</span>
            </TableCell>
            <TableCell class="tabular-nums"
              >{{ item.destinatarios_leidos }} de {{ item.destinatarios_total }}</TableCell
            >
            <TableCell>
              <RowActions :nombre="item.titulo" :detalle="() => (detalle = item)" />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </template>

    <Dialog :open="Boolean(detalle)" @update:open="detalle = null">
      <DialogContent v-if="detalle" class="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{{ detalle.titulo }}</DialogTitle>
          <DialogDescription
            >{{ formatearFechaHora(detalle.created_at) }} ·
            {{ detalle.creado_por }}</DialogDescription
          >
        </DialogHeader>
        <p class="text-sm whitespace-pre-wrap">{{ detalle.mensaje }}</p>
        <dl class="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt class="text-muted-foreground">Destino</dt>
            <dd :title="detalle.usuarioObjetivo?.email">{{ getTargetLabel(detalle) }}</dd>
          </div>
          <div>
            <dt class="text-muted-foreground">Alcance</dt>
            <dd>
              <Badge variant="neutral">{{ getAudienceLabel(detalle) }}</Badge>
            </dd>
          </div>
          <div>
            <dt class="text-muted-foreground">Leídas</dt>
            <dd>{{ detalle.destinatarios_leidos }} de {{ detalle.destinatarios_total }}</dd>
          </div>
          <div>
            <dt class="text-muted-foreground">Pendientes</dt>
            <dd>{{ detalle.destinatarios_pendientes }}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="redactando">
      <DialogContent class="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nueva notificación</DialogTitle>
          <DialogDescription class="sr-only">Título, mensaje y audiencia</DialogDescription>
        </DialogHeader>
        <form class="grid gap-4" @submit.prevent="enviarNotificacion">
          <div class="grid gap-1.5">
            <Label for="aviso-titulo">Título</Label>
            <Input
              id="aviso-titulo"
              v-model="titulo"
              maxlength="120"
              placeholder="Ej: Recordatorio de corte diario"
            />
          </div>
          <div class="grid gap-1.5">
            <Label for="aviso-mensaje">Mensaje</Label>
            <textarea
              id="aviso-mensaje"
              v-model="mensaje"
              class="textarea-texto"
              rows="4"
              maxlength="2000"
            />
          </div>
          <div class="grid gap-1.5">
            <Label for="aviso-audiencia">Audiencia</Label>
            <NativeSelect id="aviso-audiencia" v-model="alcance">
              <option value="all">Todos</option>
              <option value="activador">Activadores</option>
              <option value="lider">Líderes</option>
              <option value="facturador">Facturadores</option>
              <option value="users">Usuarios específicos</option>
            </NativeSelect>
          </div>
          <div v-if="alcance === 'users'" class="grid gap-2">
            <Input
              v-model="busquedaUsuario"
              placeholder="Buscar usuarios activos"
              aria-label="Buscar usuarios activos"
            />
            <div class="notification-user-picker">
              <label
                v-for="usuario in usuariosSeleccionables"
                :key="usuario.usuario_id"
                class="scope-pill"
              >
                <input v-model="usuarioObjetivoIds" type="checkbox" :value="usuario.usuario_id" />
                {{ usuario.nombre || usuario.email }} · {{ etiquetaRol(usuario.rol) }}
              </label>
            </div>
            <span class="text-sm text-muted-foreground"
              >{{ usuarioObjetivoIds.length }} seleccionados</span
            >
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" @click="redactando = false">Cancelar</Button>
            <Button type="submit" :disabled="enviando">{{
              enviando ? 'Enviando...' : 'Enviar'
            }}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>
</template>
