import { createRouter, createWebHistory } from 'vue-router'
import { initializeAuth, useAuth } from './lib/authStore'

const routes = [
  { path: '/login', component: () => import('./pages/LoginPage.vue'), meta: { public: true } },
  { path: '/', redirect: '/activaciones' },
  {
    path: '/activaciones',
    component: () => import('./pages/ActivacionesPage.vue'),
  },
  {
    path: '/activadores',
    component: () => import('./pages/ActivadoresPage.vue'),
  },
  { path: '/impulsadores', redirect: '/activadores' },
  {
    path: '/metricas',
    component: () => import('./pages/MetricasPage.vue'),
    children: [
      { path: '', redirect: (to) => ({ path: '/metricas/resumen', query: to.query }) },
      { path: 'resumen', component: () => import('./pages/metricas/ResumenTab.vue') },
      { path: 'equipos', component: () => import('./pages/metricas/EquiposTab.vue') },
      { path: 'campo', component: () => import('./pages/metricas/CampoTab.vue') },
      { path: 'eventos', component: () => import('./pages/metricas/EventosTab.vue') },
    ],
  },
  {
    path: '/usuarios',
    component: () => import('./pages/UsuariosPage.vue'),
    meta: { admin: true },
  },
  {
    path: '/equipos',
    component: () => import('./pages/EquiposPage.vue'),
    meta: { admin: true },
  },
  {
    path: '/yolopago',
    component: () => import('./pages/YolopagoPage.vue'),
    meta: { admin: true },
  },
  { path: '/plazas', redirect: '/yolopago' },
  {
    path: '/viajes',
    component: () => import('./pages/ViajesPage.vue'),
    meta: { admin: true },
  },
  {
    path: '/eventos',
    component: () => import('./pages/EventosPage.vue'),
    meta: { admin: true },
  },
  {
    path: '/eventos/:id',
    component: () => import('./pages/EventoPage.vue'),
    meta: { admin: true },
  },
  { path: '/lugares', redirect: { path: '/eventos', query: { pestana: 'lugares' } } },
  {
    path: '/notificaciones',
    component: () => import('./pages/NotificacionesPage.vue'),
    meta: { admin: true },
  },
  {
    path: '/infraestructura',
    component: () => import('./pages/InfraestructuraPage.vue'),
    meta: { admin: true },
  },
  { path: '/capacidad', redirect: '/infraestructura' },
]

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(async (to) => {
  await initializeAuth()
  const { profile, isAdmin } = useAuth()
  if (to.meta.public) return profile.value ? '/activaciones' : true
  if (!profile.value) return { path: '/login', query: { redirect: to.fullPath } }
  if (to.meta.admin && !isAdmin.value) return '/activaciones'
  return true
})
