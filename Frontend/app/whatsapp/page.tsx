'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Clock3,
  MapPin,
  MessageCircle,
  Radio,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react'
import type { Envio } from '@/types'
import {
  executeShipmentAction,
  getShipment,
  getShipmentMessages,
  getShipments,
  replyToShipment,
  sendShipmentMessage,
  type ApiMessage,
} from '@/lib/api'

type TemplateKind = 'preventivo' | 'confirmar' | 'reprogramar'

const riskStyles = {
  alto: 'bg-risk-high/10 text-risk-high',
  medio: 'bg-risk-medium/15 text-risk-medium',
  normal: 'bg-risk-normal/10 text-risk-normal',
}

const templateOptions: Array<{ id: TemplateKind; label: string }> = [
  { id: 'preventivo', label: 'Aviso de demora' },
  { id: 'confirmar', label: 'Confirmar recepción' },
  { id: 'reprogramar', label: 'Reprogramar' },
]

function isToday(value: string): boolean {
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toDateString() === new Date().toDateString()
}

function makeTemplate(shipment: Envio, kind: TemplateKind): string {
  const firstName = shipment.destinatario.split(' ')[0]
  const signal = shipment.resultadoScore.senales[0]?.descripcion.toLowerCase() ?? 'una posible demora en la ruta'

  if (kind === 'confirmar') {
    return `Hola ${firstName}, te saludamos de Traxion. Tu envío ${shipment.id} está programado para hoy entre ${shipment.ventanaEntrega} en ${shipment.direccion}. ¿Nos confirmas si habrá alguien disponible para recibirlo?`
  }

  if (kind === 'reprogramar') {
    return `Hola ${firstName}, detectamos ${signal} cerca de tu zona. Para evitar contratiempos con tu envío ${shipment.id}, ¿prefieres mantener la entrega dentro de ${shipment.ventanaEntrega} o reprogramarla?`
  }

  return `Hola ${firstName}, te escribimos de Traxion respecto a tu pedido ${shipment.id}. Detectamos ${signal}, por lo que tu entrega podría ajustarse ligeramente dentro de la ventana de ${shipment.ventanaEntrega}. Seguimos monitoreando tu ruta en vivo.`
}

