<script setup>
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FeedbackCenter from './components/FeedbackCenter.vue'
import { signOut, useAuth } from './lib/authStore'
const route = useRoute(), router = useRouter(), { profile, loading, isAdmin } = useAuth()
watch(profile, (value) => {
  if (!value && !loading.value && !route.meta.public) router.replace({ path: '/login', query: { redirect: route.fullPath } })
})
</script>
<template>
  <div v-if="loading" class="auth-loading">Validando sesión...</div>
  <router-view v-else-if="route.meta.public" />
  <div v-else class="app-shell">
    <header class="topbar">
      <div class="topbar-zone topbar-brand">
        <div class="brand-block">
          <img src="/brand-mark.svg" alt="Impulsa 360" class="brand-mark">
          <div class="brand-copy">
            <p class="brand-kicker">Plataforma Operativa</p>
            <p class="brand-title">Impulsa 360<span class="brand-dot">.</span></p>
            <p class="brand-subtitle">evolucionando</p>
          </div>
        </div>
      </div>
      <nav class="topbar-zone main-nav">
        <router-link to="/activaciones">Activaciones</router-link>
        <router-link to="/impulsadores">Impulsadores</router-link>
        <router-link to="/metricas">Métricas</router-link>
        <template v-if="isAdmin">
          <router-link to="/usuarios">Usuarios</router-link>
          <router-link to="/equipos">Equipos</router-link>
          <router-link to="/yolopago">Yolopago</router-link>
          <router-link to="/viajes">Viajes</router-link>
          <router-link to="/eventos" :class="{ 'router-link-active': route.path.startsWith('/eventos/') }">Eventos</router-link>
          <router-link to="/notificaciones">Notificaciones</router-link>
          <router-link to="/infraestructura">Infraestructura</router-link>
        </template>
      </nav>
      <div v-if="profile" class="topbar-zone session-user">
        <div class="session-copy"><span>{{ profile.nombre || profile.email }}</span><small>{{ profile.rol }}</small></div>
        <button class="boton" @click="signOut">Cerrar sesión</button>
      </div>
    </header>
    <main class="content-shell"><router-view /></main>
  </div>
  <FeedbackCenter />
</template>
