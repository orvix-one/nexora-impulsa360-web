
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activaciones": {
                  Row: {
                    "apellidos_cliente": string | null,"base_activacion": string | null,"cash_in": boolean | null,"cash_out": boolean | null,"categoria": string,"ci_cliente": string | null,"ciudad_activacion": string | null,"comercio_fuera_mercado": boolean | null,"creado_en": string | null,"created_at": string,"creditos": boolean,"descargo_app": boolean | null,"descripcion_error": string | null,"dispositivo": string | null,"distancia_lugar_m": number | null,"distrito_gps": string | null,"email_cliente": string | null,"equipo_elegido_id": string | null,"equipo_id_registro": string | null,"equipo_nombre_registro": string | null,"equipo_numero_registro": number | null,"es_plaza_temporal": boolean,"es_reactivacion": boolean | null,"estado_sync": string | null,"evento_id": string | null,"facturador_id_registro": string | null,"facturador_nombre_registro": string | null,"fecha_activacion": string,"foto_cash_in": string | null,"foto_url": string | null,"hubo_error": boolean | null,"id": string,"impulsador": string | null,"latitud": number | null,"lider_id_registro": string | null,"lider_nombre_registro": string | null,"longitud": number | null,"lugar_id": string | null,"municipio_id": number | null,"nombres_cliente": string | null,"p2p": boolean | null,"plaza": string | null,"plaza_base_id_registro": string | null,"plaza_base_registro": string | null,"plaza_id_registro": string | null,"plaza_temporal": string | null,"precision_gps_m": number | null,"qr_fisico": boolean | null,"reactivacion_comercio": boolean | null,"region_gps": string | null,"registro": boolean | null,"remesas": boolean,"respaldo": boolean | null,"rubro_comercio": string | null,"rubro_comercio_otro": string | null,"tamano_tienda": string | null,"telefono_cliente": string | null,"tipo_activacion": string | null,"tipo_comercio": string | null,"tipo_error": string | null,"tipo_tienda": string | null,"usuario_id": string,"viaje_id": string | null,"zona_activacion": string | null,"zona_fuente": string | null,"zona_id": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "apellidos_cliente"?: string | null,"base_activacion"?: string | null,"cash_in"?: boolean | null,"cash_out"?: boolean | null,"categoria": string,"ci_cliente"?: string | null,"ciudad_activacion"?: string | null,"comercio_fuera_mercado"?: boolean | null,"creado_en"?: string | null,"created_at"?: string,"creditos"?: boolean,"descargo_app"?: boolean | null,"descripcion_error"?: string | null,"dispositivo"?: string | null,"distancia_lugar_m"?: number | null,"distrito_gps"?: string | null,"email_cliente"?: string | null,"equipo_elegido_id"?: string | null,"equipo_id_registro"?: string | null,"equipo_nombre_registro"?: string | null,"equipo_numero_registro"?: number | null,"es_plaza_temporal"?: boolean,"es_reactivacion"?: boolean | null,"estado_sync"?: string | null,"evento_id"?: string | null,"facturador_id_registro"?: string | null,"facturador_nombre_registro"?: string | null,"fecha_activacion": string,"foto_cash_in"?: string | null,"foto_url"?: string | null,"hubo_error"?: boolean | null,"id"?: string,"impulsador"?: string | null,"latitud"?: number | null,"lider_id_registro"?: string | null,"lider_nombre_registro"?: string | null,"longitud"?: number | null,"lugar_id"?: string | null,"municipio_id"?: number | null,"nombres_cliente"?: string | null,"p2p"?: boolean | null,"plaza"?: string | null,"plaza_base_id_registro"?: string | null,"plaza_base_registro"?: string | null,"plaza_id_registro"?: string | null,"plaza_temporal"?: string | null,"precision_gps_m"?: number | null,"qr_fisico"?: boolean | null,"reactivacion_comercio"?: boolean | null,"region_gps"?: string | null,"registro"?: boolean | null,"remesas"?: boolean,"respaldo"?: boolean | null,"rubro_comercio"?: string | null,"rubro_comercio_otro"?: string | null,"tamano_tienda"?: string | null,"telefono_cliente"?: string | null,"tipo_activacion"?: string | null,"tipo_comercio"?: string | null,"tipo_error"?: string | null,"tipo_tienda"?: string | null,"usuario_id": string,"viaje_id"?: string | null,"zona_activacion"?: string | null,"zona_fuente"?: string | null,"zona_id"?: number | null
                  }
                  Update: {
                    "apellidos_cliente"?: string | null,"base_activacion"?: string | null,"cash_in"?: boolean | null,"cash_out"?: boolean | null,"categoria"?: string,"ci_cliente"?: string | null,"ciudad_activacion"?: string | null,"comercio_fuera_mercado"?: boolean | null,"creado_en"?: string | null,"created_at"?: string,"creditos"?: boolean,"descargo_app"?: boolean | null,"descripcion_error"?: string | null,"dispositivo"?: string | null,"distancia_lugar_m"?: number | null,"distrito_gps"?: string | null,"email_cliente"?: string | null,"equipo_elegido_id"?: string | null,"equipo_id_registro"?: string | null,"equipo_nombre_registro"?: string | null,"equipo_numero_registro"?: number | null,"es_plaza_temporal"?: boolean,"es_reactivacion"?: boolean | null,"estado_sync"?: string | null,"evento_id"?: string | null,"facturador_id_registro"?: string | null,"facturador_nombre_registro"?: string | null,"fecha_activacion"?: string,"foto_cash_in"?: string | null,"foto_url"?: string | null,"hubo_error"?: boolean | null,"id"?: string,"impulsador"?: string | null,"latitud"?: number | null,"lider_id_registro"?: string | null,"lider_nombre_registro"?: string | null,"longitud"?: number | null,"lugar_id"?: string | null,"municipio_id"?: number | null,"nombres_cliente"?: string | null,"p2p"?: boolean | null,"plaza"?: string | null,"plaza_base_id_registro"?: string | null,"plaza_base_registro"?: string | null,"plaza_id_registro"?: string | null,"plaza_temporal"?: string | null,"precision_gps_m"?: number | null,"qr_fisico"?: boolean | null,"reactivacion_comercio"?: boolean | null,"region_gps"?: string | null,"registro"?: boolean | null,"remesas"?: boolean,"respaldo"?: boolean | null,"rubro_comercio"?: string | null,"rubro_comercio_otro"?: string | null,"tamano_tienda"?: string | null,"telefono_cliente"?: string | null,"tipo_activacion"?: string | null,"tipo_comercio"?: string | null,"tipo_error"?: string | null,"tipo_tienda"?: string | null,"usuario_id"?: string,"viaje_id"?: string | null,"zona_activacion"?: string | null,"zona_fuente"?: string | null,"zona_id"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activaciones_categoria_fkey"
      columns: ["categoria"]
isOneToOne: false
      referencedRelation: "categorias_activacion"
      referencedColumns: ["codigo"]
    },{
      foreignKeyName: "activaciones_equipo_elegido_id_fkey"
      columns: ["equipo_elegido_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_equipo_id_registro_fkey"
      columns: ["equipo_id_registro"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_facturador_id_registro_fkey"
      columns: ["facturador_id_registro"]
isOneToOne: false
      referencedRelation: "facturadores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_lider_id_registro_fkey"
      columns: ["lider_id_registro"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "activaciones_lugar_id_fkey"
      columns: ["lugar_id"]
isOneToOne: false
      referencedRelation: "lugares"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_plaza_base_id_registro_fkey"
      columns: ["plaza_base_id_registro"]
isOneToOne: false
      referencedRelation: "plazas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_plaza_id_registro_fkey"
      columns: ["plaza_id_registro"]
isOneToOne: false
      referencedRelation: "plazas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "activaciones_viaje_id_fkey"
      columns: ["viaje_id"]
isOneToOne: false
      referencedRelation: "viajes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activaciones_zona_id_fkey"
      columns: ["zona_id"]
isOneToOne: false
      referencedRelation: "zonas"
      referencedColumns: ["id"]
    }
                  ]
                },"activador_equipo_historial": {
                  Row: {
                    "activador_id": string,"autorizado_por": string | null,"created_at": string,"equipo_id": string,"fin": string | null,"id": string,"inicio": string,"motivo": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activador_id": string,"autorizado_por"?: string | null,"created_at"?: string,"equipo_id": string,"fin"?: string | null,"id"?: string,"inicio": string,"motivo"?: string | null
                  }
                  Update: {
                    "activador_id"?: string,"autorizado_por"?: string | null,"created_at"?: string,"equipo_id"?: string,"fin"?: string | null,"id"?: string,"inicio"?: string,"motivo"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activador_equipo_historial_activador_id_fkey"
      columns: ["activador_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "activador_equipo_historial_autorizado_por_perfil_fkey"
      columns: ["autorizado_por"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "activador_equipo_historial_equipo_id_fkey"
      columns: ["equipo_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id"]
    }
                  ]
                },"activador_roles": {
                  Row: {
                    "rol": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "rol": string,"usuario_id": string
                  }
                  Update: {
                    "rol"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activador_roles_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    }
                  ]
                },"activadores": {
                  Row: {
                    "auth_user_id": string | null,"email": string | null,"equipo_id": string | null,"estado": string,"inhabilitado_at": string | null,"lider_id": string | null,"motivo_inhabilitacion": string | null,"nombre": string,"organizacion_pendiente": boolean,"plaza": string | null,"plaza_base": string | null,"plaza_id": string | null,"puede_activar": boolean,"rol": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_user_id"?: string | null,"email"?: string | null,"equipo_id"?: string | null,"estado"?: string,"inhabilitado_at"?: string | null,"lider_id"?: string | null,"motivo_inhabilitacion"?: string | null,"nombre": string,"organizacion_pendiente"?: boolean,"plaza"?: string | null,"plaza_base"?: string | null,"plaza_id"?: string | null,"puede_activar"?: boolean,"rol"?: string,"usuario_id"?: string
                  }
                  Update: {
                    "auth_user_id"?: string | null,"email"?: string | null,"equipo_id"?: string | null,"estado"?: string,"inhabilitado_at"?: string | null,"lider_id"?: string | null,"motivo_inhabilitacion"?: string | null,"nombre"?: string,"organizacion_pendiente"?: boolean,"plaza"?: string | null,"plaza_base"?: string | null,"plaza_id"?: string | null,"puede_activar"?: boolean,"rol"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activadores_equipo_id_fkey"
      columns: ["equipo_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activadores_lider_id_fkey"
      columns: ["lider_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "activadores_plaza_id_fkey"
      columns: ["plaza_id"]
isOneToOne: false
      referencedRelation: "plazas"
      referencedColumns: ["id"]
    }
                  ]
                },"categorias_activacion": {
                  Row: {
                    "codigo": string,"etiqueta": string
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"etiqueta": string
                  }
                  Update: {
                    "codigo"?: string,"etiqueta"?: string
                  }
                  Relationships: [
                    
                  ]
                },"departamentos": {
                  Row: {
                    "codigo_ine": string,"id": number,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo_ine": string,"id": number,"nombre": string
                  }
                  Update: {
                    "codigo_ine"?: string,"id"?: number,"nombre"?: string
                  }
                  Relationships: [
                    
                  ]
                },"equipo_lider_historial": {
                  Row: {
                    "autorizado_por": string | null,"created_at": string,"equipo_id": string,"fin": string | null,"id": string,"inicio": string,"lider_id": string,"motivo": string | null,"plaza_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autorizado_por"?: string | null,"created_at"?: string,"equipo_id": string,"fin"?: string | null,"id"?: string,"inicio": string,"lider_id": string,"motivo"?: string | null,"plaza_id": string
                  }
                  Update: {
                    "autorizado_por"?: string | null,"created_at"?: string,"equipo_id"?: string,"fin"?: string | null,"id"?: string,"inicio"?: string,"lider_id"?: string,"motivo"?: string | null,"plaza_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipo_lider_historial_autorizado_por_perfil_fkey"
      columns: ["autorizado_por"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "equipo_lider_historial_equipo_id_fkey"
      columns: ["equipo_id"]
isOneToOne: false
      referencedRelation: "equipos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipo_lider_historial_lider_id_fkey"
      columns: ["lider_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "equipo_lider_historial_plaza_id_fkey"
      columns: ["plaza_id"]
isOneToOne: false
      referencedRelation: "plazas"
      referencedColumns: ["id"]
    }
                  ]
                },"equipos": {
                  Row: {
                    "activo": boolean,"created_at": string,"facturador_id": string | null,"id": string,"lider_actual_id": string | null,"nombre": string,"numero": number,"plaza_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"created_at"?: string,"facturador_id"?: string | null,"id"?: string,"lider_actual_id"?: string | null,"nombre": string,"numero"?: number,"plaza_id": string
                  }
                  Update: {
                    "activo"?: boolean,"created_at"?: string,"facturador_id"?: string | null,"id"?: string,"lider_actual_id"?: string | null,"nombre"?: string,"numero"?: number,"plaza_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "equipos_facturador_id_fkey"
      columns: ["facturador_id"]
isOneToOne: false
      referencedRelation: "facturadores"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "equipos_lider_actual_id_fkey"
      columns: ["lider_actual_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "equipos_plaza_id_fkey"
      columns: ["plaza_id"]
isOneToOne: false
      referencedRelation: "plazas"
      referencedColumns: ["id"]
    }
                  ]
                },"evento_activadores": {
                  Row: {
                    "activador_id": string,"agregado_por": string | null,"created_at": string,"evento_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activador_id": string,"agregado_por"?: string | null,"created_at"?: string,"evento_id": string
                  }
                  Update: {
                    "activador_id"?: string,"agregado_por"?: string | null,"created_at"?: string,"evento_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evento_activadores_activador_id_fkey"
      columns: ["activador_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "evento_activadores_agregado_por_fkey"
      columns: ["agregado_por"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "evento_activadores_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    }
                  ]
                },"eventos": {
                  Row: {
                    "cancelado_at": string | null,"creado_por": string | null,"created_at": string,"fin": string | null,"id": string,"inicio": string,"lugar_id": string | null,"nombre": string,"radio_m": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelado_at"?: string | null,"creado_por"?: string | null,"created_at"?: string,"fin"?: string | null,"id"?: string,"inicio": string,"lugar_id"?: string | null,"nombre": string,"radio_m"?: number | null
                  }
                  Update: {
                    "cancelado_at"?: string | null,"creado_por"?: string | null,"created_at"?: string,"fin"?: string | null,"id"?: string,"inicio"?: string,"lugar_id"?: string | null,"nombre"?: string,"radio_m"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "eventos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "eventos_lugar_id_fkey"
      columns: ["lugar_id"]
isOneToOne: false
      referencedRelation: "lugares"
      referencedColumns: ["id"]
    }
                  ]
                },"facturadores": {
                  Row: {
                    "activo": boolean,"codigo": string,"created_at": string,"id": string,"nombre": string,"usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"codigo": string,"created_at"?: string,"id"?: string,"nombre": string,"usuario_id"?: string | null
                  }
                  Update: {
                    "activo"?: boolean,"codigo"?: string,"created_at"?: string,"id"?: string,"nombre"?: string,"usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "facturadores_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    }
                  ]
                },"lugares": {
                  Row: {
                    "activo": boolean,"creado_por": string | null,"created_at": string,"id": string,"latitud": number,"longitud": number,"municipio_id": number | null,"nombre": string,"radio_m": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"creado_por"?: string | null,"created_at"?: string,"id"?: string,"latitud": number,"longitud": number,"municipio_id"?: number | null,"nombre": string,"radio_m"?: number
                  }
                  Update: {
                    "activo"?: boolean,"creado_por"?: string | null,"created_at"?: string,"id"?: string,"latitud"?: number,"longitud"?: number,"municipio_id"?: number | null,"nombre"?: string,"radio_m"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lugares_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "lugares_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"municipios": {
                  Row: {
                    "codigo_ine": string,"geom": unknown,"id": number,"nombre": string,"nombre_comun": string | null,"provincia_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo_ine": string,"geom": unknown,"id"?: never,"nombre": string,"nombre_comun"?: string | null,"provincia_id": number
                  }
                  Update: {
                    "codigo_ine"?: string,"geom"?: unknown,"id"?: never,"nombre"?: string,"nombre_comun"?: string | null,"provincia_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "municipios_provincia_id_fkey"
      columns: ["provincia_id"]
isOneToOne: false
      referencedRelation: "provincias"
      referencedColumns: ["id"]
    }
                  ]
                },"notificaciones": {
                  Row: {
                    "alcance": string,"creado_por": string,"created_at": string,"destinatarios_total": number | null,"id": string,"mensaje": string,"rol_objetivo": string | null,"tipo_audiencia": string,"titulo": string,"usuario_objetivo_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alcance": string,"creado_por": string,"created_at"?: string,"destinatarios_total"?: number | null,"id"?: string,"mensaje": string,"rol_objetivo"?: string | null,"tipo_audiencia"?: string,"titulo": string,"usuario_objetivo_id"?: string | null
                  }
                  Update: {
                    "alcance"?: string,"creado_por"?: string,"created_at"?: string,"destinatarios_total"?: number | null,"id"?: string,"mensaje"?: string,"rol_objetivo"?: string | null,"tipo_audiencia"?: string,"titulo"?: string,"usuario_objetivo_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificaciones_usuario_objetivo_id_fkey"
      columns: ["usuario_objetivo_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    }
                  ]
                },"notificaciones_destinatarios": {
                  Row: {
                    "enviada_at": string,"id": string,"leida_at": string | null,"notificacion_id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enviada_at"?: string,"id"?: string,"leida_at"?: string | null,"notificacion_id": string,"usuario_id": string
                  }
                  Update: {
                    "enviada_at"?: string,"id"?: string,"leida_at"?: string | null,"notificacion_id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificaciones_destinatarios_notificacion_id_fkey"
      columns: ["notificacion_id"]
isOneToOne: false
      referencedRelation: "notificaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificaciones_destinatarios_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    }
                  ]
                },"plaza_municipios": {
                  Row: {
                    "municipio_id": number,"plaza_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "municipio_id": number,"plaza_id": string
                  }
                  Update: {
                    "municipio_id"?: number,"plaza_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plaza_municipios_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: true
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plaza_municipios_plaza_id_fkey"
      columns: ["plaza_id"]
isOneToOne: false
      referencedRelation: "plazas"
      referencedColumns: ["id"]
    }
                  ]
                },"plazas": {
                  Row: {
                    "activa": boolean,"created_at": string,"id": string,"nombre": string,"nombre_normalizado": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"created_at"?: string,"id"?: string,"nombre": string,"nombre_normalizado": string
                  }
                  Update: {
                    "activa"?: boolean,"created_at"?: string,"id"?: string,"nombre"?: string,"nombre_normalizado"?: string
                  }
                  Relationships: [
                    
                  ]
                },"provincias": {
                  Row: {
                    "codigo_ine": string,"departamento_id": number,"id": number,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo_ine": string,"departamento_id": number,"id"?: never,"nombre": string
                  }
                  Update: {
                    "codigo_ine"?: string,"departamento_id"?: number,"id"?: never,"nombre"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provincias_departamento_id_fkey"
      columns: ["departamento_id"]
isOneToOne: false
      referencedRelation: "departamentos"
      referencedColumns: ["id"]
    }
                  ]
                },"viajes": {
                  Row: {
                    "activador_id": string,"cancelado_at": string | null,"creado_por": string | null,"created_at": string,"fin": string,"id": string,"inicio": string,"municipio_id": number,"nota": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "activador_id": string,"cancelado_at"?: string | null,"creado_por"?: string | null,"created_at"?: string,"fin": string,"id"?: string,"inicio": string,"municipio_id": number,"nota"?: string | null
                  }
                  Update: {
                    "activador_id"?: string,"cancelado_at"?: string | null,"creado_por"?: string | null,"created_at"?: string,"fin"?: string,"id"?: string,"inicio"?: string,"municipio_id"?: number,"nota"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "viajes_activador_id_fkey"
      columns: ["activador_id"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "viajes_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "activadores"
      referencedColumns: ["usuario_id"]
    },{
      foreignKeyName: "viajes_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                },"zonas": {
                  Row: {
                    "activa": boolean,"created_at": string,"fuente": string,"id": number,"latitud": number,"longitud": number,"municipio_id": number,"municipio_nombre": string,"nombre": string,"nombre_normalizado": string,"osm_ref": string | null,"punto": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"created_at"?: string,"fuente": string,"id"?: never,"latitud": number,"longitud": number,"municipio_id": number,"municipio_nombre": string,"nombre": string,"nombre_normalizado": string,"osm_ref"?: string | null,"punto"?: never
                  }
                  Update: {
                    "activa"?: boolean,"created_at"?: string,"fuente"?: string,"id"?: never,"latitud"?: number,"longitud"?: number,"municipio_id"?: number,"municipio_nombre"?: string,"nombre"?: string,"nombre_normalizado"?: string,"osm_ref"?: string | null,"punto"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "zonas_municipio_id_fkey"
      columns: ["municipio_id"]
isOneToOne: false
      referencedRelation: "municipios"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "actualizar_equipo_organizacion":
{ Args: { "p_activo": boolean,"p_equipo_id": string,"p_facturador_id": string,"p_inicio"?: string,"p_lider_id": string,"p_motivo"?: string,"p_nombre": string,"p_numero": number,"p_plaza_id": string }; Returns: undefined
                           },
"asignar_activador_equipo":
{ Args: { "p_activador_id": string,"p_equipo_id": string,"p_inicio"?: string,"p_motivo"?: string }; Returns: undefined
                           },
"asignar_equipos_activador":
{ Args: { "p_activador_id": string,"p_equipo_ids": (string)[],"p_inicio"?: string,"p_motivo"?: string }; Returns: undefined
                           },
"asignar_equipos_lider":
{ Args: { "p_equipo_ids": (string)[],"p_inicio"?: string,"p_lider_id": string,"p_motivo"?: string }; Returns: undefined
                           },
"asignar_lider_equipo":
{ Args: { "p_equipo_id": string,"p_inicio"?: string,"p_lider_id": string,"p_motivo"?: string }; Returns: undefined
                           },
"control_activaciones_detalle":
{ Args: { "p_activador_id": string,"p_desde"?: string,"p_equipo_id": string,"p_hasta"?: string }; Returns: {
              "apellidos_cliente": string,"created_at": string,"equipo_id_registro": string,"equipo_numero_registro": number,"fecha_activacion": string,"foto_cash_in": string,"foto_url": string,"id": string,"lider_id_registro": string,"lider_nombre_registro": string,"nombres_cliente": string,"plaza": string,"tipo_activacion": string,"usuario_id": string
            }[]
                           },
"control_activadores_jerarquia":
{ Args: { "p_desde"?: string,"p_hasta"?: string }; Returns: {
              "activador_id": string,"activador_nombre": string,"equipo_id": string,"equipo_nombre": string,"equipo_numero": number,"hoy": number,"lider_id": string,"lider_nombre": string,"mes": number,"semana": number,"total": number
            }[]
                           },
"convertir_municipio_en_plaza":
{ Args: { "p_municipio_id": number }; Returns: Json
                           },
"equipos_del_usuario":
{ Args: Record<PropertyKey, never>; Returns: {
              "equipo_id": string,"es_activador": boolean,"es_lider": boolean,"es_principal": boolean,"nombre": string,"numero": number,"plaza": string
            }[]
                           },
"get_database_size_bytes":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"get_storage_usage_bytes":
{ Args: { "p_bucket": string }; Returns: {
              "total_bytes": number,"total_objects": number
            }[]
                           },
"listar_fotos_para_archivar":
{ Args: { "p_antes": string,"p_bucket": string,"p_limite": number }; Returns: {
              "activacion_id": string,"campo": string,"name": string,"size": number
            }[]
                           },
"municipio_en_punto":
{ Args: { "p_latitud": number,"p_longitud": number }; Returns: number
                           },
"normalizar_zona":
{ Args: { "p_nombre": string }; Returns: string
                           },
"promover_zona":
{ Args: { "p_activacion_id": string }; Returns: undefined
                           },
"puede_leer_foto_activacion_equipo":
{ Args: { "p_nombre": string }; Returns: boolean
                           },
"unaccent":
{ Args: { "": string }; Returns: string
                           },
"validar_elegibilidad_reactivacion":
{ Args: { "p_ci"?: string,"p_fecha_referencia"?: string,"p_registro_id"?: string,"p_telefono"?: string,"p_tipo_activacion"?: string }; Returns: {
              "eligible": boolean,"previous_activation_date": string,"reason": string
            }[]
                           },
"zona_sugerida":
{ Args: { "p_latitud": number,"p_longitud": number }; Returns: {
              "cierta": boolean,"distancia_m": number,"zona_id": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
