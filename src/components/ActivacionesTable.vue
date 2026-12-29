<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { clienteOComercio, resultadoActivacion } from '../lib/activaciones/detalle'
import { formatearFechaHoraConSegundos, formatearHora } from '../lib/fechas'
import { etiquetaCiudadActivacion } from '../lib/plazas'
import { contarRegistros } from '../../shared/text.js'
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { EmptyState } from '@/ui/empty-state'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'
import { RowActions } from '@/ui/row-actions'
import DetalleActivacion from './activaciones/DetalleActivacion.vue'
import FiltrosActivaciones from './activaciones/FiltrosActivaciones.vue'

const ESPERA_FILTROS_MS = 300
const props = defineProps({
  activaciones: { type: Array, default: () => [] },
  filtros: { type: Object, required: true },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 50 },
  loading: { type: Boolean, default: false },
})
const emit = defineEmits([
  'activacion-eliminada',
  'activacion-actualizada',
  'filtrar',
  'cambiar-pagina',
])

const seleccionada = ref(null)
const totalPaginas = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const rangoVisible = computed(() => {
  if (!props.total) return '0'
  const desde = (props.page - 1) * props.pageSize + 1
  return `${desde}-${Math.min(props.total, desde + props.activaciones.length - 1)}`
})

let temporizador = null
function onCambiarFiltros(filtros) {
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
  <div class="grid gap-4">
    <FiltrosActivaciones :filtros="filtros" @cambiar="onCambiarFiltros" />
    <p class="text-sm text-muted-foreground">
      {{ loading ? 'Cargando...' : contarRegistros(total) }}
    </p>

    <EmptyState v-if="!activaciones.length">
      {{
        loading ? 'Cargando activaciones...' : 'No hay registros para los filtros seleccionados.'
      }}
    </EmptyState>

    <Table v-else :class="{ 'opacity-60': loading }">
      <TableHeader>
        <TableRow>
          <TableHead>Fecha</TableHead>
          <TableHead>Activador y cliente</TableHead>
          <TableHead class="hidden md:table-cell">Ubicación</TableHead>
          <TableHead>Resultado</TableHead>
          <TableHead class="w-px"><span class="sr-only">Acciones</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="fila in activaciones" :key="fila.id">
          <TableCell>
            {{ fila.fecha_activacion || formatearFechaHoraConSegundos(fila.created_at) }}
            <span class="block text-xs text-muted-foreground">
              {{ formatearHora(fila.created_at) }}
            </span>
          </TableCell>
          <TableCell>
            <span class="font-medium">{{ fila.impulsador || '-' }}</span>
            <span class="block text-xs text-muted-foreground">
              {{
                [clienteOComercio(fila), fila.tipo_activacion]
                  .filter((v) => v && v !== '-')
                  .join(' · ') || 'Sin cliente'
              }}
            </span>
          </TableCell>
          <TableCell class="hidden md:table-cell">
            {{ etiquetaCiudadActivacion(fila) }}
            <span class="block text-xs text-muted-foreground">
              {{ fila.plaza_activacion || '-' }}
            </span>
          </TableCell>
          <TableCell>
            <Badge :variant="fila.hubo_error === true ? 'destructive' : 'success'">
              {{ resultadoActivacion(fila) }}
            </Badge>
          </TableCell>
          <TableCell>
            <RowActions
              :nombre="fila.impulsador || 'la activación'"
              :detalle="() => (seleccionada = fila)"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>

    <div v-if="total > pageSize" class="flex items-center justify-end gap-3 text-sm">
      <span class="text-muted-foreground">{{ rangoVisible }} de {{ total }}</span>
      <Button
        variant="outline"
        size="sm"
        :disabled="loading || page <= 1"
        @click="emit('cambiar-pagina', page - 1)"
      >
        Anterior
      </Button>
      <Button
        variant="outline"
        size="sm"
        :disabled="loading || page >= totalPaginas"
        @click="emit('cambiar-pagina', page + 1)"
      >
        Siguiente
      </Button>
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
