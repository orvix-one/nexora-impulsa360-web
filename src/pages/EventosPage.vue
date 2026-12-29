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
import { Tabs, TabsList, TabsTrigger } from '@/ui/tabs'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiRequest } from '../lib/api'
import {
  getErrorMessage,
  notifyError,
  notifySuccess,
  notifyWarning,
  requestConfirmation,
} from '../lib/feedback'
import {
  cuandoEvento,
  ESTADOS_EVENTO,
  etiquetaEstadoEvento,
  filtrarEventos,
  opcionesLugar,
  RADIO_INICIAL,
  rangoEvento,
  SIN_LUGAR,
} from '../../shared/eventos.js'
import { activadoresElegibles } from '../lib/viajes'
import { containsNormalized } from '../../shared/text.js'
import EditorLugar from '../components/EditorLugar.vue'
import MapaLugar from '../components/MapaLugar.vue'
import SelectorActivadores from '../components/SelectorActivadores.vue'
import SelectorBuscable from '../components/SelectorBuscable.vue'
import SelectorRadio from '../components/SelectorRadio.vue'

const VARIANTE_ESTADO = {
  en_curso: 'success',
  programado: 'info',
  finalizado: 'neutral',
  cancelado: 'neutral',
}

const route = useRoute()
const router = useRouter()
const pestana = computed({
  get: () => (route.query.pestana === 'lugares' ? 'lugares' : 'eventos'),
  set: (valor) => router.replace({ query: valor === 'lugares' ? { pestana: valor } : {} }),
})
const eventos = ref([])
const lugares = ref([])
const activadores = ref([])
const cargando = ref(false)
const guardando = ref(false)
const filtroEstado = ref('')
const filtroTexto = ref('')
const filtroLugar = ref('')
const filtroDepartamento = ref('')

const nuevo = ref(null)
const edicionLugar = ref(null)

