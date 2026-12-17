import { formatUSD } from '@/lib/utils'
import { formatPct, META_MENSUAL_USD, type IndicadoresPeriodo } from '@/lib/tablero'
import { KpiCard } from './KpiCard'

const enPeriodo = (n: number) => `${formatUSD(n)} en el período`
const tono = (n: number) => (n > 0 ? 'positivo' : n < 0 ? 'negativo' : 'neutro')

export function ResultadoSection({ ind }: { ind: IndicadoresPeriodo }) {
  const { promedios: p, totales: t, margen, conProyeccion, mesesReales, mesesProyectados } = ind
  const sinMovimientos = t.facturado === 0 && t.gastos === 0 && t.cobrado === 0

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-slate-700">Resultado promedio por mes</h2>
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-3">
          <div className="grid gap-3 grid-cols-2">
            <div className="col-span-2 sm:col-span-1">
              <KpiCard
                titulo="Facturado" grande porMes valor={formatUSD(p.facturado)} total={enPeriodo(t.facturado)}
                detalle={p.facturadoLargo > 0 ? `de los cuales alquiler largo: ${formatUSD(p.facturadoLargo)} / mes` : undefined}
                ayuda={`Devengado por noche · total del período ÷ ${mesesReales} meses`}
              />
            </div>
            <div className="col-span-1">
              <KpiCard titulo="Cobrado" porMes valor={formatUSD(p.cobrado)} total={enPeriodo(t.cobrado)} ayuda="Ingresos por fecha de pago · no se proyecta" />
            </div>
          </div>
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
            <KpiCard titulo="Gastos" porMes valor={formatUSD(p.gastos)} total={enPeriodo(t.gastos)} />
            <KpiCard titulo="Resultado" porMes valor={formatUSD(p.resultado)} total={enPeriodo(t.resultado)} tono={tono(p.resultado)} />
            <KpiCard titulo="Margen" valor={formatPct(margen)} ayuda="Resultado del período ÷ facturado del período" />
          </div>
          {sinMovimientos && <p className="text-xs text-slate-400">Sin reservas ni gastos en el período</p>}
          {conProyeccion && (
            <p className="text-xs text-indigo-700">
              Con proyección ({mesesProyectados} {mesesProyectados === 1 ? 'mes' : 'meses'} más): Facturado {formatUSD(conProyeccion.promedios.facturado)} / mes ·
              Resultado {formatUSD(conProyeccion.promedios.resultado)} / mes · Margen {formatPct(conProyeccion.margen)}
            </p>
          )}
        </div>
        <MetaCard
          promedio={p.resultado} meses={mesesReales}
          conProyeccion={conProyeccion ? { promedio: conProyeccion.promedios.resultado, meses: mesesReales + mesesProyectados } : null}
        />
      </div>
    </section>
  )
}

function MetaCard({ promedio, meses, conProyeccion }: { promedio: number; meses: number; conProyeccion: { promedio: number; meses: number } | null }) {
  const avance = (promedio / META_MENSUAL_USD) * 100
  const falta = Math.max(0, META_MENSUAL_USD - promedio)
  return (
    <div className="bg-slate-50 rounded-xl border border-slate-200 px-5 py-4 space-y-3">
      <p className="text-xs text-slate-400">Meta: {formatUSD(META_MENSUAL_USD)} / mes (USD 1.500 × 5 casas)</p>
      <div className="flex items-baseline gap-2 flex-wrap">
        <p className={`text-xl font-semibold tabular-nums ${promedio < 0 ? 'text-red-500' : 'text-slate-800'}`}>
          {formatUSD(promedio)}<span className="text-sm font-normal text-slate-400"> / mes</span>
        </p>
        <p className={`text-sm tabular-nums ${avance < 0 ? 'text-red-500' : 'text-slate-500'}`}>{formatPct(avance)} de la meta</p>
      </div>
      <BarraAvance avance={avance} label={conProyeccion ? `Real (${meses} meses)` : undefined} />
      {conProyeccion && (
        <BarraAvance
          avance={(conProyeccion.promedio / META_MENSUAL_USD) * 100} rayada
          label={`Con proyección (${conProyeccion.meses} meses): ${formatUSD(conProyeccion.promedio)} / mes`}
        />
      )}
      {promedio < 0 && <p className="text-sm text-red-500">Resultado promedio negativo</p>}
      {falta === 0 ? (
        <p className="text-sm font-medium text-emerald-700">¡Meta cumplida en promedio!</p>
      ) : (
        <div>
          <p className="text-sm text-slate-600">Falta {formatUSD(falta)} / mes</p>
          <p className="text-xs text-slate-400">{formatUSD(falta * meses)} en el período</p>
        </div>
      )}
    </div>
  )
}

function BarraAvance({ avance, rayada, label }: { avance: number; rayada?: boolean; label?: string }) {
  const ancho = Math.min(100, Math.max(0, avance))
  const fondo = rayada
    ? 'repeating-linear-gradient(45deg, #818cf8 0 4px, #c7d2fe 4px 8px)'
    : undefined
  return (
    <div className="space-y-1">
      {label && <p className="text-xs text-slate-500">{label}</p>}
      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full ${rayada ? '' : avance >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`}
          style={{ width: `${ancho}%`, backgroundImage: fondo }}
        />
      </div>
    </div>
  )
}
