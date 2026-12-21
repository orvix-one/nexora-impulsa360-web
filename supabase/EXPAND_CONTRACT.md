# Expand/contract

Cosas que se dejaron de usar pero siguen en la BD porque builds instalados o código viejo pueden depender de ellas. Antes de quitar una, correr su búsqueda. Al hacerlo, borrar la fila (la historia queda en git).

La app no se actualiza sola: "versión mínima" significa que ya no queda en campo un build que la use.

| Objeto | Reemplazo | Buscar | Quitar cuando |
|---|---|---|---|
| fotos sin prefijo `r2:` y bucket de Supabase | R2 | `rg "storage\.from\(" App.js lib`; objetos en `storage.objects` | el build mínimo ya no sube ni lista en Supabase (el 93 todavía lo hace en `App.js` y `lib/upload.js`), el portal ya no responde `fallback: 'supabase'` y el bucket está vacío |
| `activaciones.tipo_tienda`, `tipo_comercio`, `reactivacion_comercio`, `estado_sync`, `creado_en` | — | `rg "<columna>"` en app y web | el build mínimo ya no las envía ni lee (el 93 todavía las envía en `lib/activationRecord.js`) |
| `activaciones.base_activacion` | `activaciones.categoria` | `rg "base_activacion"` en app y web | el build mínimo ya no la envía (el 93 la escribe en `lib/activationRecord.js`) |
| `activaciones.es_plaza_temporal`, `plaza_temporal` | `viaje_id`, `evento_id` | `rg "plaza_temporal"` en la app | el build mínimo ya no las envía ni muestra (el 93 las manda con valor por defecto en `FormularioActivacion.js`) |
| `activadores.puede_activar` | rol `activador` en `activador_roles` | `rg "puede_activar"` en app y web | el build 92 (1.0.37) ya no está en campo |
| `activadores.rol` (rol principal) | `activador_roles` | `rg "rol legacy\|\.rol\b"` en app; `buildPortalUser` y `resolveUserRoles` en web | el build mínimo ya no lo suma a sus roles (el 93 lo hace en `App.js`) y el portal deja de escribirlo y leerlo |
