<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { signIn, useAuth } from '../lib/authStore'
import { Alert, AlertDescription } from '@/ui/alert'
import { Button } from '@/ui/button'
import { Card, CardContent } from '@/ui/card'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'

const email = ref(''),
  password = ref(''),
  errorMsg = ref(''),
  submitting = ref(false)
const router = useRouter(),
  route = useRoute(),
  { accessError } = useAuth()

async function submit() {
  submitting.value = true
  errorMsg.value = ''
  try {
    await signIn(email.value.trim(), password.value)
    await router.replace(
      typeof route.query.redirect === 'string' ? route.query.redirect : '/activaciones',
    )
  } catch (error) {
    errorMsg.value = error.message || 'No fue posible iniciar sesion.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="grid min-h-screen place-items-center bg-muted p-4">
    <Card class="w-full max-w-sm">
      <CardContent class="grid gap-5">
        <div class="grid gap-1">
          <p class="text-lg font-semibold tracking-tight">Nexora BTL</p>
          <p class="text-sm text-muted-foreground">
            Acceso para administradores y líderes activos.
          </p>
        </div>
        <form class="grid gap-4" @submit.prevent="submit">
          <div class="grid gap-1.5">
            <Label for="correo">Correo</Label>
            <Input id="correo" v-model="email" type="email" autocomplete="username" required />
          </div>
          <div class="grid gap-1.5">
            <Label for="clave">Contraseña</Label>
            <Input
              id="clave"
              v-model="password"
              type="password"
              autocomplete="current-password"
              required
            />
          </div>
          <Alert v-if="errorMsg || accessError" variant="destructive">
            <AlertDescription>{{ errorMsg || accessError }}</AlertDescription>
          </Alert>
          <Button type="submit" :disabled="submitting">
            {{ submitting ? 'Ingresando...' : 'Ingresar' }}
          </Button>
        </form>
      </CardContent>
    </Card>
  </main>
</template>
