import { create } from 'zustand'
import type { NivelRiesgo } from '@/types'

interface EstadoCentinela {
  filtroRiesgo: NivelRiesgo | 'todos'
  envioSeleccionado: string | null
  establecerFiltro: (filtro: NivelRiesgo | 'todos') => void
  seleccionarEnvio: (id: string | null) => void
}

// Estado compartido en memoria para prototipar filtros y selección durante el hackathon.
export const useCentinelaStore = create<EstadoCentinela>((set) => ({
  filtroRiesgo: 'todos',
  envioSeleccionado: null,
  establecerFiltro: (filtroRiesgo) => set({ filtroRiesgo }),
  seleccionarEnvio: (envioSeleccionado) => set({ envioSeleccionado }),
}))
