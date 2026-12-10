import Link from 'next/link'
import { ArrowUpRight, Clock3 } from 'lucide-react'
import type { Envio } from '@/types'

const estilosRiesgo = {
  alto: 'bg-risk-high/10 text-risk-high',
  medio: 'bg-risk-medium/15 text-risk-medium',
  normal: 'bg-risk-normal/10 text-risk-normal',
}

// Tabla compacta para priorizar primero las entregas que necesitan atención.
export function EnviosTable({ envios }: { envios: Envio[] }) {
  const prioridad = [...envios].sort((a, b) => b.resultadoScore.puntaje - a.resultadoScore.puntaje)

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
          <tr><th className="px-5 py-3 font-medium">Envío / destinatario</th><th className="px-4 py-3 font-medium">Zona</th><th className="px-4 py-3 font-medium">Ventana</th><th className="px-4 py-3 font-medium">Riesgo</th><th className="px-5 py-3" aria-label="Abrir detalle" /></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {prioridad.map((envio) => (
            <tr key={envio.id} className="transition-colors hover:bg-muted/60">
              <td className="px-5 py-4"><Link href={`/envio/${envio.id}`} className="group flex flex-col gap-1"><span className="font-semibold group-hover:underline">{envio.id}</span><span className="text-xs text-muted-foreground">{envio.destinatario}</span></Link></td>
              <td className="px-4 py-4 text-muted-foreground">{envio.zonaId.replace('zona-', '')}</td>
              <td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 text-muted-foreground"><Clock3 size={14} />{envio.ventanaEntrega}</span></td>
              <td className="px-4 py-4"><span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${estilosRiesgo[envio.resultadoScore.nivel]}`}><span className="size-1.5 rounded-full bg-current" />{envio.resultadoScore.nivel} · {envio.resultadoScore.puntaje}</span></td>
              <td className="px-5 py-4 text-right"><Link href={`/envio/${envio.id}`} aria-label={`Ver envío ${envio.id}`} className="inline-flex rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><ArrowUpRight size={16} /></Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
