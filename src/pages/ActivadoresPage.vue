<script setup>
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { EmptyState } from '@/ui/empty-state'
import { FilterBar } from '@/ui/filter-bar'
import { Input } from '@/ui/input'
import { NativeSelect } from '@/ui/native-select'
import { PageHeader } from '@/ui/page-header'
import { Skeleton } from '@/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table'
import { computed, onMounted, ref } from 'vue'
import { apiRequest } from '../lib/api'
import { containsNormalized } from '../../shared/text.js'
import { getErrorMessage, notifyError, notifyInfo, notifySuccess } from '../lib/feedback'
import { deduplicarPlazas, mismaPlaza, nombreLegiblePlaza } from '../lib/plazas'
import { neutralizeExportRow } from '../lib/exportSafety'
import { logClientError } from '../lib/logging'
import { esRol } from '../lib/usuarios'

const activadores = ref([])
const loading = ref(true)
const errorMsg = ref(null)
const filtroNombre = ref('')
const filtroEmail = ref('')
const filtroPlaza = ref('')
const filtroEquipo = ref('')
const filtroLider = ref('')
const filtroFacturador = ref('')
const filtroEstado = ref('')
const exportandoExcel = ref(false)

const plazas = computed(() =>
  deduplicarPlazas(activadores.value.map((i) => i.plaza_nombre || i.plaza_base || i.plaza)),
)
const equipos = computed(() => [
  ...new Map(
    activadores.value
      .filter((i) => i.equipo_numero)
      .map((i) => [
        String(i.equipo_numero),
        `#${i.equipo_numero} - ${i.equipo_nombre || 'Equipo'}`,
      ]),
  ).entries(),
])
const lideres = computed(() => [
  ...new Map(
    activadores.value.filter((i) => i.lider_id).map((i) => [i.lider_id, nombreLider(i)]),
  ).entries(),
])
const facturadores = computed(() => [
  ...new Map(
    activadores.value
      .filter((i) => i.facturador_id)
      .map((i) => [i.facturador_id, i.facturador_nombre || i.facturador_codigo || 'Facturador']),
  ).entries(),
])

function nombreLider(activador) {
  if (!activador.lider_id) return '-'
  return (
    activador.lider_nombre ||
    activadores.value.find((item) => item.usuario_id === activador.lider_id)?.nombre ||
    'No disponible'
  )
}

const activadoresFiltrados = computed(() => {
  return activadores.value.filter((activador) => {
    const coincideNombre = containsNormalized(activador.nombre, filtroNombre.value)
    const coincideEmail = containsNormalized(activador.email, filtroEmail.value)
    const coincidePlaza =
      !filtroPlaza.value ||
      mismaPlaza(
        activador.plaza_nombre || activador.plaza_base || activador.plaza,
        filtroPlaza.value,
      )
    const coincideEquipo =
      !filtroEquipo.value || String(activador.equipo_numero ?? '') === filtroEquipo.value
    const coincideLider = !filtroLider.value || activador.lider_id === filtroLider.value
    const coincideFacturador =
      !filtroFacturador.value || activador.facturador_id === filtroFacturador.value
    const coincideEstado =
      !filtroEstado.value || (activador.estado || 'activo') === filtroEstado.value

    return (
      esRol(activador, 'activador') &&
      coincideNombre &&
      coincideEmail &&
      coincidePlaza &&
      coincideEquipo &&
      coincideLider &&
      coincideFacturador &&
      coincideEstado
    )
  })
})

const columnasExcel = [
  ['#', (_row, index) => index + 1],
  ['Nombre', (row) => row.nombre],
  ['Email', (row) => row.email],
  ['Plaza base', (row) => nombreLegiblePlaza(row.plaza_nombre || row.plaza_base || row.plaza)],
  ['Facturador', (row) => row.facturador_nombre || row.facturador_codigo || '-'],
  ['Estado', (row) => row.estado || 'Sin estado'],
  ['Lider', (row) => nombreLider(row)],
  [
    'Equipo',
    (row) => (row.equipo_numero ? `#${row.equipo_numero} - ${row.equipo_nombre || 'Equipo'}` : '-'),
  ],
  ['Viaje', (row) => row.viaje_vigente?.destino ?? '-'],
  ['Usuario ID', (row) => row.usuario_id],
]

function descargarArchivo({ filename, content, mimeType }) {
  const blob = new Blob([content], { type: mimeType })
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

async function exportarActivadoresExcel() {
  const datos = activadoresFiltrados.value
  if (!datos.length) {
    notifyInfo('No hay activadores para exportar con los filtros actuales.')
    return
  }

  exportandoExcel.value = true
  try {
    const ExcelJS = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'Impulsa 360'
    workbook.created = new Date()
    const worksheet = workbook.addWorksheet('Activadores')
    worksheet.columns = columnasExcel.map(([header]) => ({
      header,
      key: header,
      width: Math.max(12, Math.min(34, String(header).length + 8)),
    }))
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
    worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1769FF' } }
    worksheet.getRow(1).alignment = { vertical: 'middle' }

    datos.forEach((row, index) => {
      worksheet.addRow(
        neutralizeExportRow(
          Object.fromEntries(
            columnasExcel.map(([header, getValue]) => [header, getValue(row, index) ?? '']),
          ),
        ),
      )
    })
    worksheet.views = [{ state: 'frozen', ySplit: 1 }]
    worksheet.autoFilter = {
      from: 'A1',
      to: `${worksheet.getColumn(columnasExcel.length).letter}1`,
    }
    worksheet.eachRow((row) => {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFDCE8F4' } },
          left: { style: 'thin', color: { argb: 'FFDCE8F4' } },
          bottom: { style: 'thin', color: { argb: 'FFDCE8F4' } },
          right: { style: 'thin', color: { argb: 'FFDCE8F4' } },
        }
      })
    })

    descargarArchivo({
      filename: 'activadores.xlsx',
      content: await workbook.xlsx.writeBuffer(),
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    notifySuccess(`Excel exportado con ${datos.length} activadores.`)
  } catch (error) {
    logClientError('activadores.export.excel', error)
    notifyError(getErrorMessage(error))
  } finally {
    exportandoExcel.value = false
  }
}

