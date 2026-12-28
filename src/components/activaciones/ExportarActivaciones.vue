<script setup>
import { ref } from 'vue'
import { fetchActivacionesExportacion } from '../../lib/activacionesService'
import { apiUrl } from '../../lib/api'
import { getErrorMessage, notifyError, notifyInfo, notifySuccess } from '../../lib/feedback'
import { logClientError } from '../../lib/logging'
import { MIME_XLSX, descargarArchivo } from '../../lib/reportes/descarga'
import { generarExcel, nombreArchivoExcel } from '../../lib/reportes/excel'
import { generarReporteYolopago, nombreArchivoYolopago } from '../../lib/reportes/yolopago/generar'

const FORMATOS = [
  { clave: 'excel', etiqueta: 'Exportar Excel', generar: generarExcel, nombreArchivo: nombreArchivoExcel },
  { clave: 'yolopago', etiqueta: 'Exportar Excel Yolopago', generar: generarReporteYolopago, nombreArchivo: nombreArchivoYolopago },
]

const props = defineProps({
  filtros: { type: Object, required: true },
  total: { type: Number, required: true },
})

const exportando = ref(false)

async function exportar({ clave, generar, nombreArchivo }) {
  exportando.value = true
  try {
    const filtros = props.filtros
    const datos = await fetchActivacionesExportacion(filtros)
    if (!datos.length) {
      notifyInfo('No hay datos para exportar con los filtros actuales.')
      return
    }

    const ExcelJS = await import('exceljs')
    const content = await generar(ExcelJS, datos, { urlEvidencia: apiUrl })
    descargarArchivo({ filename: nombreArchivo(filtros), content, mimeType: MIME_XLSX })
    notifySuccess(`Excel exportado con ${datos.length} registros.`)
  } catch (error) {
    logClientError(`activaciones.export.${clave}`, error)
    notifyError(getErrorMessage(error))
  } finally {
    exportando.value = false
  }
}
</script>

<template>
  <div class="toolbar-actions">
    <button
      v-for="formato in FORMATOS"
      :key="formato.clave"
      type="button"
      class="boton-exportar"
      :class="`boton-exportar-${formato.clave}`"
      :disabled="exportando || !total"
      @click="exportar(formato)"
    >
      {{ formato.etiqueta }}
    </button>
  </div>
</template>
