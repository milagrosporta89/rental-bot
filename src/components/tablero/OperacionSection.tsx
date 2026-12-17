import { formatUSD } from '@/lib/utils'
import { formatPct, type IndicadoresPeriodo } from '@/lib/tablero'
import { KpiCard } from './KpiCard'

export function OperacionSection({ r }: { r: IndicadoresPeriodo['ratios'] }) {
  const mediana = r.estadiaMediana == null ? '—' : `${r.estadiaMediana.toLocaleString('es-AR', { maximumFractionDigits: 1 })} noches`
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Operación</h2>
        <p className="text-xs text-slate-400">Del período · sin alquiler largo · sin meses proyectados</p>
      </div>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <KpiCard
          titulo="Ocupación" valor={formatPct(r.ocupacion)}
          detalle={`${r.nochesOcupadas.toLocaleString('es-AR')} de ${r.nochesDisponibles.toLocaleString('es-AR')} noches`}
          ayuda="Noches ocupadas ÷ noches disponibles (5 casas, menos las de alquiler largo)"
        />
        <KpiCard titulo="Tarifa promedio por noche" valor={formatUSD(r.tarifa)} ayuda="Facturado sin alquiler largo ÷ noches ocupadas" />
        <KpiCard titulo="Ingreso por noche disponible" valor={formatUSD(r.ingresoPorNocheDisponible)} ayuda="Facturado sin alquiler largo ÷ noches disponibles" />
        <KpiCard titulo="Estadía mediana" valor={mediana} detalle={r.estadias > 0 ? `de ${r.estadias} estadías del período` : undefined} />
      </div>
    </section>
  )
}
