import type { NivelRiesgo, ResultadoScore, Senal } from '@/types'

// Convierte el puntaje simulado en una categoría de riesgo legible por el equipo.
export function nivelDesdePuntaje(puntaje: number): NivelRiesgo {
  if (puntaje >= 70) return 'alto'
  if (puntaje >= 40) return 'medio'
  return 'normal'
}

// Consolida señales simuladas en un resultado compartido por las pantallas.
export function calcularScore(senales: Senal[], actualizadoEn = new Date().toISOString()): ResultadoScore {
  const puntaje = Math.max(0, Math.min(100, senales.reduce((total, senal) => total + senal.peso, 0)))
  return { puntaje, nivel: nivelDesdePuntaje(puntaje), senales, actualizadoEn }
}
