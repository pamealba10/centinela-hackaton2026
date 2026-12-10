import type { AccionSugerida, NivelRiesgo } from '@/types'

// Sugiere una acción preventiva según el nivel de riesgo calculado.
export function sugerirAcciones(nivel: NivelRiesgo): AccionSugerida[] {
  if (nivel === 'normal') return []
  if (nivel === 'alto') return [{ id: 'contactar-repartidor', titulo: 'Contactar al repartidor', descripcion: 'Confirmar ubicación y causa de la posible demora.', prioridad: 'alto', canal: 'llamada' }]
  return [{ id: 'aviso-preventivo', titulo: 'Enviar aviso preventivo', descripcion: 'Anticipar al destinatario un posible ajuste en la ventana.', prioridad: 'medio', canal: 'whatsapp' }]
}
