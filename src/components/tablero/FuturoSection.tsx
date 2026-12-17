'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { formatUSD } from '@/lib/utils'
import type { porCobrar, reservadoFuturo } from '@/lib/tablero'
import { KpiCard } from './KpiCard'

interface Props {
  hoy: string // DD/MM/YYYY
  reservado: ReturnType<typeof reservadoFuturo>
  cobrar: ReturnType<typeof porCobrar>
}

export function FuturoSection({ hoy, reservado, cobrar }: Props) {
  const [verTodas, setVerTodas] = useState(false)
  const largo = reservado[reservado.length - 1]
  const sinReservas = reservado.every(r => r.noches + r.nochesLargo === 0)
  const deuda = verTodas ? cobrar.deuda.reservas : cobrar.deuda.reservas.slice(0, 5)

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Lo que viene</h2>
        <p className="text-xs text-slate-400">Desde hoy ({hoy.slice(0, 5)}), independiente del período</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
          <p className="text-xs text-slate-400 mb-2">Reservado (confirmadas)</p>
          {sinReservas ? (
            <p className="text-sm text-slate-500">Sin reservas confirmadas en los próximos 90 días</p>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-400 text-left">
                    <th className="font-normal py-1">Próximos</th>
                    <th className="font-normal py-1 text-right">Noches</th>
                    <th className="font-normal py-1 text-right">USD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reservado.map(r => (
                    <tr key={r.dias}>
                      <td className="py-1.5 text-slate-600">{r.dias} días</td>
                      <td className="py-1.5 text-right tabular-nums text-slate-800">{r.noches}</td>
                      <td className="py-1.5 text-right tabular-nums text-slate-800">{formatUSD(r.usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {largo.nochesLargo > 0 && (
                <p className="text-xs text-slate-400 mt-2">
                  Aparte, alquiler largo (90 días): {largo.nochesLargo} noches / {formatUSD(largo.usdLargo)}
                </p>
              )}
            </>
          )}
        </div>

        <div className="space-y-3">
          <div className="grid gap-3 grid-cols-2">
            <KpiCard titulo="Deuda (estadías terminadas)" valor={formatUSD(cobrar.deuda.total)} tono={cobrar.deuda.total > 0 ? 'negativo' : 'neutro'} />
            <KpiCard titulo="A cobrar (en curso y futuras)" valor={formatUSD(cobrar.aCobrar.total)} detalle={`${cobrar.aCobrar.cantidad} reservas`} />
          </div>
          {cobrar.deuda.reservas.length === 0 ? (
            <p className="text-sm text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Sin deudas de estadías terminadas
            </p>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 text-sm">
              {deuda.map(r => (
                <Link key={r.id} href={`/reservas/${r.id}`} className="flex flex-wrap justify-between gap-x-3 px-4 py-2 hover:bg-slate-50">
                  <span className="text-slate-700">{r.nombre_pax}</span>
                  <span className="tabular-nums text-red-500 font-medium">{formatUSD(r.saldo_usd)}</span>
                  <span className="w-full text-xs text-slate-400">{r.fecha_entrada} – {r.fecha_salida}</span>
                </Link>
              ))}
              {cobrar.deuda.reservas.length > 5 && !verTodas && (
                <button onClick={() => setVerTodas(true)} className="w-full px-4 py-2 text-xs text-indigo-600 hover:bg-slate-50 cursor-pointer text-left">
                  Ver todas ({cobrar.deuda.reservas.length})
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
