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
import { useAuth } from '../lib/authStore'
import { formatearDiaMes } from '../lib/fechas'
import {
  getErrorMessage,
  notifyError,
  notifySuccess,
  notifyWarning,
  requestConfirmation,
  requestPasswordConfirmation,
} from '../lib/feedback'
import { containsNormalized } from '../../shared/text.js'
import { deduplicarPlazasCatalogo, mismaPlaza } from '../lib/plazas'
import {
  esRol,
  estaActivo,
  ESTADOS,
  etiqueta,
  participaEnEquipo,
  rolesConEquipos,
  ROLES,
} from '../lib/usuarios'
import FormularioUsuario from '../components/FormularioUsuario.vue'

const { isAdmin } = useAuth()
const usuarios = ref([])
const loading = ref(false)
const procesando = ref(false)
const errorMsg = ref(null)
const busqueda = ref('')
const filtroRol = ref('')
const filtroEstado = ref('')
const filtroPlaza = ref('')
const filtroEquipoId = ref('')
const organizacion = ref({
  plazas: [],
  equipos: [],
  facturadores: [],
})

const formulario = ref(null)
const modalInhabilitar = ref(false)
const usuarioAInhabilitar = ref(null)
const motivoInhabilitar = ref('')

const plazasCatalogo = computed(() => deduplicarPlazasCatalogo(organizacion.value.plazas))
const plazas = computed(() =>
  plazasCatalogo.value.map((p) => ({ value: p.nombre, nombre: p.nombre })),
)
const equiposFiltro = computed(() =>
  organizacion.value.equipos
    .filter((equipo) => equipo.activo)
    .map((equipo) => ({
      id: equipo.id,
      etiqueta: `#${equipo.numero} · ${plazasCatalogo.value.find((p) => p.id === equipo.plaza_id)?.nombre ?? 'Sin plaza'}`,
    })),
)
const usuariosPorId = computed(() =>
  Object.fromEntries(usuarios.value.map((u) => [u.usuario_id, u])),
)
const usuariosFiltrados = computed(() =>
  usuarios.value.filter((u) => {
    const coincideBusqueda =
      containsNormalized(u.nombre, busqueda.value) || containsNormalized(u.email, busqueda.value)
    const coincideEquipo = !filtroEquipoId.value || participaEnEquipo(u, filtroEquipoId.value)
    const coincidePlaza =
      !filtroPlaza.value ||
      mismaPlaza(plazaDe(u), filtroPlaza.value) ||
      (u.equipos ?? []).some((equipo) => mismaPlaza(equipo.plaza, filtroPlaza.value))
    return (
      coincideBusqueda &&
      (!filtroRol.value || esRol(u, filtroRol.value)) &&
      (!filtroEstado.value || (u.estado ?? 'activo') === filtroEstado.value) &&
      coincidePlaza &&
      coincideEquipo
    )
  }),
)

function plazaDe(usuario) {
  return usuario.plaza_nombre || usuario.plaza_base || usuario.plaza
}
function detalleEquipo(equipo) {
  return [equipo.plaza, equipo.lider_nombre ? `Líder: ${equipo.lider_nombre}` : 'Sin líder']
    .filter(Boolean)
    .join(' · ')
}
function liderPorEquipo(equipoId) {
  const equipo = organizacion.value.equipos.find((item) => item.id === equipoId)
  return equipo?.lider_actual_id
    ? (usuariosPorId.value[equipo.lider_actual_id]?.nombre ?? 'Líder asignado')
    : 'Sin líder vigente'
}

async function cargarUsuarios() {
  if (!isAdmin.value) {
    errorMsg.value = 'Esta seccion requiere una sesion de administrador activo.'
    return
  }
  loading.value = true
  errorMsg.value = null
  try {
    const [result, org] = await Promise.all([
      apiRequest('/admin/users'),
      apiRequest('/admin/organization-options'),
    ])
    usuarios.value = result.users ?? []
    organizacion.value = org
  } catch (error) {
    errorMsg.value = getErrorMessage(error)
    notifyError(errorMsg.value)
  } finally {
    loading.value = false
  }
}

function abrirFormulario(usuario = null) {
  formulario.value = { usuario }
}
async function trasGuardar() {
  formulario.value = null
  await cargarUsuarios()
}

