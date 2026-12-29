<script setup>
import { ChevronRight, MoreHorizontal } from '@lucide/vue'
import { Button } from '@/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/dropdown-menu'

defineProps({
  nombre: { type: String, required: true },
  detalle: { type: Function, default: null },
  acciones: { type: Array, default: () => [] },
})
</script>

<template>
  <div class="flex items-center justify-end gap-1">
    <Button
      v-if="detalle"
      variant="outline"
      size="sm"
      class="max-sm:size-8 max-sm:px-0"
      :aria-label="`Ver detalle de ${nombre}`"
      @click="detalle()"
    >
      <span class="max-sm:hidden">Ver detalle</span>
      <ChevronRight class="sm:hidden" />
    </Button>
    <DropdownMenu v-if="acciones.length">
      <DropdownMenuTrigger as-child>
        <Button variant="ghost" size="icon-sm" :aria-label="`Acciones de ${nombre}`">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <template v-for="(accion, indice) in acciones" :key="accion.texto">
          <DropdownMenuSeparator v-if="accion.destructiva && indice" />
          <DropdownMenuItem
            :variant="accion.destructiva ? 'destructive' : 'default'"
            :disabled="accion.deshabilitada"
            @select="accion.ejecutar()"
          >
            {{ accion.texto }}
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
