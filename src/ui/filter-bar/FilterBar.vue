<script setup>
import { contarRegistros } from '../../../shared/text.js'

defineProps({ total: { type: Number, default: null } })
</script>

<template>
  <div class="grid gap-2">
    <div class="flex flex-wrap items-center gap-2"><slot /></div>
    <p v-if="total !== null" class="text-sm text-muted-foreground">{{ contarRegistros(total) }}</p>
  </div>
</template>
