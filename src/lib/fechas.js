// @ts-check
const ZONA_BOLIVIA = 'America/La_Paz'

/** @param {Intl.DateTimeFormatOptions} opciones */
function crearFormato(opciones) {
  const formato = new Intl.DateTimeFormat('es-BO', { ...opciones, timeZone: ZONA_BOLIVIA })
  /** @param {string | number | Date | null | undefined} valor @returns {string} */
  return (valor) => {
    if (!valor) return '-'
    const fecha = new Date(valor)
    return Number.isNaN(fecha.getTime()) ? String(valor) : formato.format(fecha)
  }
}

export const formatearFechaHora = crearFormato({ dateStyle: 'short', timeStyle: 'short' })
export const formatearFechaHoraConSegundos = crearFormato({ dateStyle: 'short', timeStyle: 'medium' })
export const formatearHora = crearFormato({ hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
export const formatearDiaMes = crearFormato({ day: '2-digit', month: '2-digit' })
