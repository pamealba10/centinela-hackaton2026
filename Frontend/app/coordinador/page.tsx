'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  Radio,
  RefreshCw,
  Truck,
  UserCheck,
} from 'lucide-react'
import type { Envio } from '@/types'
import {
  executeShipmentAction,
  getCoordinatorRoutes,
  getShipment,
  getShipments,
  reassignShipment,
  type CoordinatorRoutes,
} from '@/lib/api'

const riskStyles = {
  alto: 'bg-risk-high/10 text-risk-high',
  medio: 'bg-risk-medium/15 text-risk-medium',
  normal: 'bg-risk-normal/10 text-risk-normal',
}

export default function CoordinadorPage() {
  const [routes, setRoutes] = useState<CoordinatorRoutes | null>(null)
  const [shipments, setShipments] = useState<Envio[]>([])
  const [zoneFilter, setZoneFilter] = useState('todas')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Envio | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadData = async () => {
    setError('')
    const [routeData, shipmentData] = await Promise.all([
      getCoordinatorRoutes(),
      getShipments(),
    ])

    if (!routeData || !shipmentData) {
      setError('No se pudieron cargar los datos del backend. Intenta actualizar.')
      return
    }

    setRoutes(routeData)
    const orderedShipments = [...shipmentData].sort(
      (a, b) => b.resultadoScore.puntaje - a.resultadoScore.puntaje,
    )
    setShipments(orderedShipments)
    setSelectedId((current) => current || orderedShipments[0]?.id || '')
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    setDetail(null)
    void getShipment(selectedId).then(setDetail)
  }, [selectedId])

  const filteredShipments = useMemo(
    () => zoneFilter === 'todas'
      ? shipments
      : shipments.filter((shipment) => shipment.zonaId === zoneFilter),
    [shipments, zoneFilter],
  )

  const selectedZone = routes?.zones.find((zone) => zone.id === detail?.zonaId)
  const currentCourier = routes?.couriers.find((courier) => courier.id === detail?.repartidorId)
  const zoneCouriers = routes?.couriers.filter((courier) => courier.zone_id === detail?.zonaId) ?? []

  const refreshSelection = async () => {
    await loadData()
    if (selectedId) {
      setDetail(await getShipment(selectedId))
    }
  }

  const reassign = async (courierId: string) => {
    if (!selectedId || !courierId || courierId === detail?.repartidorId) return
    setBusy(true)
    setError('')
    try {
      await reassignShipment(selectedId, courierId)
      await refreshSelection()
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
      await refreshSelection()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo ejecutar la acción.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-7 md:px-8 md:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <Radio size={14} className="text-risk-normal" />
            Operación en campo
            <span className="size-1.5 rounded-full bg-risk-normal" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Coordinador</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Gestiona incidencias por zona, reasigna unidades y ejecuta acciones preventivas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setZoneFilter('todas')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
              zoneFilter === 'todas'
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card hover:bg-muted'
            }`}
          >
            Todas las zonas
          </button>
          {routes?.zones.map((zone) => (
            <button
              key={zone.id}
              type="button"
              onClick={() => setZoneFilter(zone.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                zoneFilter === zone.id
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border bg-card hover:bg-muted'
              }`}
            >
              {zone.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={busy}
            aria-label="Actualizar datos"
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
          >
            <RefreshCw size={14} /> Actualizar
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-risk-high/30 bg-risk-high/5 px-4 py-3 text-sm text-risk-high">
          {error}
        </div>
      )}

      <section aria-label="Resumen por zona" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {routes?.zones.map((zone) => {
          const zoneShipments = shipments.filter((shipment) => shipment.zonaId === zone.id)
          const highRisk = zoneShipments.filter((shipment) => shipment.resultadoScore.nivel === 'alto').length

          return (
            <article key={zone.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{zone.name}</h2>
                <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                  Incidencias históricas {(zone.incident_rate * 100).toFixed(0)}%
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {zoneShipments.length} envíos activos ·{' '}
                <strong className="text-foreground">{highRisk} en riesgo alto</strong>
                {zone.proof_required && ' · requiere comprobante'}
              </p>
            </article>
          )
        })}
      </section>

      <section className="grid gap-5 lg:grid-cols-12">
        <div className="flex min-h-0 flex-col gap-3 lg:col-span-5">
          <h2 className="px-1 text-sm font-semibold">Cola operativa ({filteredShipments.length})</h2>
          <div className="flex max-h-[680px] flex-col gap-2.5 overflow-y-auto pr-1">
            {filteredShipments.map((shipment) => {
              const active = shipment.id === selectedId
              const courier = routes?.couriers.find((item) => item.id === shipment.repartidorId)
              const level = shipment.resultadoScore.nivel

              return (
                <button
                  key={shipment.id}
                  type="button"
                  onClick={() => setSelectedId(shipment.id)}
                  className={`flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-foreground bg-card shadow-sm'
                      : 'border-border bg-card/60 hover:bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{shipment.id}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${riskStyles[level]}`}>
                        <AlertTriangle size={11} /> {level} · {shipment.resultadoScore.puntaje}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      <Clock3 size={12} /> {shipment.ventanaEntrega}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {shipment.destinatario} · {routes?.zones.find((zone) => zone.id === shipment.zonaId)?.name ?? shipment.zonaId}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Truck size={12} />
                    Unidad: <span className="font-medium text-foreground">{courier?.name ?? 'Sin asignar'}</span>
                  </p>
                </button>
              )
            })}
            {!filteredShipments.length && (
              <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                No hay envíos en esta zona.
              </p>
            )}
          </div>
        </div>

        <div className="min-h-[460px] rounded-xl border border-border bg-card p-5 md:p-6 lg:col-span-7">
          {!detail ? (
            <p className="text-sm text-muted-foreground">
              {selectedId ? 'Cargando detalle del envío…' : 'Selecciona un envío para ver su detalle.'}
            </p>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Detalle de incidencia
                  </span>
                  <h2 className="mt-1 text-xl font-semibold">{detail.id} · {detail.destinatario}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin size={13} /> {detail.direccion}
                  </p>
                </div>
                <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium">
                  Puntaje de riesgo: {detail.resultadoScore.puntaje}/100
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <AlertTriangle size={14} /> Señales detectadas
                </h3>
                {detail.resultadoScore.senales.length ? (
                  detail.resultadoScore.senales.map((signal) => (
                    <div
                      key={`${signal.tipo}-${signal.descripcion}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
                    >
                      <span>{signal.descripcion}</span>
                      <span className="shrink-0 font-semibold text-risk-high">+{signal.peso} pts</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">Sin señales de desvío registradas.</p>
                )}
              </div>

              <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-muted/30 p-4">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <UserCheck size={14} /> Repartidor asignado
                </span>
                {currentCourier && (
                  <p className="text-xs text-muted-foreground">
                    {currentCourier.name} · carga {currentCourier.load}/{currentCourier.capacity}
                  </p>
                )}
                <select
                  value={detail.repartidorId}
                  disabled={busy}
                  onChange={(event) => void reassign(event.target.value)}
                  aria-label="Reasignar repartidor"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-foreground disabled:opacity-50"
                >
                  {!detail.repartidorId && <option value="">Sin asignar</option>}
                  {zoneCouriers.map((courier) => (
                    <option key={courier.id} value={courier.id}>
                      {courier.name} — carga {courier.load}/{courier.capacity}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Plan de acción preventivo
                </h3>
                {detail.accionesSugeridas.length ? (
                  detail.accionesSugeridas.map((action) => {
                    const completed = action.estado !== 'disponible'
                    return (
                      <div
                        key={action.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-border p-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-medium">{action.titulo}</p>
                          <p className="text-xs text-muted-foreground">{action.descripcion}</p>
                          {action.estado && action.estado !== 'disponible' && (
                            <p className="mt-1 text-[11px] text-muted-foreground">Estado: {action.estado.replaceAll('_', ' ')}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={busy || completed}
                          onClick={() => void executeAction(action.id)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium ${
                            completed
                              ? 'bg-risk-normal/15 text-risk-normal'
                              : 'bg-foreground text-background hover:opacity-90'
                          } disabled:cursor-not-allowed`}
                        >
                          <CheckCircle2 size={14} /> {completed ? 'En seguimiento' : 'Ejecutar acción'}
                        </button>
                      </div>
                    )
                  })
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Este envío no requiere intervención operativa por ahora.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
