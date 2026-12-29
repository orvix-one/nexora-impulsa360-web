<script setup>
import { Badge } from '@/ui/badge'
import { Button } from '@/ui/button'
import { PageHeader } from '@/ui/page-header'
import { Skeleton } from '@/ui/skeleton'
import { computed, onMounted, ref } from 'vue'
import { apiRequest } from '../lib/api'
import { useAuth } from '../lib/authStore'
import { formatearFechaHora } from '../lib/fechas'
import { getErrorMessage, notifyError } from '../lib/feedback'
import InfoTip from '../components/InfoTip.vue'

const RESPALDO_VENCIDO_MS = 36 * 60 * 60 * 1000

const { isAdmin } = useAuth()
const accessError = ref(null)
const loadingSummary = ref(false)
const summary = ref(null)
const lastUpdated = ref(null)

const capacidad = computed(() => summary.value?.capacidad ?? null)
const hasR2Usage = computed(() => isNonNegative(summary.value?.r2_used_bytes))
const r2UsedBytes = computed(() =>
  sumBytes([summary.value?.r2_used_bytes, summary.value?.r2_backup_bytes]),
)
const limiteLabel = computed(() => {
  const { limite, bytes_por_foto: bytesPorFoto } = capacidad.value ?? {}
  if (!limite) return 'Sin datos suficientes.'
  const nombre = limite === 'storage' ? 'archivo de fotos' : 'base de datos'
  return `Primer limite: ${nombre}${bytesPorFoto ? ` · ${formatBytes(bytesPorFoto)} en fotos por activacion` : ''}`
})

const respaldo = computed(() => summary.value?.respaldo ?? null)
const respaldoEstado = computed(() => {
  const creado = Date.parse(respaldo.value?.creado ?? '')
  if (!respaldo.value || !Number.isFinite(creado)) return { label: 'Sin respaldo', alerta: true }
  if (!respaldo.value.ok) return { label: 'Fallido', alerta: true }
  if (Date.now() - creado > RESPALDO_VENCIDO_MS) return { label: 'Atrasado', alerta: true }
  return { label: 'Al dia', alerta: false }
})

function isNonNegative(value) {
  return (
    value !== null && value !== undefined && Number.isFinite(Number(value)) && Number(value) >= 0
  )
}

function sumBytes(values) {
  return values.reduce((sum, value) => sum + (isNonNegative(value) ? Number(value) : 0), 0)
}

function formatBytes(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value < 0) return 'N/D'
  if (value === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const unitIndex = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  const normalized = value / 1024 ** unitIndex
  return unitIndex === 0
    ? `${Math.round(normalized)} B`
    : `${normalized.toFixed(1)} ${units[unitIndex]}`
}

function formatFree(used, limit) {
  return `${formatBytes(Math.max(0, Number(limit) - (Number(used) || 0)))} libres de ${formatBytes(limit)}`
}

function formatNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? new Intl.NumberFormat('es-BO').format(parsed) : 'N/D'
}

function percentOf(bytes, limit) {
  const value = (Number(bytes) / Number(limit)) * 100
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
}

function meterTone(bytes, limit) {
  const percent = percentOf(bytes, limit)
  if (percent < 70) return 'normal'
  return percent <= 85 ? 'warning' : 'critical'
}

async function cargarResumen() {
  if (!isAdmin.value || loadingSummary.value) return
  loadingSummary.value = true
  accessError.value = null
  try {
    const result = await apiRequest('/admin/storage/summary')
    summary.value = result.summary ?? null
    lastUpdated.value = new Date()
  } catch (error) {
    accessError.value = getErrorMessage(error)
    notifyError(accessError.value)
  } finally {
    loadingSummary.value = false
  }
}

onMounted(() => {
  if (!isAdmin.value) {
    accessError.value = 'Este modulo esta disponible solo para administradores activos.'
    return
  }
  cargarResumen()
})
</script>

