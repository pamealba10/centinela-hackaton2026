'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock, RefreshCw, Search } from 'lucide-react'
import type { Envio } from '@/types'
import { getShipment, getSupportQueue, type SupportCase } from '@/lib/api'

export default function SoportePage() {
  const [cases, setCases] = useState<SupportCase[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState<Envio | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const loadCases = async () => {
    const data = await getSupportQueue()
    setCases(data)
    if (!data.length) setError('')
  }

  useEffect(() => {
    void loadCases()
  }, [])

  useEffect(() => {
    if (!selectedId) return
    void getShipment(selectedId).then(setDetail)
  }, [selectedId])

  const filteredCases = cases.filter((supportCase) =>
    `${supportCase.shipment_id} ${supportCase.recipient_name} ${supportCase.seller}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-5 py-7 md:px-8 md:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Atención al cliente</p>
          <h1 className="text-3xl font-semibold">Soporte</h1>
          <p className="mt-2 text-sm text-muted-foreground">Casos obtenidos directamente de `/support/queue`.</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar envío o cliente"
              className="rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <button type="button" onClick={() => void loadCases()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 text-xs">
            <RefreshCw size={14} /> Actualizar
          </button>
        </div>
      </header>

      {error && <div className="rounded-lg border border-risk-high/30 px-4 py-3 text-sm text-risk-high">{error}</div>}

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-4">
          <h2 className="text-sm font-semibold">Casos ({filteredCases.length})</h2>
          {filteredCases.map((supportCase) => (
            <button
              key={supportCase.id}
              type="button"
              onClick={() => setSelectedId(supportCase.shipment_id)}
              className={`rounded-xl border p-4 text-left ${selectedId === supportCase.shipment_id ? 'border-foreground bg-card' : 'border-border bg-card/60'}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">{supportCase.shipment_id}</span>
                <span className="rounded-full bg-muted px-2 py-1 text-[11px]">{supportCase.status}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{supportCase.recipient_name}</p>
              <p className="mt-2 text-xs text-muted-foreground">{supportCase.reason}</p>
              <p className="mt-2 text-xs font-medium">{supportCase.level} · {supportCase.score}/100</p>
            </button>
          ))}
          {!filteredCases.length && (
            <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
              No hay casos abiertos todavía. Se generan al ejecutar acciones como validar entrega o escalar soporte.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 lg:col-span-8">
          {detail ? (
            <div className="flex flex-col gap-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Contexto del envío</p>
                <h2 className="mt-1 text-xl font-semibold">{detail.destinatario} · {detail.id}</h2>
                <p className="mt-1 text-xs text-muted-foreground">{detail.direccion}</p>
              </div>

              {cases.find((supportCase) => supportCase.shipment_id === detail.id) && (
                (() => {
                  const supportCase = cases.find((item) => item.shipment_id === detail.id)!
                  return (
                    <div className="rounded-xl border border-border bg-muted/40 p-4">
                      <p className="flex items-center gap-2 text-xs font-semibold"><AlertCircle size={14} /> Resumen del caso</p>
                      <p className="mt-2 text-sm">{supportCase.summary}</p>
                      <p className="mt-2 text-xs text-muted-foreground">Origen: {supportCase.summary_source}</p>
                    </div>
                  )
                })()
              )}

              <div>
                <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold"><Clock size={14} /> Señales y eventos</h3>
                {detail.resultadoScore.senales.map((signal) => (
                  <p key={`${signal.tipo}-${signal.descripcion}`} className="mb-2 rounded-lg bg-muted p-3 text-sm">{signal.descripcion}</p>
                ))}
                {!detail.resultadoScore.senales.length && <p className="text-xs text-muted-foreground">Sin señales activas.</p>}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm">
                <CheckCircle2 size={16} />
                Estado del envío: {detail.resultadoScore.level} · {detail.resultadoScore.puntaje}/100
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Selecciona un caso para ver su contexto.</p>
          )}
        </div>
      </section>
    </main>
  )
}
