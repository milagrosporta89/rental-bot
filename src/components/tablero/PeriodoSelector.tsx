'use client'

import { Button } from '@/components/ui/button'
import { MesPicker } from '@/components/ui/mes-picker'
import { mesLabel } from '@/lib/dates'
import { MES_INICIO, sumarMeses } from '@/lib/tablero'

export interface Periodo {
  desde: string
  hasta: string
  proyeccion: boolean
}

interface Props extends Periodo {
  mesActual: string
  sinMesesProyectados?: boolean
  disabled?: boolean
  onChange: (p: Periodo) => void
}

const clave = (y: number, m0: number) => `${y}-${String(m0 + 1).padStart(2, '0')}`
const max = (a: string, b: string) => (a > b ? a : b)

export function PeriodoSelector({ desde, hasta, proyeccion, mesActual, sinMesesProyectados, disabled, onChange }: Props) {
  const presets = [
    { label: 'Desde julio 2026', desde: MES_INICIO },
    { label: 'Últimos 6 meses', desde: max(MES_INICIO, sumarMeses(mesActual, -5)) },
    { label: 'Últimos 12 meses', desde: max(MES_INICIO, sumarMeses(mesActual, -11)) },
  ]
  const anioMax = Number(mesActual.slice(0, 4))
  // Bajar Hasta por debajo del mes en curso apaga la proyección.
  const set = (p: Partial<Periodo>) => {
    const n = { desde, hasta, proyeccion, ...p }
    onChange({ ...n, proyeccion: n.proyeccion && n.hasta === mesActual })
  }

  return (
    <div className={`flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      <div className="flex gap-2 overflow-x-auto">
        {presets.map(p => (
          <Button
            key={p.label}
            size="sm"
            variant={desde === p.desde && hasta === mesActual ? 'default' : 'outline'}
            onClick={() => set({ desde: p.desde, hasta: mesActual })}
          >
            {p.label}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="text-xs text-slate-400 px-1">Desde</p>
          <MesPicker
            label={mesLabel(desde)}
            currentYear={Number(desde.slice(0, 4))}
            minYear={Number(MES_INICIO.slice(0, 4))}
            maxYear={anioMax}
            canPrev={desde > MES_INICIO}
            canNext={desde < hasta}
            onPrev={() => set({ desde: sumarMeses(desde, -1) })}
            onNext={() => set({ desde: sumarMeses(desde, 1) })}
            isMonthEnabled={(y, m) => clave(y, m) >= MES_INICIO && clave(y, m) <= hasta}
            isMonthActive={(y, m) => clave(y, m) === desde}
            onSelectMonth={(y, m) => set({ desde: clave(y, m) })}
          />
        </div>
        <div>
          <p className="text-xs text-slate-400 px-1">Hasta</p>
          <MesPicker
            label={mesLabel(hasta)}
            currentYear={Number(hasta.slice(0, 4))}
            minYear={Number(MES_INICIO.slice(0, 4))}
            maxYear={anioMax}
            canPrev={hasta > desde}
            canNext={hasta < mesActual}
            onPrev={() => set({ hasta: sumarMeses(hasta, -1) })}
            onNext={() => set({ hasta: sumarMeses(hasta, 1) })}
            isMonthEnabled={(y, m) => clave(y, m) >= desde && clave(y, m) <= mesActual}
            isMonthActive={(y, m) => clave(y, m) === hasta}
            onSelectMonth={(y, m) => set({ hasta: clave(y, m) })}
          />
        </div>
      </div>

      <div>
        <label
          className={`flex items-center gap-2 text-sm text-slate-600 ${hasta === mesActual ? 'cursor-pointer' : 'opacity-50'}`}
          title="Suma los próximos 3 meses con lo ya reservado y gastos estimados"
        >
          <input
            type="checkbox"
            checked={proyeccion}
            disabled={hasta !== mesActual}
            onChange={e => set({ proyeccion: e.target.checked })}
            className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
          />
          Incluir proyección
        </label>
        {hasta !== mesActual && <p className="text-xs text-slate-400">Solo si Hasta es el mes en curso</p>}
        {proyeccion && sinMesesProyectados && <p className="text-xs text-slate-400">No hay reservas confirmadas en los próximos 3 meses</p>}
      </div>
    </div>
  )
}