<template>
  <section class="grid gap-4">
    <PageHeader
      titulo="Infraestructura"
      descripcion="Supabase guarda los datos. Cloudflare guarda las fotos y los respaldos diarios."
    >
      <Button variant="outline" :disabled="!isAdmin || loadingSummary" @click="cargarResumen">
        {{ loadingSummary ? 'Actualizando...' : 'Actualizar' }}
      </Button>
    </PageHeader>

    <p v-if="accessError" class="mensaje-error">{{ accessError }}</p>
    <Skeleton v-else-if="!summary && loadingSummary" class="h-48 w-full" />
    <p v-else-if="!summary" class="panel-empty">No hay datos de infraestructura disponibles.</p>

    <template v-if="summary">
      <div class="grid gap-4 md:grid-cols-2">
        <article class="grid content-start gap-2 rounded-md border p-4">
          <h2 class="flex items-center gap-1 text-sm font-medium text-muted-foreground">
            Activaciones que aún caben
            <InfoTip
              text="Cuantas activaciones con foto se pueden registrar antes de llenar el primer limite gratuito, al ritmo actual."
            />
          </h2>
          <p class="text-2xl font-semibold tabular-nums">
            {{
              capacidad?.activaciones_restantes == null
                ? 'N/D'
                : formatNumber(capacidad.activaciones_restantes)
            }}
          </p>
          <p class="text-sm text-muted-foreground">{{ limiteLabel }}</p>
        </article>

        <article class="grid content-start gap-2 rounded-md border p-4">
          <h2 class="flex items-center gap-1 text-sm font-medium text-muted-foreground">
            Último respaldo
            <InfoTip
              text="Cada madrugada se guarda una copia de la base de datos en Cloudflare y se conservan los ultimos 30 dias. Si dice Atrasado o Fallido, avisar a soporte."
            />
          </h2>
          <p class="text-2xl font-semibold tabular-nums">
            {{ respaldo?.creado ? formatearFechaHora(respaldo.creado) : 'N/D' }}
          </p>
          <Badge :variant="respaldoEstado.alerta ? 'destructive' : 'success'">
            {{ respaldoEstado.label }}
          </Badge>
          <p v-if="!respaldo?.ok && respaldo?.error" class="text-sm text-muted-foreground">
            {{ respaldo.error }}
          </p>
        </article>

        <article class="grid content-start gap-3 rounded-md border p-4">
          <header>
            <h2 class="flex items-center gap-1 text-base font-semibold">
              Base de datos
              <InfoTip
                text="Activaciones, usuarios e inicio de sesion. Plan gratuito: si el limite se llena, la app deja de funcionar con normalidad."
              />
            </h2>
            <p class="text-sm text-muted-foreground">Supabase</p>
          </header>
          <div class="capacity-meter">
            <span
              :class="`capacity-meter-${meterTone(summary.database_size_bytes, summary.database_limit_bytes)}`"
              :style="{
                width: `${percentOf(summary.database_size_bytes, summary.database_limit_bytes)}%`,
              }"
            ></span>
          </div>
          <p class="text-sm text-muted-foreground">
            {{ formatBytes(summary.database_size_bytes) }} usados ·
            {{ formatFree(summary.database_size_bytes, summary.database_limit_bytes) }}
          </p>
          <p v-if="summary.storage_used_bytes > 0" class="text-sm text-muted-foreground">
            Hay {{ formatBytes(summary.storage_used_bytes) }} en fotos esperando pasar a Cloudflare.
            Pasan solas en unos dias; si el aviso sigue, avisar a soporte.
          </p>
        </article>

        <article class="grid content-start gap-3 rounded-md border p-4">
          <header>
            <h2 class="flex items-center gap-1 text-base font-semibold">
              Fotos y respaldos
              <InfoTip
                text="Los primeros 10 GB son gratis y ver o descargar fotos no tiene costo. Si se supera, no se bloquea nada: solo se cobran centavos de dolar por GB al mes."
              />
            </h2>
            <p class="text-sm text-muted-foreground">Cloudflare R2</p>
          </header>
          <div class="capacity-meter">
            <span
              class="capacity-meter-photos"
              :style="{ width: `${percentOf(summary.r2_used_bytes, summary.r2_limit_bytes)}%` }"
            ></span>
            <span
              class="capacity-meter-backups"
              :style="{ width: `${percentOf(summary.r2_backup_bytes, summary.r2_limit_bytes)}%` }"
            ></span>
          </div>
          <p v-if="hasR2Usage" class="capacity-legend">
            <span class="capacity-legend-item capacity-legend-photos"
              >Fotos {{ formatBytes(summary.r2_used_bytes) }} ·
              {{ formatNumber(summary.r2_objects_count) }} archivos</span
            >
            <span class="capacity-legend-item capacity-legend-backups"
              >Respaldos {{ formatBytes(summary.r2_backup_bytes) }}</span
            >
            <span class="capacity-legend-item">{{
              formatFree(r2UsedBytes, summary.r2_limit_bytes)
            }}</span>
          </p>
          <p class="text-sm text-muted-foreground">
            {{
              summary.r2_measured_at
                ? `Medido cada madrugada · última medición ${formatearFechaHora(summary.r2_measured_at)}`
                : summary.r2_unavailable_reason || 'Sin datos de Cloudflare.'
            }}
          </p>
        </article>
      </div>
      <p v-if="lastUpdated" class="text-xs text-muted-foreground">
        Datos consultados: {{ formatearFechaHora(lastUpdated) }}
      </p>
    </template>
  </section>
</template>

<style scoped>
.capacity-meter {
  display: flex;
  height: 0.5rem;
  overflow: hidden;
  border-radius: 999px;
  background: #e6e9ee;
}

.capacity-meter span {
  height: 100%;
  transition: width 180ms ease;
}

.capacity-meter-normal {
  background: #17375a;
}
.capacity-meter-warning {
  background: #d99a16;
}
.capacity-meter-critical {
  background: #a32d38;
}
.capacity-meter-photos {
  background: #17375a;
}
.capacity-meter-backups {
  background: #7d9cc0;
}

.capacity-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1rem;
  margin: 0;
  color: var(--ru-ink-soft);
  font-size: 0.8rem;
}

.capacity-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.capacity-legend-item::before {
  content: '';
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 2px;
  background: #e6e9ee;
}

.capacity-legend-photos::before {
  background: #17375a;
}
.capacity-legend-backups::before {
  background: #7d9cc0;
}
</style>