function abrirInhabilitacion(usuario) {
  usuarioAInhabilitar.value = usuario
  motivoInhabilitar.value = ''
  modalInhabilitar.value = true
}
function cerrarInhabilitacion() {
  if (!procesando.value) {
    modalInhabilitar.value = false
    usuarioAInhabilitar.value = null
    motivoInhabilitar.value = ''
  }
}
async function confirmarInhabilitacion() {
  const motivo = motivoInhabilitar.value.trim()
  if (!motivo) {
    notifyWarning('El motivo de inhabilitacion es obligatorio.')
    return
  }
  procesando.value = true
  try {
    await apiRequest(`/admin/users/${usuarioAInhabilitar.value.usuario_id}/status`, {
      method: 'PATCH',
      body: { estado: 'inhabilitado', motivo_inhabilitacion: motivo },
    })
    modalInhabilitar.value = false
    usuarioAInhabilitar.value = null
    motivoInhabilitar.value = ''
    formulario.value = null
    await cargarUsuarios()
    notifySuccess('Usuario inhabilitado correctamente.')
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}
async function activarUsuario(usuario) {
  const aceptado = await requestConfirmation({
    title: 'Activar usuario',
    message: `Se activara a ${usuario.nombre ?? 'este usuario'}.`,
    confirmLabel: 'Activar',
  })
  if (!aceptado) return
  procesando.value = true
  try {
    await apiRequest(`/admin/users/${usuario.usuario_id}/status`, {
      method: 'PATCH',
      body: { estado: 'activo' },
    })
    formulario.value = null
    await cargarUsuarios()
    notifySuccess('Usuario activado correctamente.')
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    procesando.value = false
  }
}
async function eliminarUsuario(usuario) {
  const password = await requestPasswordConfirmation({
    title: 'Eliminar usuario',
    message:
      'Se eliminara permanentemente este usuario y su cuenta de acceso. Solo es posible porque no tiene historial. Ingresa tu contrasena actual para confirmar.',
    confirmLabel: 'Eliminar usuario',
  })
  if (!password) return
  procesando.value = true
  try {
    const result = await apiRequest(`/admin/users/${usuario.usuario_id}`, {
      method: 'DELETE',
      body: { password },
    })
    formulario.value = null
    await cargarUsuarios()
    notifySuccess(result.message ?? 'Usuario eliminado.')
  } catch (error) {
    notifyError(
      error?.status === 409 && error.message && !error.message.startsWith('Error HTTP')
        ? error.message
        : getErrorMessage(error),
    )
  } finally {
    procesando.value = false
  }
}

onMounted(cargarUsuarios)
</script>

<template>
  <section class="grid gap-4">
    <PageHeader
      titulo="Usuarios"
      descripcion="Cuentas, roles y equipos de las personas que usan el portal y la app."
    >
      <Button :disabled="loading" @click="abrirFormulario()">Nuevo usuario</Button>
    </PageHeader>

    <FilterBar :total="loading ? null : usuariosFiltrados.length">
      <Input
        v-model="busqueda"
        class="sm:w-64"
        placeholder="Buscar por nombre o correo"
        aria-label="Buscar por nombre o correo"
      />
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroRol" aria-label="Rol">
          <option value="">Todos los roles</option>
          <option v-for="rol in ROLES" :key="rol" :value="rol">{{ etiqueta(rol) }}</option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroEstado" aria-label="Estado">
          <option value="">Todos los estados</option>
          <option v-for="estado in ESTADOS" :key="estado" :value="estado">
            {{ etiqueta(estado) }}
          </option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroPlaza" aria-label="Plaza">
          <option value="">Todas las plazas</option>
          <option v-for="item in plazas" :key="item.value" :value="item.value">
            {{ item.nombre }}
          </option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroEquipoId" aria-label="Equipo">
          <option value="">Todos los equipos</option>
          <option v-for="equipo in equiposFiltro" :key="equipo.id" :value="equipo.id">
            {{ equipo.etiqueta }}
          </option>
        </NativeSelect>
      </div>
    </FilterBar>

    <Skeleton v-if="loading" class="h-48 w-full" />
    <p v-else-if="errorMsg" class="mensaje-error">{{ errorMsg }}</p>
    <EmptyState v-else-if="!usuariosFiltrados.length">
      No hay usuarios para los filtros seleccionados.
    </EmptyState>
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead>Usuario</TableHead>
          <TableHead>Roles y equipos</TableHead>
          <TableHead class="hidden sm:table-cell">Estado</TableHead>
          <TableHead class="w-px"><span class="sr-only">Acciones</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="usuario in usuariosFiltrados" :key="usuario.usuario_id">
          <TableCell>
            <span class="font-medium">{{ usuario.nombre || 'Sin nombre' }}</span>
            <span class="block text-xs break-all text-muted-foreground">
              {{ usuario.email || 'Sin correo' }}
            </span>
            <Badge v-if="!estaActivo(usuario)" variant="neutral" class="mt-1 sm:hidden">
              Inhabilitado
            </Badge>
            <Badge v-if="usuario.organizacion_pendiente" variant="warning" class="mt-1">
              Organización pendiente
            </Badge>
            <router-link
              v-if="usuario.viaje_vigente"
              to="/viajes"
              class="block text-xs text-primary underline"
            >
              De viaje · {{ usuario.viaje_vigente.destino }} hasta
              {{ formatearDiaMes(usuario.viaje_vigente.fin) }}
            </router-link>
          </TableCell>
          <TableCell>
            <ul class="roles-equipos">
              <li v-for="grupo in rolesConEquipos(usuario)" :key="grupo.rol">
                <span class="roles-equipos-rol">{{ etiqueta(grupo.rol) }}</span>
                <template v-if="grupo.equipos">
                  <span
                    v-for="equipo in grupo.equipos"
                    :key="equipo.id"
                    class="chip-equipo"
                    :class="{
                      'chip-equipo-principal': grupo.rol === 'activador' && equipo.principal,
                    }"
                    :title="detalleEquipo(equipo)"
                    >#{{ equipo.numero }}</span
                  >
                  <span v-if="!grupo.equipos.length" class="text-xs text-muted-foreground"
                    >Sin equipo</span
                  >
                </template>
              </li>
            </ul>
          </TableCell>
          <TableCell class="hidden sm:table-cell">
            <Badge
              :variant="estaActivo(usuario) ? 'success' : 'neutral'"
              :title="usuario.motivo_inhabilitacion || undefined"
            >
              {{ estaActivo(usuario) ? 'Activo' : 'Inhabilitado' }}
            </Badge>
          </TableCell>
          <TableCell>
            <RowActions
              :nombre="usuario.nombre || 'usuario'"
              :detalle="() => abrirFormulario(usuario)"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <FormularioUsuario
      v-if="formulario"
      :key="formulario.usuario?.usuario_id ?? 'nuevo'"
      :usuario="formulario.usuario"
      :organizacion="organizacion"
      :plazas="plazasCatalogo"
      :lider-por-equipo="liderPorEquipo"
      :ocupado="procesando"
      @cerrar="formulario = null"
      @guardado="trasGuardar"
      @inhabilitar="abrirInhabilitacion"
      @activar="activarUsuario"
      @eliminar="eliminarUsuario"
    />

    <teleport to="body">
      <div v-if="modalInhabilitar" class="confirm-overlay" @click.self="cerrarInhabilitacion">
        <section
          class="confirm-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Inhabilitar usuario"
        >
          <h3 class="confirm-title">Inhabilitar usuario</h3>
          <p class="confirm-message">
            Indica por que se inhabilitara a {{ usuarioAInhabilitar?.nombre ?? 'este usuario' }}.
          </p>
          <textarea
            v-model="motivoInhabilitar"
            class="input-texto"
            placeholder="Motivo obligatorio"
            rows="4"
          />
          <div class="confirm-actions">
            <button
              class="boton boton-cancelar"
              :disabled="procesando"
              @click="cerrarInhabilitacion"
            >
              Cancelar
            </button>
            <button
              class="boton boton-eliminar"
              :disabled="procesando || !motivoInhabilitar.trim()"
              @click="confirmarInhabilitacion"
            >
              {{ procesando ? 'Guardando...' : 'Inhabilitar' }}
            </button>
          </div>
        </section>
      </div>
    </teleport>
  </section>
</template>
