<script setup>
import { formatearFechaHora } from '../../lib/fechas'
import { EmptyState } from '@/ui/empty-state'

defineProps({
  detalle: { type: Object, required: true },
  liderNombre: { type: Function, required: true },
})
</script>

<template>
  <section class="grid gap-2">
    <h3 class="text-sm font-semibold">Integrantes</h3>
    <EmptyState v-if="!detalle.integrantes?.length">Sin integrantes.</EmptyState>
    <ul v-else class="grid gap-1 text-sm">
      <li v-for="item in detalle.integrantes" :key="item.usuario_id">
        {{ item.nombre }} <span class="text-muted-foreground">· {{ item.estado }}</span>
      </li>
    </ul>
  </section>
  <section class="grid gap-2">
    <h3 class="text-sm font-semibold">Historial de líderes</h3>
    <EmptyState v-if="!detalle.historial?.length">Sin historial.</EmptyState>
    <ul v-else class="grid gap-1 text-sm">
      <li v-for="item in detalle.historial" :key="item.id">
        {{ liderNombre(item.lider_id) }}
        <span class="text-muted-foreground">
          · {{ formatearFechaHora(item.inicio) }} a
          {{ item.fin ? formatearFechaHora(item.fin) : 'vigente' }}
        </span>
      </li>
    </ul>
  </section>
</template>
