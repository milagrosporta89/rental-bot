import { cn } from '@/lib/utils'

const TONO = { neutro: 'text-slate-800', positivo: 'text-emerald-600', negativo: 'text-red-500' }

interface Props {
  titulo: string
  valor: string
  porMes?: boolean
  total?: string
  detalle?: string
  tono?: keyof typeof TONO
  grande?: boolean
  ayuda?: string
}

export function KpiCard({ titulo, valor, porMes, total, detalle, tono = 'neutro', grande, ayuda }: Props) {
  const sinDato = valor === '—'
  return (
    <div className="bg-slate-50 rounded-xl border border-slate-200 px-5 py-4" title={ayuda}>
      <p className="text-xs text-slate-400 mb-1">{titulo}</p>
      <div className="sm:flex sm:items-baseline sm:gap-2 sm:flex-wrap">
        <p className={cn('font-semibold tabular-nums', grande ? 'text-3xl' : 'text-xl', TONO[tono])}>
          {valor}
          {porMes && !sinDato && <span className="text-sm font-normal text-slate-400"> / mes</span>}
        </p>
        {total && <p className="text-xs text-slate-400 tabular-nums">{total}</p>}
      </div>
      {(detalle || sinDato) && (
        <p className="mt-2 pt-2 border-t border-slate-200 text-xs text-slate-500">{detalle ?? 'sin datos suficientes'}</p>
      )}
    </div>
  )
}
