// Contratos compartidos por todas las áreas del equipo Centinela Traxion.

/** Nivel de prioridad calculado para un envío. */
export type NivelRiesgo = 'alto' | 'medio' | 'normal'

/** Registro individual recibido durante el rastreo del envío. */
export interface EventoRastreo {
  id: string
  fecha: string
  tipo: string
  descripcion: string
  latitud?: number
  longitud?: number
}

/** Persona responsable de entregar un envío. */
export interface Repartidor {
  id: string
  nombre: string
  telefono: string
  zonaId: string
  disponibilidad: 'disponible' | 'en_ruta' | 'pausa'
}

/** Área operativa donde se realizan las entregas. */
export interface Zona {
  id: string
  nombre: string
  ciudad: string
  nivelCongestion: NivelRiesgo
}

/** Señal observable que puede elevar el riesgo de una entrega. */
export interface Senal {
  tipo: string
  descripcion: string
  peso: number
  detectadaEn: string
}

/** Resultado de evaluar las señales de un envío. */
export interface ResultadoScore {
  puntaje: number
  nivel: NivelRiesgo
  senales: Senal[]
  actualizadoEn: string
}

/** Próximo paso preventivo recomendado para un envío. */
export interface AccionSugerida {
  id: string
  titulo: string
  descripcion: string
  prioridad: NivelRiesgo
  canal: 'llamada' | 'whatsapp' | 'coordinador'
  estado?: string
}

/** Información consolidada de una entrega de última milla. */
export interface Envio {
  id: string
  destinatario: string
  vendedor?: string
  telefonoDestinatario?: string
  direccion: string
  zonaId: string
  repartidorId: string
  estado: 'en_camino' | 'en_riesgo' | 'entregado' | 'pendiente'
  ventanaEntrega: string
  eventos: EventoRastreo[]
  resultadoScore: ResultadoScore
  accionesSugeridas: AccionSugerida[]
}