const eventosVisibles = computed(() =>
  filtrarEventos(eventos.value, {
    estado: filtroEstado.value,
    texto: filtroTexto.value,
    departamento: filtroDepartamento.value,
  }),
)
const departamentos = computed(() =>
  [...new Set(eventos.value.map((e) => e.departamento).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  ),
)
const lugaresVisibles = computed(() =>
  lugares.value.filter((l) => containsNormalized(l.nombre, filtroLugar.value)),
)
const lugarElegido = computed(
  () => lugares.value.find((l) => l.id === nuevo.value?.lugar_id) ?? null,
)

async function cargar() {
  cargando.value = true
  try {
    const [e, l] = await Promise.all([apiRequest('/admin/eventos'), apiRequest('/admin/lugares')])
    eventos.value = e.eventos ?? []
    lugares.value = l.lugares ?? []
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    cargando.value = false
  }
}

async function cargarActivadores() {
  if (activadores.value.length) return
  try {
    activadores.value = activadoresElegibles((await apiRequest('/admin/users')).users ?? [])
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

function abrirNuevo() {
  nuevo.value = {
    nombre: '',
    desde: '',
    horaDesde: '',
    hasta: '',
    horaHasta: '',
    sinLugar: true,
    creandoLugar: false,
    lugar_id: null,
    radio_m: RADIO_INICIAL,
    lugarNuevo: { nombre: '', punto: null },
    activador_ids: [],
  }
  cargarActivadores()
}

function elegirLugar(id) {
  nuevo.value.lugar_id = id
  nuevo.value.radio_m = lugares.value.find((l) => l.id === id)?.radio_m ?? RADIO_INICIAL
}

function crearLugarNuevo() {
  nuevo.value.creandoLugar = true
  nuevo.value.lugar_id = null
}

async function lugarDelEvento(form) {
  if (form.sinLugar) return null
  if (!form.creandoLugar) return form.lugar_id
  const { lugar } = await apiRequest('/admin/lugares', {
    method: 'POST',
    body: {
      nombre: form.lugarNuevo.nombre,
      latitud: form.lugarNuevo.punto.latitud,
      longitud: form.lugarNuevo.punto.longitud,
      radio_m: Number(form.radio_m),
    },
  })
  return lugar.id
}

async function crearEvento() {
  const form = nuevo.value
  const rango = rangoEvento(form)
  if (!form.nombre.trim()) {
    notifyWarning('Ponle nombre al evento.')
    return
  }
  if ('error' in rango) {
    notifyWarning(rango.error)
    return
  }
  if (!form.sinLugar && !form.creandoLugar && !form.lugar_id) {
    notifyWarning('Elige un lugar o crea uno nuevo.')
    return
  }
  if (
    !form.sinLugar &&
    form.creandoLugar &&
    (!form.lugarNuevo.nombre.trim() || !form.lugarNuevo.punto)
  ) {
    notifyWarning('El lugar nuevo necesita nombre y punto en el mapa.')
    return
  }
  if (!form.activador_ids.length) {
    notifyWarning('Elige al menos un activador.')
    return
  }
  guardando.value = true
  try {
    const lugarId = await lugarDelEvento(form)
    const { evento } = await apiRequest('/admin/eventos', {
      method: 'POST',
      body: {
        nombre: form.nombre,
        ...rango,
        lugar_id: lugarId,
        radio_m: lugarId ? Number(form.radio_m) : null,
        activador_ids: form.activador_ids,
      },
    })
    nuevo.value = null
    notifySuccess('Evento creado.')
    await router.push(`/eventos/${evento.id}`)
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    guardando.value = false
  }
}

function abrirNuevoLugar() {
  edicionLugar.value = {
    id: null,
    nombre: '',
    punto: null,
    radio_m: RADIO_INICIAL,
    puntoFijo: false,
    eliminable: false,
  }
}

function editarLugar(lugar) {
  edicionLugar.value = {
    id: lugar.id,
    nombre: lugar.nombre,
    punto: { latitud: lugar.latitud, longitud: lugar.longitud },
    radio_m: lugar.radio_m,
    puntoFijo: !lugar.acciones.moverPunto,
    eliminable: lugar.acciones.eliminar,
  }
}

async function guardarLugar() {
  const form = edicionLugar.value
  if (!form.nombre.trim() || !form.punto) {
    notifyWarning('El lugar necesita nombre y punto en el mapa.')
    return
  }
  guardando.value = true
  try {
    await apiRequest(form.id ? `/admin/lugares/${form.id}` : '/admin/lugares', {
      method: form.id ? 'PATCH' : 'POST',
      body: {
        nombre: form.nombre,
        radio_m: form.radio_m,
        ...(form.puntoFijo ? {} : { latitud: form.punto.latitud, longitud: form.punto.longitud }),
      },
    })
    edicionLugar.value = null
    notifySuccess(form.id ? 'Lugar guardado.' : 'Lugar creado.')
    await cargar()
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    guardando.value = false
  }
}

async function eliminarLugar(lugar) {
  const ok = await requestConfirmation({
    title: 'Eliminar lugar',
    message: `${lugar.nombre} deja de estar en Lugares de interés.`,
    confirmLabel: 'Eliminar',
    tone: 'danger',
  })
  if (!ok) return
  try {
    await apiRequest(`/admin/lugares/${lugar.id}`, { method: 'DELETE' })
    edicionLugar.value = null
    notifySuccess('Lugar eliminado.')
    await cargar()
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

onMounted(cargar)
</script>

<template>
  <section class="grid gap-4">
    <PageHeader
      titulo="Eventos"
      descripcion="Activadores asignados a un evento con lugar opcional."
    >
      <Button v-if="pestana === 'eventos'" @click="abrirNuevo">Nuevo evento</Button>
      <Button v-else @click="abrirNuevoLugar">Nuevo lugar</Button>
    </PageHeader>

    <Tabs v-model="pestana">
      <TabsList>
        <TabsTrigger value="eventos">Eventos</TabsTrigger>
        <TabsTrigger value="lugares">Lugares de interés</TabsTrigger>
      </TabsList>
    </Tabs>

    <template v-if="pestana === 'eventos'">
      <FilterBar :total="cargando ? null : eventosVisibles.length">
        <Input
          v-model="filtroTexto"
          class="sm:w-64"
          placeholder="Evento, lugar o activador"
          aria-label="Evento, lugar o activador"
        />
        <div class="w-full sm:w-44">
          <NativeSelect v-model="filtroEstado" aria-label="Estado">
            <option value="">Todos los estados</option>
            <option v-for="estado in ESTADOS_EVENTO" :key="estado.value" :value="estado.value">
              {{ estado.label }}
            </option>
          </NativeSelect>
        </div>
        <div class="w-full sm:w-52">
          <NativeSelect v-model="filtroDepartamento" aria-label="Departamento">
            <option value="">Todos los departamentos</option>
            <option v-for="d in departamentos" :key="d" :value="d">{{ d }}</option>
            <option :value="SIN_LUGAR">Sin lugar</option>
          </NativeSelect>
        </div>
      </FilterBar>
      <Skeleton v-if="cargando" class="h-48 w-full" />
      <EmptyState v-else-if="!eventosVisibles.length"
        >No hay eventos para los filtros seleccionados.</EmptyState
      >
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>Evento</TableHead>
            <TableHead>Cuándo</TableHead>
            <TableHead class="hidden md:table-cell">Activadores</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead class="w-px"><span class="sr-only">Acciones</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="evento in eventosVisibles" :key="evento.id">
            <TableCell>
              <span class="font-medium">{{ evento.nombre }}</span>
              <span class="block text-xs text-muted-foreground">{{
                evento.lugar ? `${evento.lugar} · ${evento.radio_m} m` : 'Sin lugar'
              }}</span>
            </TableCell>
            <TableCell>
              {{ cuandoEvento(evento).texto }}
              <span class="block text-xs text-muted-foreground">{{
                cuandoEvento(evento).duracion
              }}</span>
            </TableCell>
            <TableCell
              class="hidden md:table-cell"
              :title="evento.activadores.map((a) => a.nombre).join(', ')"
            >
              {{
                evento.activadores.length === 1
                  ? evento.activadores[0].nombre
                  : evento.activadores.length
              }}
              <span class="block text-xs text-muted-foreground">{{
                evento.activaciones === 1 ? '1 activación' : `${evento.activaciones} activaciones`
              }}</span>
            </TableCell>
            <TableCell
              ><Badge :variant="VARIANTE_ESTADO[evento.estado]">{{
                etiquetaEstadoEvento(evento.estado)
              }}</Badge></TableCell
            >
            <TableCell>
              <RowActions
                :nombre="evento.nombre"
                :detalle="() => router.push(`/eventos/${evento.id}`)"
              />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </template>

    <template v-else>
      <FilterBar :total="cargando ? null : lugaresVisibles.length">
        <Input
          v-model="filtroLugar"
          class="sm:w-64"
          placeholder="Buscar lugar"
          aria-label="Buscar lugar"
        />
      </FilterBar>
      <Skeleton v-if="cargando" class="h-48 w-full" />
      <EmptyState v-else-if="!lugaresVisibles.length"
        >No hay lugares de interés. Crea uno con Nuevo lugar o al armar un evento.</EmptyState
      >
      <Table v-else>
        <TableHeader>
          <TableRow>
            <TableHead>Lugar</TableHead>
            <TableHead class="text-right">Radio</TableHead>
            <TableHead class="text-right">Eventos</TableHead>
            <TableHead class="text-right">Activaciones</TableHead>
            <TableHead class="w-px"><span class="sr-only">Acciones</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-for="l in lugaresVisibles" :key="l.id">
            <TableCell>
              <span class="font-medium">{{ l.nombre }}</span>
              <span class="block text-xs text-muted-foreground">{{
                l.municipio || 'Sin municipio'
              }}</span>
            </TableCell>
            <TableCell class="text-right tabular-nums">{{ l.radio_m }} m</TableCell>
            <TableCell class="text-right tabular-nums">{{ l.eventos }}</TableCell>
            <TableCell class="text-right tabular-nums">{{ l.activaciones }}</TableCell>
            <TableCell>
              <RowActions :nombre="l.nombre" :detalle="() => editarLugar(l)" />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </template>

    <Teleport to="body">
      <div v-if="nuevo" class="detalle-overlay" @click.self="nuevo = null">
        <aside class="detalle-activacion" role="dialog" aria-modal="true" aria-label="Nuevo evento">
          <header class="detalle-header">
            <div>
              <p class="view-kicker">Eventos</p>
              <h3 class="detalle-title">Nuevo evento</h3>
            </div>
            <button type="button" class="detalle-close" aria-label="Cerrar" @click="nuevo = null">
              ×
            </button>
          </header>
          <form class="detalle-body" @submit.prevent="crearEvento">
            <section class="detalle-section">
              <label
                ><span class="field-label">Nombre</span
                ><input
                  v-model="nuevo.nombre"
                  class="input-texto"
                  placeholder="Ej. Feria Joven Emprendedor"
              /></label>
            </section>
            <section class="detalle-section">
              <h4>Cuándo</h4>
              <div class="fechas-evento">
                <span class="field-label">Desde</span>
                <input
                  v-model="nuevo.desde"
                  type="date"
                  class="input-texto"
                  aria-label="Fecha de inicio"
                />
                <input
                  v-model="nuevo.horaDesde"
                  type="time"
                  class="input-texto"
                  aria-label="Hora de inicio (opcional)"
                />
                <span class="field-label">Hasta</span>
                <input
                  v-model="nuevo.hasta"
                  type="date"
                  class="input-texto"
                  aria-label="Fecha de fin (opcional)"
                />
                <input
                  v-model="nuevo.horaHasta"
                  type="time"
                  class="input-texto"
                  aria-label="Hora de fin (opcional)"
                  :disabled="!nuevo.hasta"
                />
              </div>
              <p class="viaje-nota">
                Las horas son opcionales. Sin fecha de fin, el evento sigue abierto hasta que lo
                finalices.
              </p>
            </section>
            <section class="detalle-section">
              <div class="toolbar-line">
                <h4>Lugar</h4>
                <label class="interruptor"
                  ><input v-model="nuevo.sinLugar" type="checkbox" role="switch" /> Sin lugar</label
                >
              </div>
              <p v-if="nuevo.sinLugar" class="viaje-nota">
                Cuentan todas las activaciones de los activadores durante el evento, estén donde
                estén.
              </p>
              <template v-else-if="nuevo.creandoLugar">
                <EditorLugar
                  v-model="nuevo.lugarNuevo"
                  v-model:radio="nuevo.radio_m"
                  etiqueta-radio="Radio del evento"
                />
                <button type="button" class="boton-enlace" @click="nuevo.creandoLugar = false">
                  Elegir un lugar de interés
                </button>
              </template>
              <template v-else>
                <div class="lugar-elegir">
                  <SelectorBuscable
                    :model-value="nuevo.lugar_id"
                    :opciones="opcionesLugar(lugares)"
                    placeholder="Buscar lugar"
                    @update:model-value="elegirLugar"
                  />
                  <button type="button" class="boton boton-pequeno" @click="crearLugarNuevo">
                    + Nuevo
                  </button>
                </div>
                <template v-if="lugarElegido">
                  <SelectorRadio v-model="nuevo.radio_m" etiqueta="Radio del evento" />
                  <MapaLugar
                    :key="lugarElegido.id"
                    :model-value="{
                      latitud: lugarElegido.latitud,
                      longitud: lugarElegido.longitud,
                    }"
                    :radio="nuevo.radio_m"
                    solo-lectura
                  />
                </template>
              </template>
              <p v-if="!nuevo.sinLugar" class="viaje-nota">
                Solo cuentan las activaciones registradas dentro del radio.
              </p>
            </section>
            <section class="detalle-section">
              <h4>Activadores</h4>
              <SelectorActivadores v-model="nuevo.activador_ids" :opciones="activadores" />
            </section>
            <div class="confirm-actions">
              <button
                type="button"
                class="boton boton-cancelar"
                :disabled="guardando"
                @click="nuevo = null"
              >
                Cancelar
              </button>
              <button type="submit" class="boton boton-guardar" :disabled="guardando">
                {{ guardando ? 'Guardando...' : 'Crear evento' }}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="edicionLugar" class="detalle-overlay" @click.self="edicionLugar = null">
        <aside
          class="detalle-activacion"
          role="dialog"
          aria-modal="true"
          aria-label="Lugar de interés"
        >
          <header class="detalle-header">
            <div>
              <p class="view-kicker">Lugar</p>
              <h3 class="detalle-title">
                {{ edicionLugar.nombre || (edicionLugar.id ? 'Lugar' : 'Nuevo lugar') }}
              </h3>
            </div>
            <button
              type="button"
              class="detalle-close"
              aria-label="Cerrar"
              @click="edicionLugar = null"
            >
              ×
            </button>
          </header>
          <form class="detalle-body" @submit.prevent="guardarLugar">
            <section class="detalle-section">
              <EditorLugar
                v-model="edicionLugar"
                v-model:radio="edicionLugar.radio_m"
                :punto-fijo="edicionLugar.puntoFijo"
              />
            </section>
            <div class="confirm-actions">
              <button
                v-if="edicionLugar.eliminable"
                type="button"
                class="boton boton-eliminar accion-izquierda"
                :disabled="guardando"
                @click="eliminarLugar(edicionLugar)"
              >
                Eliminar
              </button>
              <button
                type="button"
                class="boton boton-cancelar"
                :disabled="guardando"
                @click="edicionLugar = null"
              >
                Cancelar
              </button>
              <button type="submit" class="boton boton-guardar" :disabled="guardando">
                {{ guardando ? 'Guardando...' : edicionLugar.id ? 'Guardar lugar' : 'Crear lugar' }}
              </button>
            </div>
          </form>
        </aside>
      </div>
    </Teleport>
  </section>
</template>
