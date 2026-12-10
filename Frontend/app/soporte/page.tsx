'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileText,
  Headphones,
  MapPin,
  Package,
  Phone,
  Radio,
  RefreshCw,
  Search,
  Send,
  Truck,
} from 'lucide-react'
import type { Envio } from '@/types'
import {
  addSupportNote,
  createSupportCase,
  getCoordinatorRoutes,
  getShipment,
  getShipments,
  getSupportQueue,
  resolveSupportCase,
  type CoordinatorRoutes,
  type SupportCase,
} from '@/lib/api'

const riskStyles = {
  alto: 'bg-risk-high/10 text-risk-high',
  medio: 'bg-risk-medium/15 text-risk-medium',
  normal: 'bg-risk-normal/10 text-risk-normal',
}

function suggestedReply(shipment: Envio): string {
  const firstName = shipment.destinatario.split(' ')[0]
  const signal = shipment.resultadoScore.senales[0]?.descripcion.toLowerCase()

  if (shipment.resultadoScore.nivel === 'alto') {
    return `Hola ${firstName}, ya estamos dando seguimiento a tu envío ${shipment.id}. Detectamos ${signal ?? 'una incidencia en la ruta'} y nuestro equipo está revisando el caso. Tu ventana estimada es ${shipment.ventanaEntrega}.`
  }
  if (shipment.resultadoScore.nivel === 'medio') {
    return `Hola ${firstName}, tu envío ${shipment.id} sigue en seguimiento. Observamos ${signal ?? 'un posible retraso'} y estamos monitoreando la entrega para mantenerte al tanto.`
  }
  return `Hola ${firstName}, estamos revisando tu envío ${shipment.id}. Te compartiremos cualquier actualización importante sobre la entrega.`
}

function formatTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Hora no disponible'
    : date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
}

