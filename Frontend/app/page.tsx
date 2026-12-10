import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Package, Radio } from 'lucide-react'
import { EnviosTable } from '@/components/envios-table'
import envios from '@/data/envios.json'
import type { Envio } from '@/types'
import { getShipments } from '@/lib/api'

// La torre prioriza los envíos de riesgo y deja visibles las señales clave.
export default async function HomePage() {
  const enviosApi = await getShipments()
  const enviosTipados = enviosApi ?? (envios as Envio[])
  const enRiesgo = enviosTipados.filter((envio) => envio.resultadoScore.nivel === 'alto').length
  const riesgoMedio = enviosTipados.filter((envio) => envio.resultadoScore.nivel === 'medio').length
  const normales = enviosTipados.filter((envio) => envio.resultadoScore.nivel === 'normal').length

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-7 px-5 py-7 md:px-8 md:py-9">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"><Radio size={14} className="text-risk-normal" /> Operación en vivo <span className="size-1.5 rounded-full bg-risk-normal" /></div><h1 className="text-balance text-3xl font-semibold tracking-tight md:text-4xl">Torre de control</h1><p className="mt-2 text-sm text-muted-foreground">Detecta desvíos antes de que se conviertan en una queja.</p></div>
        <p className="text-sm text-muted-foreground">Miércoles, 9 de diciembre · CDMX</p>
      </header>

      <section aria-label="Resumen de envíos" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>Envíos monitoreados</span><Package size={17} /></div><p className="mt-4 text-3xl font-semibold tracking-tight">{enviosTipados.length}<span className="ml-2 text-sm font-medium text-muted-foreground">hoy</span></p><p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><ArrowUpRight size={14} className="text-risk-normal" /> {enviosApi ? 'Datos desde el backend' : 'Respaldo local simulado'}</p></article>
        <article className="rounded-xl border border-risk-high/30 bg-risk-high/5 p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>Riesgo alto</span><AlertTriangle size={17} className="text-risk-high" /></div><p className="mt-4 text-3xl font-semibold tracking-tight">{enRiesgo}<span className="ml-2 text-sm font-medium text-muted-foreground">requieren acción</span></p><p className="mt-2 text-xs text-muted-foreground">Prioridad inmediata</p></article>
        <article className="rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>Riesgo medio</span><ArrowDownRight size={17} className="text-risk-medium" /></div><p className="mt-4 text-3xl font-semibold tracking-tight">{riesgoMedio}<span className="ml-2 text-sm font-medium text-muted-foreground">en observación</span></p><p className="mt-2 text-xs text-muted-foreground">Aviso preventivo sugerido</p></article>
        <article className="rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>En ruta normal</span><CheckCircle2 size={17} className="text-risk-normal" /></div><p className="mt-4 text-3xl font-semibold tracking-tight">{normales}<span className="ml-2 text-sm font-medium text-muted-foreground">sin señales</span></p><p className="mt-2 text-xs text-muted-foreground">Seguimiento automático</p></article>
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card" aria-labelledby="envios-title">
        <div className="flex flex-col gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 id="envios-title" className="font-semibold">Envíos que necesitan atención</h2><p className="mt-1 text-xs text-muted-foreground">Ordenados por puntaje de riesgo</p></div><span className="w-fit rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{enviosApi ? 'Conectado al backend' : 'Modo respaldo local'}</span></div>
        <EnviosTable envios={enviosTipados} />
      </section>
      <footer className="text-center text-xs text-muted-foreground">Centinela Traxion · MVP de hackathon · Información ficticia</footer>
    </main>
  )
}
