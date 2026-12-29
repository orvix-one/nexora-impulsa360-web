<script setup>
import { computed } from 'vue'
import { formatNumber, formatPorcentaje } from '../../lib/metrics/formato'
import { anchoBarra } from '../../lib/metrics/graficos'
import { RANKING_COLUMNAS } from '../../lib/metrics/ranking'
import TableScroll from './TableScroll.vue'

const props = defineProps({
  filas: { type: Array, required: true },
  total: { type: Number, required: true },
})

const SOLO_PANTALLA_ANCHA = ['porcentaje', 'salidas']
const claseColumna = (columna) =>
  SOLO_PANTALLA_ANCHA.includes(columna.key) ? 'hidden sm:table-cell' : ''

const maximoFilas = computed(() => Math.max(1, ...props.filas.map((fila) => fila.value)))
</script>

<template>
  <TableScroll>
    <table class="tabla-activaciones metrics-ranking-table">
      <thead>
        <tr>
          <th>#</th>
          <th
            v-for="columna in RANKING_COLUMNAS"
            :key="columna.key"
            :data-ayuda="columna.ayuda"
            :class="[
              claseColumna(columna),
              { 'ranking-help': columna.ayuda, 'ranking-bar-col': columna.tipo === 'barra' },
            ]"
          >
            {{ columna.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(fila, index) in filas"
          :key="fila.key"
          :title="`${fila.label}: ${formatNumber(fila.value)} activaciones · ${formatPorcentaje(fila.value, total)}`"
        >
          <td>{{ index + 1 }}</td>
          <td
            v-for="columna in RANKING_COLUMNAS"
            :key="columna.key"
            :class="[
              claseColumna(columna),
              {
                'ranking-number': columna.tipo !== 'texto' && columna.tipo !== 'barra',
                'ranking-bar-col': columna.tipo === 'barra',
              },
            ]"
          >
            <div v-if="columna.tipo === 'barra'" class="ranking-activation-cell">
              <span
                class="ranking-fill"
                :style="{
                  width: columna.valor(fila) ? anchoBarra(columna.valor(fila), maximoFilas) : '0%',
                }"
              ></span>
              <strong>{{ formatNumber(columna.valor(fila)) }}</strong>
            </div>
            <template v-else-if="columna.tipo === 'porcentaje'">
              {{ formatPorcentaje(columna.valor(fila), total) }}
            </template>
            <template v-else-if="columna.tipo === 'numero'">
              {{ formatNumber(columna.valor(fila)) }}
            </template>
            <template v-else>{{ columna.valor(fila) }}</template>
          </td>
        </tr>
      </tbody>
    </table>
  </TableScroll>
</template>

<style scoped>
.metrics-ranking-table {
  width: 100%;
}

.metrics-ranking-table th:first-child,
.metrics-ranking-table td:first-child {
  width: 52px;
  text-align: center;
}

@media (max-width: 640px) {
  .metrics-ranking-table th,
  .metrics-ranking-table td {
    padding-inline: 0.35rem;
  }

  .metrics-ranking-table th:first-child,
  .metrics-ranking-table td:first-child {
    width: 1.5rem;
  }
}

.ranking-help:hover {
  z-index: 5;
}

.ranking-help:hover::after {
  content: attr(data-ayuda);
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 5;
  width: 220px;
  padding: 0.5rem 0.65rem;
  border-radius: 8px;
  background: #143b5e;
  box-shadow: var(--shadow-soft);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1.3;
  text-align: left;
  text-transform: none;
  white-space: normal;
}

.ranking-help {
  cursor: help;
  text-decoration: underline dotted var(--ru-ink-soft);
  text-underline-offset: 3px;
}

.metrics-ranking-table .ranking-bar-col {
  width: 100%;
  max-width: none;
}

.ranking-number {
  color: #143b5e;
  font-weight: 800;
  text-align: right;
  white-space: nowrap;
}

.ranking-activation-cell {
  position: relative;
  min-width: 3.5rem;
  overflow: hidden;
  border-radius: 6px;
  background: #eef5fb;
  color: #143b5e;
}

.ranking-activation-cell strong {
  position: relative;
  z-index: 1;
  display: block;
  padding: 0.35rem 0.55rem;
  text-align: right;
}

.ranking-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: inherit;
  background: rgba(23, 55, 90, 0.3);
}
</style>