export default function WhatsAppPage() {
  const [shipments, setShipments] = useState<Envio[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Envio | null>(null)
  const [messages, setMessages] = useState<ApiMessage[]>([])
  const [notifiedIds, setNotifiedIds] = useState<Set<string>>(new Set())
  const [templateKind, setTemplateKind] = useState<TemplateKind>('preventivo')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  const selectedShipment = useMemo(
    () => shipments.find((shipment) => shipment.id === selectedId) ?? null,
    [shipments, selectedId],
  )

  useEffect(() => {
    let active = true

    void (async () => {
      setLoading(true)
      const allShipments = await getShipments()
      if (!active) return
      if (!allShipments) {
        setError('No se pudieron cargar los envíos desde el backend.')
        setLoading(false)
        return
      }

      const priority = allShipments
        .filter((shipment) => shipment.resultadoScore.nivel === 'alto' || shipment.resultadoScore.nivel === 'medio')
        .sort((a, b) => b.resultadoScore.puntaje - a.resultadoScore.puntaje)
      setShipments(priority)
      setSelectedId((current) => current && priority.some((shipment) => shipment.id === current)
        ? current
        : priority[0]?.id ?? '')

      const conversations = await Promise.all(
        priority.map((shipment) => getShipmentMessages(shipment.id)),
      )
      if (!active) return

      const notified = new Set<string>()
      conversations.forEach((conversation) => {
        if (conversation.some((message) =>
          message.direction === 'out' && message.party === 'recipient' && isToday(message.ts),
        )) {
          const shipmentId = conversation[0]?.shipment_id
          if (shipmentId) notified.add(shipmentId)
        }
      })
      setNotifiedIds(notified)
      setLoading(false)
    })()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      setMessages([])
      return
    }

    let active = true
    setDetail(null)
    setMessages([])
    void Promise.all([getShipment(selectedId), getShipmentMessages(selectedId)]).then(([shipment, conversation]) => {
      if (!active) return
      setDetail(shipment)
      setMessages(conversation)
    })

    return () => {
      active = false
    }
  }, [selectedId])

  useEffect(() => {
    if (detail) setDraft(makeTemplate(detail, templateKind))
  }, [detail, templateKind])

  const pendingMessage = [...messages].reverse().find((message) =>
    message.direction === 'out' &&
    message.party === 'recipient' &&
    message.buttons.length > 0 &&
    !message.resolved,
  )

  const updateConversation = async () => {
    if (!selectedId) return
    const conversation = await getShipmentMessages(selectedId)
    setMessages(conversation)
    if (conversation.some((message) =>
      message.direction === 'out' && message.party === 'recipient' && isToday(message.ts),
    )) {
      setNotifiedIds((current) => new Set(current).add(selectedId))
    }
  }

  const refresh = async () => {
    if (!selectedId) return
    setError('')
    const [shipmentsData, shipment, conversation] = await Promise.all([
      getShipments(),
      getShipment(selectedId),
      getShipmentMessages(selectedId),
    ])
    if (!shipmentsData || !shipment) {
      setError('No se pudieron actualizar los datos desde el backend.')
      return
    }
    setShipments(shipmentsData
      .filter((item) => item.resultadoScore.nivel === 'alto' || item.resultadoScore.nivel === 'medio')
      .sort((a, b) => b.resultadoScore.puntaje - a.resultadoScore.puntaje))
    setDetail(shipment)
    setMessages(conversation)
    if (conversation.some((message) =>
      message.direction === 'out' && message.party === 'recipient' && isToday(message.ts),
    )) {
      setNotifiedIds((current) => new Set(current).add(selectedId))
    }
  }

  const sendMessage = async () => {
    if (!selectedId || !draft.trim()) return
    setBusy(true)
    setError('')
    try {
      await sendShipmentMessage(selectedId, draft)
      await updateConversation()
      setNotifiedIds((current) => new Set(current).add(selectedId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar el mensaje.')
    } finally {
      setBusy(false)
    }
  }

  const runAction = async (actionId: string) => {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await executeShipmentAction(selectedId, actionId)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo ejecutar la acción.')
    } finally {
      setBusy(false)
    }
  }

  const reply = async (option: string) => {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await replyToShipment(selectedId, option)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la respuesta.')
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
            Comunicación preventiva
            <span className="size-1.5 rounded-full bg-risk-normal" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">WhatsApp</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Anticipa desvíos al destinatario antes de que se conviertan en una queja.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-xs">
          <span className="text-muted-foreground">Avisos enviados hoy:</span>
          <span className="font-semibold">{notifiedIds.size} / {shipments.length}</span>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-risk-high/30 bg-risk-high/5 px-4 py-3 text-sm text-risk-high">
          {error}
        </div>
      )}

      <section className="grid gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-semibold">Envíos prioritarios ({shipments.length})</h2>
            <span className="text-xs text-muted-foreground">Ordenados por riesgo</span>
          </div>
          <div className="flex max-h-[680px] flex-col gap-2.5 overflow-y-auto pr-1">
            {shipments.map((shipment) => {
              const active = shipment.id === selectedId
              const level = shipment.resultadoScore.nivel
              const notified = notifiedIds.has(shipment.id)

              return (
                <button
                  key={shipment.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(shipment.id)
                    setTemplateKind('preventivo')
                  }}
                  className={`flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? 'border-foreground bg-card shadow-sm'
                      : 'border-border bg-card/60 hover:bg-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{shipment.id}</span>
                      {notified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-risk-normal/15 px-2 py-0.5 text-[11px] font-medium text-risk-normal">
                          <CheckCheck size={12} /> Notificado
                        </span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${riskStyles[level]}`}>
                          <AlertTriangle size={11} /> {level} · {shipment.resultadoScore.puntaje}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      <Clock3 size={12} /> {shipment.ventanaEntrega}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{shipment.destinatario}</p>
                  {shipment.resultadoScore.senales[0] && (
                    <p className="rounded-lg bg-muted/70 px-3 py-1.5 text-xs text-muted-foreground">
                      Señal: {shipment.resultadoScore.senales[0].descripcion}
                    </p>
                  )}
                </button>
              )
            })}
            {!loading && !shipments.length && (
              <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
                No hay envíos de riesgo alto o medio para notificar.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 md:p-6 lg:col-span-7">
          {!detail ? (
            <p className="text-sm text-muted-foreground">
              {loading || selectedId ? 'Cargando envío y conversación…' : 'Selecciona un envío prioritario.'}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Destinatario seleccionado
                  </span>
                  <h2 className="mt-1 text-lg font-semibold">{detail.destinatario} · {detail.id}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin size={13} /> {detail.direccion}
                  </p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <p>Ventana comprometida</p>
                  <p className="mt-0.5 font-semibold text-foreground">{detail.ventanaEntrega}</p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Sparkles size={13} /> Plantilla sugerida
                </span>
                <div className="flex flex-wrap gap-2">
                  {templateOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setTemplateKind(option.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        templateKind === option.id
                          ? 'border-foreground bg-foreground text-background'
                          : 'border-border bg-background hover:bg-muted'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <div className="mb-3 flex items-center gap-2 border-b border-border/70 pb-2.5">
                  <div className="flex size-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <MessageCircle size={16} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold">Traxion Última Milla · Oficial</p>
                    <p className="text-[11px] text-muted-foreground">Vista previa del destinatario</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refresh()}
                    disabled={busy}
                    aria-label="Actualizar conversación"
                    className="ml-auto rounded-md p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-50"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
                <div className="flex justify-end">
                  <div className="max-w-md rounded-2xl rounded-tr-sm bg-emerald-500/15 p-3.5 text-sm">
                    <p className="whitespace-pre-wrap">{draft || 'Escribe un mensaje para ver la vista previa.'}</p>
                    <div className="mt-1.5 flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
                      <span>{notifiedIds.has(selectedId) ? 'Enviado hoy' : 'Vista previa'}</span>
                      {notifiedIds.has(selectedId) ? <CheckCheck size={14} className="text-sky-500" /> : <Check size={14} />}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="whatsapp-draft" className="text-xs font-medium text-muted-foreground">
                  Personalizar mensaje antes de enviar
                </label>
                <textarea
                  id="whatsapp-draft"
                  rows={3}
                  maxLength={1000}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-none focus:border-foreground"
                />
                <span className="self-end text-[11px] text-muted-foreground">{draft.length}/1000</span>
              </div>

              <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-4 sm:flex-row">
                <p className="text-xs text-muted-foreground">
                  Simulación vía API; no se envía por WhatsApp real.
                </p>
                <button
                  type="button"
                  disabled={busy || !draft.trim()}
                  onClick={() => void sendMessage()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-2.5 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {notifiedIds.has(selectedId) ? <CheckCheck size={16} /> : <Send size={16} />}
                  {notifiedIds.has(selectedId) ? 'Reenviar actualización' : 'Enviar mensaje preventivo'}
                </button>
              </div>

              <details className="border-t border-border pt-4">
                <summary className="cursor-pointer text-xs font-semibold">
                  Historial de conversación ({messages.length})
                </summary>
                <div className="mt-3 flex max-h-60 flex-col gap-2 overflow-y-auto">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[85%] rounded-xl px-3 py-2 text-xs ${
                        message.direction === 'out' ? 'ml-auto bg-emerald-600/10' : 'mr-auto bg-muted'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{message.text}</p>
                      {message.buttons.length > 0 && (
                        <p className="mt-1 text-muted-foreground">Opciones: {message.buttons.join(' · ')}</p>
                      )}
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {message.party === 'recipient' ? 'Destinatario' : 'Vendedor'} · {new Date(message.ts).toLocaleTimeString('es-MX')}
                      </p>
                    </div>
                  ))}
                  {!messages.length && <p className="text-xs text-muted-foreground">Aún no hay mensajes registrados.</p>}
                </div>
                {pendingMessage && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {pendingMessage.buttons.map((option) => (
                      <button
                        key={option}
                        type="button"
                        disabled={busy}
                        onClick={() => void reply(option)}
                        className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50"
                      >
                        Simular respuesta: {option}
                      </button>
                    ))}
                  </div>
                )}
              </details>

              {detail.accionesSugeridas.length > 0 && (
                <details className="border-t border-border pt-4">
                  <summary className="cursor-pointer text-xs font-semibold">
                    Acciones sugeridas por el backend ({detail.accionesSugeridas.filter((action) => action.estado === 'disponible').length})
                  </summary>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {detail.accionesSugeridas
                      .filter((action) => action.estado === 'disponible')
                      .map((action) => (
                        <button
                          key={action.id}
                          type="button"
                          disabled={busy}
                          onClick={() => void runAction(action.id)}
                          className="rounded-lg border border-border px-3 py-2 text-xs hover:bg-muted disabled:opacity-50"
                        >
                          {action.titulo}
                        </button>
                      ))}
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  )
}
