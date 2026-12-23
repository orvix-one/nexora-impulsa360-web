# Expand/contract

Cosas que se dejaron de usar pero siguen en la BD porque builds instalados o código viejo pueden depender de ellas. Antes de quitar una, correr su búsqueda. Al hacerlo, borrar la fila (la historia queda en git).

La app no se actualiza sola. `APP_BUILD_MINIMO` (`server/versionApp.js`) bloquea con una pantalla de actualizar a los builds menores, pero solo desde el 94: el 93 y anteriores no la tienen. Antes de subirlo o de quitar algo, confirmar quién sigue en un build viejo: `activaciones.app_build` (null = 93 o anterior) y Play Console.

| Objeto | Reemplazo | Buscar | Quitar cuando |
|---|---|---|---|
| fotos sin prefijo `r2:` y bucket de Supabase | R2 | `rg "storage\.from\(" App.js lib`; objetos en `storage.objects` | `APP_BUILD_MINIMO` ≥ 94 (el 93 sube a Supabase si falla la URL firmada y lista el bucket en `App.js`), el portal ya no responde `fallback: 'supabase'` y el bucket está vacío |
| `activaciones.tipo_tienda`, `tipo_comercio`, `reactivacion_comercio`, `estado_sync`, `creado_en` | — | `rg "<columna>"` en app y web | `APP_BUILD_MINIMO` ≥ 94 (el 93 las envía en `lib/activationRecord.js`) y el portal deja de leerlas y escribirlas |
| `activaciones.base_activacion` | `activaciones.categoria` + `tipo_activacion` | `rg "base_activacion"` en app y web | `APP_BUILD_MINIMO` ≥ 94 (el 93 la escribe) y la edición del portal deja de escribirla (`activationEditing.js`) |
| `activadores.puede_activar` | rol `activador` en `activador_roles` | `rg "puede_activar"` en app y web | el build 92 (1.0.37) ya no está en campo |
| `activadores.rol` (rol principal) | `activador_roles` | `rg "rol legacy\|\.rol\b"` en app; `resolverRoles` (`server/usuarios/reglas.js`) en web; `rg "\.rol\b" supabase/migrations` (8 funciones SQL, entre ellas `equipos_del_usuario` y `puede_leer_foto_activacion_equipo`) | el build mínimo ya no lo suma a sus roles (el 93 y el 94 lo hacen en `App.js`), las funciones SQL leen `activador_roles` y el portal deja de escribirlo y de mostrarlo. Los permisos del portal ya no lo leen |