export default function SoportePage() {
  const [shipments, setShipments] = useState<Envio[]>([])
  const [cases, setCases] = useState<SupportCase[]>([])
  const [routes, setRoutes] = useState<CoordinatorRoutes | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Envio | null>(null)
  const [search, setSearch] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const loadData = async () => {
    setError('')
    const [shipmentsData, supportData, routeData] = await Promise.all([
      getShipments(),
      getSupportQueue(),
      getCoordinatorRoutes(),
    ])

    if (!shipmentsData || !supportData) {
      setError('No se pudieron cargar los datos de soporte desde el backend.')
      setLoading(false)
      return
    }

    const ordered = [...shipmentsData].sort(
      (a, b) => b.resultadoScore.puntaje - a.resultadoScore.puntaje,
    )
    setShipments(ordered)
    setCases(supportData)
    setRoutes(routeData)
    setSelectedId((current) => current && ordered.some((shipment) => shipment.id === current)
      ? current
      : ordered[0]?.id ?? '')
    setLoading(false)
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    let active = true
    setDetail(null)
    setNoteDraft('')
    void getShipment(selectedId).then((shipment) => {
      if (active) setDetail(shipment)
    })
    return () => {
      active = false
    }
  }, [selectedId])

  const monitoredShipments = useMemo(() => {
    const caseShipmentIds = new Set(cases.map((supportCase) => supportCase.shipment_id))
    return shipments.filter((shipment) =>
      shipment.resultadoScore.nivel !== 'normal' || caseShipmentIds.has(shipment.id),
    )
  }, [shipments, cases])

  const filteredShipments = monitoredShipments.filter((shipment) => {
    const supportCase = cases.find((item) => item.shipment_id === shipment.id)
    const searchText = [
      shipment.id,
      shipment.destinatario,
      shipment.direccion,
      shipment.vendedor ?? '',
      supportCase?.reason ?? '',
    ].join(' ').toLowerCase()
    return searchText.includes(search.toLowerCase())
  })

  const selectedCase = cases.find((supportCase) => supportCase.shipment_id === selectedId)
  const courier = routes?.couriers.find((item) => item.id === detail?.repartidorId)
  const activeCasesCount = cases.filter((supportCase) => supportCase.status !== 'resuelto').length

  const refresh = async () => {
    setLoading(true)
    await loadData()
    if (selectedId) setDetail(await getShipment(selectedId))
  }

  const createCase = async () => {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await createSupportCase(selectedId)
      await loadData()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo abrir el expediente.')
    } finally {
      setBusy(false)
    }
  }

  const saveNote = async () => {
    if (!selectedId || !noteDraft.trim()) return
    setBusy(true)
    setError('')
    try {
      await addSupportNote(selectedId, noteDraft)
      setNoteDraft('')
      await loadData()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la nota.')
    } finally {
      setBusy(false)
    }
  }

  const markAttended = async () => {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await resolveSupportCase(selectedId)
      await loadData()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo resolver el expediente.')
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
            Atención al cliente
            <span className="size-1.5 rounded-full bg-risk-normal" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Soporte</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Consulta incidencias y revisa el contexto del envío antes de recibir una queja.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar guía o cliente..."
              className="w-full rounded-xl border border-border bg-card py-2 pl-9 pr-3 text-sm outline-none focus:border-foreground"
            />
          </div>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50"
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

      <section className="grid gap-5 lg:grid-cols-12">
        <div className="flex min-h-0 flex-col gap-3 lg:col-span-4">
          <h2 className="px-1 text-sm font-semibold">
            Seguimiento operativo ({filteredShipments.length}) · {activeCasesCount} expedientes activos
          </h2>
          <div className="flex max-h-[690px] flex-col gap-2.5 overflow-y-auto pr-1">
            {filteredShipments.map((shipment) => {
              const supportCase = cases.find((item) => item.shipment_id === shipment.id)
              const active = selectedId === shipment.id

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
                    <span className="font-semibold">{shipment.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      supportCase
                        ? supportCase.status === 'resuelto'
                          ? 'bg-risk-normal/15 text-risk-normal'
                          : supportCase.status === 'disputa'
                            ? 'bg-risk-high/15 text-risk-high'
                            : 'bg-muted text-foreground'
                        : riskStyles[shipment.resultadoScore.nivel]
                    }`}>
                      {supportCase ? supportCase.status : `Riesgo ${shipment.resultadoScore.nivel}`}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{shipment.destinatario}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock3 size={12} /> Ventana: {shipment.ventanaEntrega}
                  </p>
                </button>
              )
            })}
            {!loading && !filteredShipments.length && (
              <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                No hay envíos que coincidan con la búsqueda.
              </p>
            )}
          </div>
        </div>

        <div className="min-h-[520px] rounded-xl border border-border bg-card p-5 md:p-6 lg:col-span-8">
          {!detail ? (
            <p className="text-sm text-muted-foreground">
              {loading ? 'Cargando el contexto del envío…' : 'Selecciona un envío para revisar su contexto.'}
            </p>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Contexto del envío
                  </span>
                  <h2 className="mt-1 text-xl font-semibold">{detail.destinatario} · {detail.id}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin size={13} /> {detail.direccion}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  {selectedCase ? (
                    selectedCase.status === 'resuelto' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-risk-normal/15 px-3 py-2 text-xs font-medium text-risk-normal">
                        <CheckCircle2 size={14} /> Caso resuelto
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void markAttended()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} /> Marcar como atendido
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void createCase()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90 disabled:opacity-50"
                    >
                      <FileText size={14} /> Abrir expediente
                    </button>
                  )}
                  {selectedCase && (
                    <span className="text-[11px] text-muted-foreground">
                      Estado: {selectedCase.status}
                    </span>
                  )}
                </div>
              </div>

              {selectedCase && (
                <div className="rounded-xl border border-border bg-muted/40 p-4">
                  <p className="flex items-center gap-2 text-xs font-semibold">
                    <AlertCircle size={14} /> {selectedCase.reason}
                  </p>
                  <p className="mt-2 text-sm">{selectedCase.summary}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Resumen: {selectedCase.summary_source} · Creado {formatTime(selectedCase.created_at)}
                  </p>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Package size={13} /> Estado actual
                  </span>
                  <p className={`mt-1.5 w-fit rounded-full px-2 py-0.5 font-semibold capitalize ${riskStyles[detail.resultadoScore.nivel]}`}>
                    Riesgo {detail.resultadoScore.nivel} · {detail.resultadoScore.puntaje}/100
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Truck size={13} /> Repartidor
                  </span>
                  <p className="mt-1.5 font-semibold">
                    {courier ? `${courier.name} (${courier.id})` : detail.repartidorId || 'Por asignar'}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Phone size={13} /> Contacto destinatario
                  </span>
                  <p className="mt-1.5 font-semibold">{detail.telefonoDestinatario ?? 'No disponible'}</p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <AlertCircle size={14} /> Respuesta sugerida para anticipar consulta
                </span>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground italic">
                  “{suggestedReply(detail)}”
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Headphones size={14} /> Bitácora de rastreo
                </h3>
                {detail.eventos.length ? (
                  <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                    {[...detail.eventos].reverse().map((event) => (
                      <div
                        key={event.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <AlertCircle size={14} className="shrink-0 text-muted-foreground" />
                          <span>{event.descripcion}</span>
                        </div>
                        <span className="shrink-0 text-muted-foreground">{formatTime(event.fecha)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Aún no hay eventos de rastreo registrados.</p>
                )}
              </div>

              <div className="flex flex-col gap-3 border-t border-border pt-4">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <FileText size={14} /> Notas de seguimiento ({selectedCase?.notes.length ?? 0})
                </h3>
                <div className="flex max-h-48 flex-col gap-2 overflow-y-auto">
                  {selectedCase?.notes.map((note, index) => (
                    <div key={`${note.created_at}-${index}`} className="rounded-lg bg-muted/50 px-3.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-3 font-medium">
                        <span>{note.author}</span>
                        <span className="text-muted-foreground">{formatTime(note.created_at)}</span>
                      </div>
                      <p className="mt-1 text-muted-foreground">{note.text}</p>
                    </div>
                  ))}
                  {!selectedCase?.notes.length && (
                    <p className="text-xs text-muted-foreground">
                      {selectedCase ? 'Aún no hay notas para este expediente.' : 'Abre un expediente para guardar notas de seguimiento.'}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteDraft}
                    onChange={(event) => setNoteDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void saveNote()
                    }}
                    disabled={!selectedCase || selectedCase.status === 'resuelto' || busy}
                    placeholder="Registrar acuerdo con el cliente o nota interna..."
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none focus:border-foreground disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => void saveNote()}
                    disabled={!selectedCase || selectedCase.status === 'resuelto' || busy || !noteDraft.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send size={13} /> Guardar
                  </button>
                </div>
                {detail.vendedor && (
                  <p className="text-[11px] text-muted-foreground">
                    Vendedor: {detail.vendedor}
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
