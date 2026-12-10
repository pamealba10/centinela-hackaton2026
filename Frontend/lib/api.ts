import type { AccionSugerida, Envio, EventoRastreo, NivelRiesgo } from '@/types'

const localApiUrl = 'http://127.0.0.1:8000'
const productionApiUrl = 'https://centinela-hackapi.onrender.com'

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === 'production' ? productionApiUrl : localApiUrl)

export interface CoordinatorStop {
  id: string
  recipient_name: string
  lat: number
  lng: number
  score: number
  level: NivelRiesgo
  top_reason: string | null
}

export interface CoordinatorCourier {
  id: string
  name: string
  zone_id: string
  capacity: number
  load: number
  utilization: number
  suggested_reassign_to: string | null
  at_risk_stops: CoordinatorStop[]
}

export interface CoordinatorZone {
  id: string
  name: string
  lat: number
  lng: number
  incident_rate: number
  proof_required: boolean
}

export interface CoordinatorRoutes {
  couriers: CoordinatorCourier[]
  unassigned: CoordinatorStop[]
  zones: CoordinatorZone[]
}

export interface ApiMessage {
  id: number
  shipment_id: string
  ts: string
  direction: 'out' | 'in'
  party: 'recipient' | 'seller'
  text: string
  buttons: string[]
  action: string | null
  source: 'template' | 'llm'
  resolved: boolean
}

export interface SupportCase {
  id: string
  shipment_id: string
  reason: string
  summary: string
  summary_source: 'template' | 'llm'
  status: 'abierto' | 'disputa' | 'resuelto'
  created_at: string
  score: number
  level: NivelRiesgo
  recipient_name: string
  seller: string
  signals: string[]
  notes: SupportNote[]
}

export interface SupportNote {
  author: string
  text: string
  created_at: string
}

interface ShipmentRow {
  id: string
  seller: string
  recipient_name: string
  zone_id: string
  courier_id: string | null
  promised_at: string
  score: number
  level: NivelRiesgo
  top_reason: string | null
}

interface ShipmentDetail {
  now: string
  shipment: {
    id: string
    seller: string
    recipient_name: string
    recipient_phone: string
    address: string
    zone_id: string
    lat: number
    lng: number
    courier_id: string | null
    promised_at: string
    events: Array<{
      type: string
      ts: string
      meta: Record<string, unknown>
    }>
  }
  risk: {
    score: number
    level: NivelRiesgo
    signals: Array<{
      code: string
      points: number
      reason: string
    }>
  }
  suggested_actions: Array<{
    code: string
    label: string
    description: string
    actor: string
    status: string
  }>
}

function formatWindow(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Sin ventana definida'
  return date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
}

function mapRow(row: ShipmentRow): Envio {
  return {
    id: row.id,
    destinatario: row.recipient_name,
    direccion: `${row.zone_id} · ${row.seller}`,
    zonaId: row.zone_id,
    repartidorId: row.courier_id ?? '',
    estado: row.level === 'alto'
      ? 'en_riesgo'
      : row.level === 'medio'
        ? 'en_camino'
        : 'entregado',
    ventanaEntrega: formatWindow(row.promised_at),
    eventos: [],
    resultadoScore: {
      puntaje: row.score,
      nivel: row.level,
      senales: row.top_reason
        ? [{
            tipo: 'API',
            descripcion: row.top_reason,
            peso: row.score,
            detectadaEn: new Date().toISOString(),
          }]
        : [],
      actualizadoEn: new Date().toISOString(),
    },
    accionesSugeridas: [],
  }
}

export async function getShipments(): Promise<Envio[] | null> {
  try {
    const response = await fetch(`${API_URL}/shipments`, { cache: 'no-store' })
    if (!response.ok) return null
    const rows = await response.json() as ShipmentRow[]
    return rows.map(mapRow)
  } catch {
    return null
  }
}