onMounted(async () => {
  loading.value = true
  errorMsg.value = null

  try {
    const data = await apiRequest('/portal/users')
    activadores.value = data.users ?? []
  } catch (error) {
    logClientError('activadores.fetch', error)
    errorMsg.value = 'Error al obtener los activadores.'
  }

  loading.value = false
})
</script>

<template>
  <section class="grid gap-4">
    <PageHeader titulo="Activadores" descripcion="Directorio de activadores en campo.">
      <Button
        variant="outline"
        :disabled="loading || exportandoExcel || !activadoresFiltrados.length"
        @click="exportarActivadoresExcel"
      >
        {{ exportandoExcel ? 'Generando Excel...' : 'Exportar Excel' }}
      </Button>
    </PageHeader>

    <FilterBar :total="loading ? null : activadoresFiltrados.length">
      <Input
        v-model="filtroNombre"
        class="sm:w-44"
        placeholder="Buscar por nombre"
        aria-label="Buscar por nombre"
      />
      <Input
        v-model="filtroEmail"
        class="sm:w-44"
        placeholder="Buscar por correo"
        aria-label="Buscar por correo"
      />
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroPlaza" aria-label="Plaza">
          <option value="">Todas las plazas</option>
          <option v-for="plaza in plazas" :key="plaza.key" :value="plaza.value">
            {{ plaza.nombre }}
          </option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroEquipo" aria-label="Equipo">
          <option value="">Todos los equipos</option>
          <option v-for="[id, nombre] in equipos" :key="id" :value="id">{{ nombre }}</option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroLider" aria-label="Líder">
          <option value="">Todos los líderes</option>
          <option v-for="[id, nombre] in lideres" :key="id" :value="id">{{ nombre }}</option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroFacturador" aria-label="Facturador">
          <option value="">Todos los facturadores</option>
          <option v-for="[id, nombre] in facturadores" :key="id" :value="id">{{ nombre }}</option>
        </NativeSelect>
      </div>
      <div class="w-full sm:w-44">
        <NativeSelect v-model="filtroEstado" aria-label="Estado">
          <option value="">Todos los estados</option>
          <option value="activo">Activo</option>
          <option value="inhabilitado">Inhabilitado</option>
        </NativeSelect>
      </div>
    </FilterBar>

    <Skeleton v-if="loading" class="h-48 w-full" />
    <p v-else-if="errorMsg" class="mensaje-error">{{ errorMsg }}</p>
    <EmptyState v-else-if="activadoresFiltrados.length === 0">
      No hay activadores para los filtros seleccionados.
    </EmptyState>
    <Table v-else>
      <TableHeader>
        <TableRow>
          <TableHead>Activador</TableHead>
          <TableHead>Plaza y equipo</TableHead>
          <TableHead class="hidden md:table-cell">Líder y facturador</TableHead>
          <TableHead>Estado</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="activador in activadoresFiltrados" :key="activador.usuario_id">
          <TableCell>
            <span class="font-medium">{{ activador.nombre }}</span>
            <span class="block text-xs break-all text-muted-foreground">{{ activador.email }}</span>
          </TableCell>
          <TableCell>
            {{
              nombreLegiblePlaza(activador.plaza_nombre || activador.plaza_base || activador.plaza)
            }}
            <span class="block text-xs text-muted-foreground">
              {{
                activador.equipo_numero
                  ? `#${activador.equipo_numero} - ${activador.equipo_nombre || 'Equipo'}`
                  : 'Sin equipo'
              }}
            </span>
            <Badge v-if="activador.organizacion_pendiente" variant="warning" class="mt-1">
              Organización pendiente
            </Badge>
          </TableCell>
          <TableCell class="hidden md:table-cell">
            {{ nombreLider(activador) }}
            <span class="block text-xs text-muted-foreground">
              {{ activador.facturador_nombre || activador.facturador_codigo || 'Sin facturador' }}
            </span>
          </TableCell>
          <TableCell>
            <Badge :variant="activador.estado === 'inhabilitado' ? 'neutral' : 'success'">
              {{ activador.estado === 'inhabilitado' ? 'Inhabilitado' : 'Activo' }}
            </Badge>
            <span v-if="activador.viaje_vigente" class="mt-1 block text-xs text-muted-foreground">
              De viaje · {{ activador.viaje_vigente.destino }}
            </span>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </section>
</template>
