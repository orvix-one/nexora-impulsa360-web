<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  Bell,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  CreditCard,
  LogOut,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Server,
  User,
  Users,
} from '@lucide/vue'
import { signOut, useAuth } from '../lib/authStore'
import { enlaceActivo, navegacionPara } from '../lib/navegacion'
import { Button } from '@/ui/button'

defineProps({
  colapsado: { type: Boolean, default: false },
  colapsable: { type: Boolean, default: false },
})
defineEmits(['alternar'])

const ICONOS = {
  '/activaciones': ClipboardList,
  '/metricas': ChartColumn,
  '/eventos': CalendarDays,
  '/viajes': Plane,
  '/usuarios': User,
  '/equipos': Users,
  '/activadores': Megaphone,
  '/yolopago': CreditCard,
  '/notificaciones': Bell,
  '/infraestructura': Server,
}

const route = useRoute()
const { profile, isAdmin } = useAuth()
const grupos = computed(() => navegacionPara(isAdmin.value))
</script>

<template>
  <div class="flex h-full flex-col overflow-y-auto py-4" :class="colapsado ? 'px-2' : 'px-3'">
    <div class="flex items-center gap-2 pb-2" :class="colapsado ? 'flex-col' : 'px-2'">
      <p v-if="!colapsado" class="flex-1 text-base font-semibold tracking-tight">Nexora BTL</p>
      <Button
        v-if="colapsable"
        variant="ghost"
        size="icon-sm"
        :aria-label="colapsado ? 'Expandir menú' : 'Contraer menú'"
        :title="colapsado ? 'Expandir menú' : 'Contraer menú'"
        :aria-expanded="!colapsado"
        @click="$emit('alternar')"
      >
        <PanelLeftOpen v-if="colapsado" />
        <PanelLeftClose v-else />
      </Button>
    </div>
    <nav class="flex-1">
      <div v-for="grupo in grupos" :key="grupo.titulo">
        <div v-if="colapsado" class="my-2 border-t" />
        <p v-else class="px-2 pt-4 pb-1 text-xs text-muted-foreground">{{ grupo.titulo }}</p>
        <router-link
          v-for="enlace in grupo.enlaces"
          :key="enlace.to"
          :to="enlace.to"
          class="flex items-center gap-2 rounded-md py-1.5 text-sm font-medium"
          :class="[
            colapsado ? 'justify-center' : 'px-2',
            enlaceActivo(route.path, enlace.to)
              ? 'bg-primary text-primary-foreground'
              : 'text-foreground/80 hover:bg-accent',
          ]"
          :aria-label="enlace.texto"
          :title="colapsado ? enlace.texto : undefined"
        >
          <component :is="ICONOS[enlace.to]" class="size-4 shrink-0" />
          <span v-if="!colapsado">{{ enlace.texto }}</span>
        </router-link>
      </div>
    </nav>
    <div
      v-if="profile"
      class="mt-4 flex items-center gap-2 border-t pt-3"
      :class="colapsado ? 'justify-center' : 'px-2'"
    >
      <div v-if="!colapsado" class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium">{{ profile.nombre || profile.email }}</p>
        <p class="text-xs text-muted-foreground first-letter:uppercase">{{ profile.rol }}</p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
        @click="signOut"
      >
        <LogOut />
      </Button>
    </div>
  </div>
</template>
