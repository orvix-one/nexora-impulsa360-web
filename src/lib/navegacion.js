// @ts-check

/** @typedef {{ to: string, texto: string, admin?: boolean }} Enlace */

/** @type {{ titulo: string, enlaces: Enlace[] }[]} */
export const NAVEGACION = [
  {
    titulo: 'Operación',
    enlaces: [
      { to: '/activaciones', texto: 'Activaciones' },
      { to: '/metricas', texto: 'Métricas' },
      { to: '/eventos', texto: 'Eventos', admin: true },
      { to: '/viajes', texto: 'Viajes', admin: true },
    ],
  },
  {
    titulo: 'Personas',
    enlaces: [
      { to: '/usuarios', texto: 'Usuarios', admin: true },
      { to: '/equipos', texto: 'Equipos', admin: true },
      { to: '/activadores', texto: 'Activadores' },
    ],
  },
  {
    titulo: 'Sistema',
    enlaces: [
      { to: '/yolopago', texto: 'Yolopago', admin: true },
      { to: '/notificaciones', texto: 'Notificaciones', admin: true },
      { to: '/infraestructura', texto: 'Infraestructura', admin: true },
    ],
  },
]

/** @param {boolean} esAdmin */
export function navegacionPara(esAdmin) {
  return NAVEGACION.map((grupo) => ({
    ...grupo,
    enlaces: grupo.enlaces.filter((enlace) => esAdmin || !enlace.admin),
  })).filter((grupo) => grupo.enlaces.length)
}

/**
 * @param {string} ruta Current path.
 * @param {string} destino
 */
export function enlaceActivo(ruta, destino) {
  return ruta === destino || ruta.startsWith(`${destino}/`)
}
