<script setup>
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { PageHeader } from '@/ui/page-header'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/ui/table'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { apiRequest } from '../lib/api'
import {
  getErrorMessage,
  notifyError,
  notifySuccess,
  notifyWarning,
  requestConfirmation,
} from '../lib/feedback'
import { cuandoEvento, etiquetaEstadoEvento, momentoEvento } from '../../shared/eventos.js'
import { activadoresElegibles } from '../lib/viajes'
import MapaLugar from '../components/MapaLugar.vue'
import SelectorActivadores from '../components/SelectorActivadores.vue'

const VARIANTE_ESTADO = {
  en_curso: 'success',
  programado: 'info',
  finalizado: 'neutral',
  cancelado: 'neutral',
}
const DESGLOSE = [
  ['comercios', 'Comercios'],
  ['transeuntes', 'Transeúntes'],
  ['cashIn', 'Cash-In'],
  ['creditos', 'Créditos'],
  ['remesas', 'Remesas'],
]

const route = useRoute()
const evento = ref(null)
const resumen = ref(null)
const activadores = ref([])
const cargando = ref(false)
const guardando = ref(false)
const sumando = ref(null)

const cuando = computed(() => (evento.value ? cuandoEvento(evento.value) : null))
const disponibles = computed(() => {
  const actuales = new Set(evento.value?.activadores.map((a) => a.id) ?? [])
  return activadores.value.filter((a) => !actuales.has(a.id))
})

async function cargar() {
  cargando.value = true
  try {
    const datos = await apiRequest(`/admin/eventos/${route.params.id}`)
    evento.value = datos.evento
    resumen.value = datos.resumen
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    cargando.value = false
  }
}

function desdeMiembro(activadorId) {
  const miembro = evento.value.activadores.find((a) => a.id === activadorId)
  if (
    !miembro ||
    evento.value.estado === 'programado' ||
    new Date(miembro.desde) <= new Date(evento.value.inicio)
  )
    return ''
  return momentoEvento(miembro.desde)
}

async function abrirSuma() {
  sumando.value = []
  if (activadores.value.length) return
  try {
    activadores.value = activadoresElegibles((await apiRequest('/admin/users')).users ?? [])
  } catch (error) {
    notifyError(getErrorMessage(error))
  }
}

async function anadirActivadores() {
  if (!sumando.value?.length) {
    notifyWarning('Elige a quién añadir.')
    return
  }
  guardando.value = true
  try {
    await apiRequest(`/admin/eventos/${evento.value.id}/activadores`, {
      method: 'POST',
      body: { activador_ids: sumando.value },
    })
    notifySuccess(
      sumando.value.length === 1
        ? 'Activador añadido.'
        : `${sumando.value.length} activadores añadidos.`,
    )
    sumando.value = null
    await cargar()
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    guardando.value = false
  }
}

async function accion(tipo) {
  const textos = {
    finalizar: {
      title: 'Finalizar evento',
      message: `${evento.value.nombre} termina ahora. Las activaciones que se registren después ya no cuentan para el evento.`,
      confirmLabel: 'Finalizar',
      tone: 'primary',
    },
    cancelar: {
      title: 'Cancelar evento',
      message: `${evento.value.nombre} queda como no realizado.`,
      confirmLabel: 'Cancelar evento',
      tone: 'danger',
    },
  }
  if (!(await requestConfirmation(textos[tipo]))) return
  guardando.value = true
  try {
    await apiRequest(`/admin/eventos/${evento.value.id}/${tipo}`, { method: 'POST' })
    notifySuccess(tipo === 'finalizar' ? 'Evento finalizado.' : 'Evento cancelado.')
    await cargar()
  } catch (error) {
    notifyError(getErrorMessage(error))
  } finally {
    guardando.value = false
  }
}

watch(() => route.params.id, cargar, { immediate: true })
</script>

