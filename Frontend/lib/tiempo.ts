// Formatea una fecha para que el equipo lea rápidamente cuándo ocurrió un evento.
export function formatearHora(fecha: string, locale = 'es-MX'): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(fecha))
}

// Devuelve el tiempo transcurrido en minutos, evitando resultados negativos.
export function minutosTranscurridos(fecha: string, ahora = Date.now()): number {
  return Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 60_000))
}
