'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, MapPin, Radio, RefreshCw, Truck, UserCheck } from 'lucide-react'
import type { Envio } from '@/types'
import {
  executeShipmentAction,
  getCoordinatorRoutes,
  getShipment,
  reassignShipment,
  type CoordinatorRoutes,
} from '@/lib/api'

export default function CoordinadorPage() {
  const [routes, setRoutes] = useState<CoordinatorRoutes | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Envio | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadRoutes = async () => {
    setError('')
    const data = await getCoordinatorRoutes()
    setRoutes(data)
    if (!data) setError('No se pudo conectar con el backend.')
  }

  useEffect(() => {
    void loadRoutes()
  }, [])

  useEffect(() => {
    if (!selectedId) return
    void getShipment(selectedId).then(setDetail)
  }, [selectedId])

  const stops = routes
    ? [
        ...routes.unassigned,
        ...routes.couriers.flatMap((courier) =>
          courier.at_risk_stops.map((stop) => ({ ...stop, courierId: courier.id })),
        ),
      ]
    : []

  const selectedStop = stops.find((stop) => stop.id === selectedId)
  const selectedZone = routes?.zones.find((zone) => zone.id === detail?.zonaId)
  const availableCouriers = routes?.couriers.filter((courier) => courier.zone_id === detail?.zonaId) ?? []

  const reassign = async (courierId: string) => {
    if (!selectedId || !courierId) return
    setBusy(true)
    setError('')
    try {
      await reassignShipment(selectedId, courierId)
      await loadRoutes()
      await getShipment(selectedId).then(setDetail)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reasignar el envío.')
    } finally {
      setBusy(false)
    }
  }

  const executeAction = async (actionId: string) => {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await executeShipmentAction(selectedId, actionId)
      await loadRoutes()
      await getShipment(selectedId).then(setDetail)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo ejecutar la acción.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-5 py-7 md:px-8 md:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <Radio size={14} className="text-risk-normal" /> Operación en campo
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Coordinador</h1>
          <p className="mt-2 text-sm text-muted-foreground">Gestiona incidencias y reasigna unidades desde el backend.</p>
        </div>
        <button type="button" onClick={() => void loadRoutes()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs">
          <RefreshCw size={14} /> Actualizar
        </button>
      </header>

      {error && <div className="rounded-lg border border-risk-high/30 bg-risk-high/5 px-4 py-3 text-sm text-risk-high">{error}</div>}

      <section className="grid gap-3 sm:grid-cols-3">
        {routes?.zones.map((zone) => (
          <article key={zone.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{zone.name}</span>
              {zone.proof_required && <span className="rounded-full bg-risk-high/10 px-2 py-1 text-[11px] text-risk-high">Requiere prueba</span>}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Incidencia reportada: {(zone.incident_rate * 100).toFixed(1)}%</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-5">
          <h2 className="text-sm font-semibold">Incidencias operativas ({stops.length})</h2>
          {stops.map((stop) => (
            <button
              key={stop.id}
              type="button"
              onClick={() => setSelectedId(stop.id)}
              className={`rounded-xl border p-4 text-left ${selectedId === stop.id ? 'border-foreground bg-card' : 'border-border bg-card/60'}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{stop.id}</span>
                <span className="rounded-full bg-risk-high/10 px-2 py-1 text-xs text-risk-high">{stop.level} · {stop.score}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{stop.recipient_name}</p>
              <p className="mt-2 text-xs text-muted-foreground">{stop.top_reason ?? 'Sin motivo principal'}</p>
            </button>
          ))}
          {!stops.length && <p className="text-sm text-muted-foreground">No hay envíos operativos en riesgo.</p>}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 lg:col-span-7">
          {!detail ? (
            <p className="text-sm text-muted-foreground">Selecciona una incidencia para verla.</p>
          ) : (
            <div className="flex flex-col gap-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Detalle de incidencia</p>
                <h2 className="mt-1 text-xl font-semibold">{detail.id} · {detail.destinatario}</h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={13} /> {detail.direccion}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Zona</p>
                  <p className="mt-1 text-sm font-semibold">{selectedZone?.name ?? detail.zonaId}</p>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-xs text-muted-foreground">Puntaje</p>
                  <p className="mt-1 text-sm font-semibold">{detail.resultadoScore.puntaje}/100</p>
                </div>
              </div>

              <div>
                <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold"><AlertTriangle size={14} /> Señales detectadas</h3>
                {detail.resultadoScore.senales.map((signal) => (
                  <p key={`${signal.tipo}-${signal.descripcion}`} className="mb-2 rounded-lg bg-muted p-3 text-sm">{signal.descripcion} · +{signal.peso} pts</p>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold"><UserCheck size={14} /> Reasignar repartidor</h3>
                <select
                  value={detail.repartidorId}
                  disabled={busy}
                  onChange={(event) => void reassign(event.target.value)}
                  className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">Sin asignar</option>
                  {availableCouriers.map((courier) => (
                    <option key={courier.id} value={courier.id}>{courier.name} — carga {courier.load}/{courier.capacity}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="flex items-center gap-2 text-xs font-semibold"><Truck size={14} /> Acciones disponibles</h3>
                {detail.accionesSugeridas.map((action) => (
                  <div key={action.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                    <div>
                      <p className="text-sm font-medium">{action.titulo}</p>
                      <p className="text-xs text-muted-foreground">{action.descripcion}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void executeAction(action.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-foreground px-3 py-2 text-xs text-background"
                    >
                      <CheckCircle2 size={13} /> Ejecutar
                    </button>
                  </div>
                ))}
                {!detail.accionesSugeridas.length && <p className="text-xs text-muted-foreground">No hay acciones sugeridas activas.</p>}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
