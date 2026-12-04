// @ts-check
// Headers copied verbatim (trailing spaces included) from the visible columns of the bank's "Respuestas de formulario 1" sheet, except the first two, which separate activation day from sync time and replace the bank's own date column.
export const FORMATO_FECHA_HORA = 'm/d/yyyy h:mm:ss'
export const FORMATO_SOLO_FECHA = 'm/d/yyyy'

export const COLUMNAS_YOLOPAGO = [
  { clave: 'horaActivacion', header: 'Fecha de activación', width: 20, numFmt: FORMATO_FECHA_HORA },
  { clave: 'horaSincronizacion', header: 'Fecha de sincronización', width: 22, numFmt: FORMATO_FECHA_HORA },
  { clave: 'tipoActivacion', header: 'Tipo de Activación', width: 24 },
  { clave: 'tamanoTienda', header: 'Tamaño de la tienda', width: 20 },
  { clave: 'tipoTienda', header: 'Tipo de Activación Tienda de Barrio', width: 32 },
  { clave: 'tipoMercados', header: 'Tipo de Activación Mercados', width: 26 },
  { clave: 'tipoComercio', header: 'Tipo de Comercio', width: 20 },
  { clave: 'ciudad', header: 'Ciudad de la activación', width: 22 },
  { clave: 'zona', header: 'Zona Activacion Final', width: 22 },
  { clave: 'activador', header: 'Nombre Activador Final', width: 26 },
  { clave: 'nombres', header: 'Nombre (s)*', width: 24 },
  { clave: 'apellidos', header: 'Apellidos', width: 24 },
  { clave: 'cedula', header: 'Cédula de Identidad', width: 20 },
  { clave: 'telefono', header: 'Teléfono celular ', width: 20 },
  { clave: 'huboError', header: '¿Hubo algún error?', width: 18 },
  { clave: 'detalleError', header: 'Especifique que tipo de error ', width: 40 },
  { clave: 'fotografia', header: 'Fotografía', width: 34 },
  { clave: 'comprobanteCashIn', header: 'Comprobante Cash In', width: 34 },
  { clave: 'creditos', header: 'Creditos', width: 12 },
  { clave: 'remesas', header: 'Remesas', width: 12 },
]
