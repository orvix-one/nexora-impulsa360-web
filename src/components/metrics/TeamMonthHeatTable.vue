<script setup>
import { computed } from 'vue'
import { formatMonth, formatNumber } from '../../lib/metrics/formato'
import { estiloCeldaCalor, matrizEquipoMes } from '../../lib/metrics/graficos'
import TableScroll from './TableScroll.vue'

const props = defineProps({ resumenEquipoMes: { type: Array, required: true } })
const MESES_VISIBLES = 6
const matriz = computed(() => matrizEquipoMes(props.resumenEquipoMes))
const meses = computed(() => matriz.value.meses.slice(-MESES_VISIBLES))
const ocultos = computed(() => matriz.value.meses.length - meses.value.length)
const claseMes = (mes) =>
  meses.value.indexOf(mes) < meses.value.length - 2 ? 'hidden md:table-cell' : ''
</script>

<template>
  <TableScroll class="heatmap-table-wrap">
    <table class="tabla-activaciones metrics-heat-table">
      <thead>
        <tr>
          <th class="sticky-col">Equipo</th>
          <th v-for="mes in meses" :key="mes" :class="claseMes(mes)">{{ formatMonth(mes) }}</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in matriz.rows" :key="row.equipo">
          <td class="sticky-col heat-team-name">{{ row.equipo }}</td>
          <td
            v-for="cell in row.values.slice(-MESES_VISIBLES)"
            :key="`${row.equipo}-${cell.mes}`"
            class="heat-cell"
            :class="claseMes(cell.mes)"
            :style="estiloCeldaCalor(cell.value, matriz.max)"
            :title="`${row.equipo} · ${formatMonth(cell.mes)}: ${formatNumber(cell.value)} activaciones`"
          >
            {{ formatNumber(cell.value) }}
          </td>
          <td class="heat-total">{{ formatNumber(row.total) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <th class="sticky-col">Total</th>
          <td v-for="mes in meses" :key="`total-${mes}`" class="heat-total" :class="claseMes(mes)">
            {{ formatNumber(matriz.totals[mes]) }}
          </td>
          <td class="heat-grand-total">{{ formatNumber(matriz.grandTotal) }}</td>
        </tr>
      </tfoot>
    </table>
  </TableScroll>
  <p v-if="ocultos" class="mt-2 text-xs text-muted-foreground">
    Se muestran los últimos {{ MESES_VISIBLES }} meses. Los totales incluyen todo el período.
  </p>
</template>

<style scoped>
.metrics-heat-table th,
.metrics-heat-table td {
  text-align: center;
}

.metrics-heat-table .sticky-col {
  text-align: left;
}

.heat-team-name {
  color: #143b5e;
  font-weight: 600;
}

.heat-cell {
  border-radius: 8px;
  font-weight: 800;
}

.heat-total,
.heat-grand-total {
  color: #143b5e;
  font-weight: 900;
  background: #eaf3fb;
}

.metrics-heat-table tfoot th,
.metrics-heat-table tfoot td {
  position: sticky;
  bottom: 0;
  z-index: 1;
  border-top: 2px solid var(--ru-primary);
}
</style>
