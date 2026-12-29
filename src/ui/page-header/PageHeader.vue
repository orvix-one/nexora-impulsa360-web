<script setup>
import { ArrowLeft } from '@lucide/vue'

defineProps({
  titulo: { type: String, required: true },
  descripcion: { type: String, default: '' },
  volver: { type: Object, default: null },
})
</script>

<template>
  <header class="page-band flex flex-wrap items-center justify-between gap-3">
    <div class="min-w-0">
      <router-link
        v-if="volver"
        :to="volver.to"
        class="mb-1 inline-flex items-center gap-1 text-sm text-white/70 hover:text-white"
      >
        <ArrowLeft class="size-4" />{{ volver.texto }}
      </router-link>
      <h1 class="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">
        {{ titulo }}<slot name="estado" />
      </h1>
      <p v-if="descripcion" class="text-sm">{{ descripcion }}</p>
    </div>
    <div v-if="$slots.default" class="flex flex-wrap gap-2"><slot /></div>
  </header>
</template>
