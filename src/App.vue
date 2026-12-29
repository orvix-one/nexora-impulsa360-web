<script setup>
import { nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Menu } from '@lucide/vue'
import { useLocalStorage } from '@vueuse/core'
import AppNav from './components/AppNav.vue'
import FeedbackCenter from './components/FeedbackCenter.vue'
import { useAuth } from './lib/authStore'
import { Button } from '@/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/ui/sheet'

const route = useRoute(),
  router = useRouter(),
  { profile, loading } = useAuth()
const menuAbierto = ref(false)
const menuColapsado = useLocalStorage('menu-colapsado', false)

async function alternarMenu() {
  menuColapsado.value = !menuColapsado.value
  await nextTick()
  window.dispatchEvent(new Event('resize'))
}

watch(profile, (value) => {
  if (!value && !loading.value && !route.meta.public)
    router.replace({ path: '/login', query: { redirect: route.fullPath } })
})
watch(
  () => route.fullPath,
  () => (menuAbierto.value = false),
)
</script>

<template>
  <p v-if="loading" class="p-6 text-sm text-muted-foreground">Validando sesión...</p>
  <router-view v-else-if="route.meta.public" />
  <div
    v-else
    class="min-h-screen lg:grid"
    :class="
      menuColapsado ? 'lg:grid-cols-[3.5rem_minmax(0,1fr)]' : 'lg:grid-cols-[13rem_minmax(0,1fr)]'
    "
  >
    <aside class="sticky top-0 hidden h-screen border-r bg-muted lg:block">
      <AppNav :colapsado="menuColapsado" colapsable @alternar="alternarMenu" />
    </aside>
    <header
      class="sticky top-0 z-40 flex items-center gap-2 border-b bg-background px-3 py-2 lg:hidden"
    >
      <Button variant="ghost" size="icon" aria-label="Abrir menú" @click="menuAbierto = true">
        <Menu />
      </Button>
      <span class="font-semibold">Nexora BTL</span>
    </header>
    <Sheet v-model:open="menuAbierto">
      <SheetContent side="left" class="w-64 gap-0 bg-muted">
        <SheetTitle class="sr-only">Menú</SheetTitle>
        <SheetDescription class="sr-only">Secciones del portal</SheetDescription>
        <AppNav />
      </SheetContent>
    </Sheet>
    <main class="min-w-0 p-4 lg:p-6"><router-view /></main>
  </div>
  <FeedbackCenter />
</template>
