'use client'

import { useEffect, useState } from 'react'
import { CheckCheck, MessageCircle, RefreshCw, Send } from 'lucide-react'
import type { Envio } from '@/types'
import {
  executeShipmentAction,
  getShipment,
  getShipmentMessages,
  getShipments,
  replyToShipment,
  type ApiMessage,
} from '@/lib/api'

export default function WhatsAppPage() {
  const [shipments, setShipments] = useState<Envio[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Envio | null>(null)
  const [messages, setMessages] = useState<ApiMessage[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadMessages = async (shipmentId: string) => {
    setMessages(await getShipmentMessages(shipmentId))
  }

  useEffect(() => {
    void getShipments().then((data) => {
      const priority = (data ?? []).filter((shipment) =>
        shipment.resultadoScore.nivel === 'alto' || shipment.resultadoScore.nivel === 'medio',
      )
      setShipments(priority)
      if (priority[0]) setSelectedId(priority[0].id)
    })
  }, [])

  useEffect(() => {
    if (!selectedId) return
    void getShipment(selectedId).then(setDetail)
    void loadMessages(selectedId)
  }, [selectedId])

  const executeAction = async (actionId: string) => {
    setBusy(true)
    setError('')
    try {
      await executeShipmentAction(selectedId, actionId)
      await getShipment(selectedId).then(setDetail)
      await loadMessages(selectedId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo ejecutar la acción.')
    } finally {
      setBusy(false)
    }
  }

  const reply = async (option: string) => {
    setBusy(true)
    setError('')
    try {
      await replyToShipment(selectedId, option)
      await getShipment(selectedId).then(setDetail)
      await loadMessages(selectedId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la respuesta.')
    } finally {
      setBusy(false)
    }
  }

  const pendingMessage = [...messages].reverse().find((message) =>
    message.direction === 'out' &&
    message.party === 'recipient' &&
    message.buttons.length > 0 &&
    !message.resolved,
  )

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-5 py-7 md:px-8 md:py-9">
      <header className="flex items-end justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Comunicación preventiva</p>
          <h1 className="text-3xl font-semibold">WhatsApp</h1>
          <p className="mt-2 text-sm text-muted-foreground">Mensajes y respuestas reales generados por el backend.</p>
        </div>
        <button type="button" onClick={() => void loadMessages(selectedId)} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs">
          <RefreshCw size={14} /> Actualizar
        </button>
      </header>

      {error && <div className="rounded-lg border border-risk-high/30 bg-risk-high/5 px-4 py-3 text-sm text-risk-high">{error}</div>}

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-4">
          {shipments.map((shipment) => (
            <button
              key={shipment.id}
              type="button"
              onClick={() => setSelectedId(shipment.id)}
              className={`rounded-xl border p-4 text-left ${selectedId === shipment.id ? 'border-foreground bg-card' : 'border-border bg-card/60'}`}
            >
              <div className="flex justify-between">
                <span className="font-semibold">{shipment.id}</span>
                <span className="text-xs text-risk-high">{shipment.resultadoScore.nivel} · {shipment.resultadoScore.puntaje}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{shipment.destinatario}</p>
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 lg:col-span-8">
          {detail && (
            <div className="mb-4 border-b border-border pb-4">
              <h2 className="text-lg font-semibold">{detail.destinatario} · {detail.id}</h2>
              <p className="text-xs text-muted-foreground">{detail.direccion}</p>
            </div>
          )}

          <div className="flex max-h-[420px] flex-col gap-3 overflow-y-auto">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                  message.direction === 'out'
                    ? 'ml-auto bg-emerald-600/10'
                    : 'mr-auto bg-muted'
                }`}
              >
                <p>{message.text}</p>
                {message.buttons.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">Opciones: {message.buttons.join(' · ')}</p>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground">{message.source} · {new Date(message.ts).toLocaleTimeString('es-MX')}</p>
              </div>
            ))}
            {!messages.length && <p className="text-sm text-muted-foreground">Todavía no hay mensajes para este envío.</p>}
          </div>

          {pendingMessage && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              {pendingMessage.buttons.map((option) => (
                <button key={option} type="button" disabled={busy} onClick={() => void reply(option)} className="rounded-lg border border-border px-3 py-2 text-xs">
                  {option}
                </button>
              ))}
            </div>
          )}

          {detail?.accionesSugeridas && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
              {detail.accionesSugeridas.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void executeAction(action.id)}
                  className="inline-flex items-center gap-2 rounded-lg bg-foreground px-3 py-2 text-xs text-background"
                >
                  {action.id.includes('NOTIFY') ? <Send size={13} /> : <MessageCircle size={13} />}
                  {action.titulo}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
