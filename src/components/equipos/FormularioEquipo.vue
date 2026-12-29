<script setup>
import { ref } from 'vue'
import { validarEquipo } from '../../lib/equipos'
import { notifyWarning } from '../../lib/feedback'
import { Button } from '@/ui/button'
import { DialogFooter } from '@/ui/dialog'
import { Input } from '@/ui/input'
import { Label } from '@/ui/label'
import { NativeSelect } from '@/ui/native-select'

const props = defineProps({
  equipo: { type: Object, default: null },
  equipos: { type: Array, required: true },
  plazas: { type: Array, required: true },
  lideres: { type: Array, required: true },
  facturadores: { type: Array, default: () => [] },
  ocupado: { type: Boolean, default: false },
})
const emit = defineEmits(['cancelar', 'guardar'])

const form = ref(
  props.equipo
    ? {
        numero: props.equipo.numero,
        nombre: props.equipo.nombre,
        plaza_id: props.equipo.plaza_id ?? '',
        lider_id: props.equipo.lider_actual_id ?? '',
        facturador_id: props.equipo.facturador_id ?? '',
        activo: props.equipo.activo,
      }
    : { numero: '', plaza_id: '', lider_id: '' },
)

function enviar() {
  const aviso = validarEquipo(form.value, props.equipos, props.equipo?.id)
  if (aviso) notifyWarning(aviso)
  else emit('guardar', form.value)
}
</script>

<template>
  <form class="grid gap-4" novalidate @submit.prevent="enviar">
    <div class="grid gap-1.5">
      <Label for="equipo-numero">Número</Label>
      <Input id="equipo-numero" v-model.number="form.numero" type="number" min="1" step="1" />
    </div>
    <div class="grid gap-1.5">
      <Label for="equipo-plaza">Plaza</Label>
      <NativeSelect id="equipo-plaza" v-model="form.plaza_id">
        <option value="">Elegir plaza</option>
        <option v-for="item in plazas" :key="item.id" :value="item.id">{{ item.nombre }}</option>
      </NativeSelect>
    </div>
    <div class="grid gap-1.5">
      <Label for="equipo-lider">Líder</Label>
      <NativeSelect id="equipo-lider" v-model="form.lider_id">
        <option value="">Sin líder</option>
        <option v-for="item in lideres" :key="item.usuario_id" :value="item.usuario_id">
          {{ item.nombre }}
        </option>
      </NativeSelect>
    </div>
    <template v-if="equipo">
      <div class="grid gap-1.5">
        <Label for="equipo-facturador">Facturador</Label>
        <NativeSelect id="equipo-facturador" v-model="form.facturador_id">
          <option value="">Sin facturador</option>
          <option v-for="item in facturadores" :key="item.id" :value="item.id">
            {{ item.nombre }}
          </option>
        </NativeSelect>
      </div>
      <div class="grid gap-1.5">
        <Label for="equipo-estado">Estado</Label>
        <NativeSelect id="equipo-estado" v-model="form.activo">
          <option :value="true">Activo</option>
          <option :value="false">Inactivo</option>
        </NativeSelect>
      </div>
    </template>
    <DialogFooter>
      <Button type="button" variant="outline" @click="emit('cancelar')">Cancelar</Button>
      <Button type="submit" :disabled="ocupado">{{ equipo ? 'Guardar' : 'Crear equipo' }}</Button>
    </DialogFooter>
  </form>
</template>
