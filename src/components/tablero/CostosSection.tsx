import { formatUSD } from '@/lib/utils'
import { formatPct, type IndicadoresPeriodo } from '@/lib/tablero'
import { KpiCard } from './KpiCard'

export function CostosSection({ ind }: { ind: IndicadoresPeriodo }) {
  const { promedios: p, totales: t, ratios: r } = ind
  const sinNoches = r.nochesOcupadas === 0 ? 'sin noches ocupadas' : undefined
  const equilibrioTono = r.ocupacionEquilibrio == null || r.ocupacion == null ? 'neutro' : r.ocupacion >= r.ocupacionEquilibrio ? 'positivo' : 'negativo'
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Costos</h2>
        <p className="text-xs text-slate-400">Ratios del período · sin meses proyectados</p>
      </div>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <KpiCard
          titulo="Gasto fijo" porMes valor={formatUSD(p.gastoFijo)} total={`${formatUSD(t.gastoFijo)} en el período`}
          ayuda="Expensas, luz, gas, internet, jardinero, marketing, impuestos, mantenimiento, otro"
        />
        <KpiCard titulo="Gasto variable" porMes valor={formatUSD(p.gastoVariable)} total={`${formatUSD(t.gastoVariable)} en el período`} ayuda="Limpieza, lavandería, comisión" />
        <KpiCard titulo="Fijo por noche ocupada" valor={formatUSD(r.fijoPorNoche)} detalle={sinNoches} />
        <KpiCard
          titulo="Costo de una estadía típica" valor={formatUSD(r.costoEstadiaTipica)} detalle={sinNoches}
          ayuda="Fijo por noche × estadía mediana + variable por estadía"
        />
        <KpiCard
          titulo="Ocupación de equilibrio" valor={formatPct(r.ocupacionEquilibrio)} tono={equilibrioTono}
          detalle={r.ocupacionEquilibrio == null ? (sinNoches ?? 'tarifa ≤ costo variable por noche') : `Período: ${formatPct(r.ocupacion)}`}
          ayuda="Ocupación a partir de la cual se cubren los gastos fijos"
        />
      </div>
    </section>
  )
}
