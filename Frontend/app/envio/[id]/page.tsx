import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import envios from '@/data/envios.json'
import type { Envio } from '@/types'
import { getShipment } from '@/lib/api'

const enviosTipados = envios as Envio[]

// Resuelve el identificador dinámico del envío con la API asíncrona de Next.js.
export default async function EnvioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const envioApi = await getShipment(id)
  const envio = envioApi ?? enviosTipados.find((item) => item.id === id)
  if (!envio) notFound()

  return <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-5 py-7 md:px-8 md:py-9"><Link href="/" className="flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft size={16} /> Volver a la torre</Link><header><p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Detalle del envío</p><h1 className="text-3xl font-semibold tracking-tight">{envio.id}</h1><p className="mt-2 text-sm text-muted-foreground">{envio.destinatario} · {envio.direccion}</p></header><section className="rounded-xl border border-border bg-card p-6"><p className="text-sm text-muted-foreground">Nivel de riesgo</p><p className="mt-2 text-2xl font-semibold capitalize">{envio.resultadoScore.nivel} · {envio.resultadoScore.puntaje}/100</p><p className="mt-3 text-sm text-muted-foreground">Ventana de entrega: {envio.ventanaEntrega}</p><h2 className="mt-7 font-semibold">Señales detectadas</h2>{envio.resultadoScore.senales.length ? <ul className="mt-3 flex flex-col gap-2">{envio.resultadoScore.senales.map((senal) => <li key={senal.tipo} className="rounded-lg bg-muted p-3 text-sm">{senal.descripcion}</li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No hay señales de riesgo en los datos simulados.</p>}</section></main>
}
