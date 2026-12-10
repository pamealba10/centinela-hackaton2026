// Estado inicial reutilizable mientras cada integrante construye su módulo.
export function SectionPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="flex min-h-[50vh] flex-col justify-center rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center md:px-12">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-risk-normal">Módulo en preparación</p>
      <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">{description}</p>
    </section>
  )
}