export async function getShipment(id: string): Promise<Envio | null> {
  try {
    const response = await fetch(`${API_URL}/shipments/${encodeURIComponent(id)}`, { cache: 'no-store' })
    if (!response.ok) return null
    const detail = await response.json() as ShipmentDetail

    const eventos: EventoRastreo[] = detail.shipment.events.map((event, index) => ({
      id: `${detail.shipment.id}-${index}`,
      fecha: event.ts,
      tipo: event.type,
      descripcion: typeof event.meta?.reason === 'string'
        ? event.meta.reason
        : event.type,
      latitud: typeof event.meta?.lat === 'number' ? event.meta.lat : detail.shipment.lat,
      longitud: typeof event.meta?.lng === 'number' ? event.meta.lng : detail.shipment.lng,
    }))

    const acciones: AccionSugerida[] = detail.suggested_actions.map((action) => ({
      id: action.code,
      titulo: action.label,
      descripcion: action.description,
      prioridad: detail.risk.level,
      canal: action.actor === 'coordinador' ? 'coordinador' : 'whatsapp',
      estado: action.status,
    }))

    return {
      id: detail.shipment.id,
      destinatario: detail.shipment.recipient_name,
      vendedor: detail.shipment.seller,
      telefonoDestinatario: detail.shipment.recipient_phone,
      direccion: detail.shipment.address,
      zonaId: detail.shipment.zone_id,
      repartidorId: detail.shipment.courier_id ?? '',
      estado: detail.risk.level === 'alto'
        ? 'en_riesgo'
        : detail.risk.level === 'medio'
          ? 'en_camino'
          : 'entregado',
      ventanaEntrega: formatWindow(detail.shipment.promised_at),
      eventos,
      resultadoScore: {
        puntaje: detail.risk.score,
        nivel: detail.risk.level,
        senales: detail.risk.signals.map((signal) => ({
          tipo: signal.code,
          descripcion: signal.reason,
          peso: signal.points,
          detectadaEn: detail.now,
        })),
        actualizadoEn: detail.now,
      },
      accionesSugeridas: acciones,
    }
  } catch {
    return null
  }
}

export async function getCoordinatorRoutes(): Promise<CoordinatorRoutes | null> {
  try {
    const response = await fetch(`${API_URL}/coordinator/routes`, { cache: 'no-store' })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

export async function reassignShipment(shipmentId: string, courierId: string) {
  const response = await fetch(`${API_URL}/coordinator/reassign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ shipment_id: shipmentId, courier_id: courierId }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo reasignar el envío.' }))
    throw new Error(error.detail ?? 'No se pudo reasignar el envío.')
  }
  return response.json()
}

export async function executeShipmentAction(shipmentId: string, action: string) {
  const response = await fetch(
    `${API_URL}/shipments/${encodeURIComponent(shipmentId)}/actions/${encodeURIComponent(action)}/execute`,
    { method: 'POST' },
  )
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo ejecutar la acción.' }))
    throw new Error(error.detail ?? 'No se pudo ejecutar la acción.')
  }
  return response.json()
}

export async function getShipmentMessages(shipmentId: string): Promise<ApiMessage[]> {
  try {
    const response = await fetch(`${API_URL}/shipments/${encodeURIComponent(shipmentId)}/messages`, {
      cache: 'no-store',
    })
    if (!response.ok) return []
    return response.json()
  } catch {
    return []
  }
}

export async function sendShipmentMessage(shipmentId: string, text: string): Promise<ApiMessage> {
  const response = await fetch(`${API_URL}/shipments/${encodeURIComponent(shipmentId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo enviar el mensaje.' }))
    throw new Error(error.detail ?? 'No se pudo enviar el mensaje.')
  }
  return response.json()
}

export async function replyToShipment(shipmentId: string, option: string) {
  const response = await fetch(`${API_URL}/shipments/${encodeURIComponent(shipmentId)}/messages/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ option }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo registrar la respuesta.' }))
    throw new Error(error.detail ?? 'No se pudo registrar la respuesta.')
  }
  return response.json()
}

export async function getSupportQueue(): Promise<SupportCase[] | null> {
  try {
    const response = await fetch(`${API_URL}/support/queue`, { cache: 'no-store' })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

export async function createSupportCase(shipmentId: string): Promise<void> {
  const response = await fetch(`${API_URL}/support/cases/${encodeURIComponent(shipmentId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo abrir el expediente.' }))
    throw new Error(error.detail ?? 'No se pudo abrir el expediente.')
  }
}

export async function addSupportNote(shipmentId: string, text: string): Promise<void> {
  const response = await fetch(`${API_URL}/support/cases/${encodeURIComponent(shipmentId)}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo guardar la nota.' }))
    throw new Error(error.detail ?? 'No se pudo guardar la nota.')
  }
}

export async function resolveSupportCase(shipmentId: string): Promise<void> {
  const response = await fetch(`${API_URL}/support/cases/${encodeURIComponent(shipmentId)}/resolve`, {
    method: 'POST',
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'No se pudo resolver el expediente.' }))
    throw new Error(error.detail ?? 'No se pudo resolver el expediente.')
  }
}