<template>
  <section class="grid gap-4">
    <p v-if="cargando && !evento">Cargando evento...</p>
    <template v-else-if="evento">
      <PageHeader :titulo="evento.nombre" :volver="{ to: '/eventos', texto: 'Eventos' }">
        <template #estado>
          <Badge :variant="VARIANTE_ESTADO[evento.estado]">{{
            etiquetaEstadoEvento(evento.estado)
          }}</Badge>
        </template>
        <Button
          v-if="evento.acciones.cancelar"
          variant="outline"
          :disabled="guardando"
          @click="accion('cancelar')"
          >Cancelar evento</Button
        >
        <Button v-if="evento.acciones.finalizar" :disabled="guardando" @click="accion('finalizar')"
          >Finalizar ahora</Button
        >
      </PageHeader>

      <div class="evento-pagina">
        <section class="panel-card">
          <dl class="evento-datos">
            <div>
              <dt>Cuándo</dt>
              <dd>{{ cuando.texto }}</dd>
            </div>
            <div>
              <dt>Duración</dt>
              <dd>{{ cuando.duracion }}</dd>
            </div>
            <div>
              <dt>Lugar</dt>
              <dd>{{ evento.lugar ? `${evento.lugar} · ${evento.radio_m} m` : 'Sin lugar' }}</dd>
            </div>
            <div>
              <dt>Activaciones</dt>
              <dd>{{ evento.activaciones }}</dd>
            </div>
          </dl>
          <p v-if="evento.acciones.finalizar && !evento.acciones.cancelar" class="viaje-nota">
            Ya tiene activaciones, así que no se puede cancelar: finalízalo.
          </p>
        </section>
        <section v-if="evento.punto" class="panel-card evento-mapa">
          <MapaLugar
            :key="evento.id"
            :model-value="evento.punto"
            :radio="evento.radio_m"
            solo-lectura
          />
        </section>
      </div>

      <section class="panel-card tabla-contenedor">
        <div class="toolbar-line">
          <h2 class="seccion-titulo">Activadores ({{ evento.activadores.length }})</h2>
          <Button v-if="evento.acciones.anadir && !sumando" variant="outline" @click="abrirSuma"
            >Añadir activadores</Button
          >
        </div>
        <template v-if="sumando">
          <SelectorActivadores v-model="sumando" :opciones="disponibles" />
          <p class="viaje-nota">Cuentan sus activaciones desde que se suman.</p>
          <div class="flex justify-end gap-2">
            <Button variant="outline" :disabled="guardando" @click="sumando = null"
              >Cancelar</Button
            >
            <Button :disabled="guardando" @click="anadirActivadores">Añadir</Button>
          </div>
        </template>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Activador</TableHead>
              <TableHead class="text-right">Total</TableHead>
              <TableHead
                v-for="[clave, titulo] in DESGLOSE"
                :key="clave"
                class="hidden text-right md:table-cell"
                >{{ titulo }}</TableHead
              >
              <TableHead class="text-right">Última</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="fila in resumen.filas"
              :key="fila.id"
              :class="{ 'text-muted-foreground': !fila.total }"
            >
              <TableCell>
                {{ fila.nombre }}
                <span v-if="desdeMiembro(fila.id)" class="block text-xs text-muted-foreground"
                  >desde {{ desdeMiembro(fila.id) }}</span
                >
              </TableCell>
              <TableCell class="text-right font-medium tabular-nums">{{ fila.total }}</TableCell>
              <TableCell
                v-for="[clave] in DESGLOSE"
                :key="clave"
                class="hidden text-right tabular-nums md:table-cell"
                >{{ fila[clave] }}</TableCell
              >
              <TableCell class="text-right">{{
                fila.ultima ? momentoEvento(fila.ultima) : '—'
              }}</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter v-if="resumen.filas.length > 1">
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell class="text-right tabular-nums">{{ resumen.total.total }}</TableCell>
              <TableCell
                v-for="[clave] in DESGLOSE"
                :key="clave"
                class="hidden text-right tabular-nums md:table-cell"
                >{{ resumen.total[clave] }}</TableCell
              >
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </section>
    </template>
  </section>
</template>
