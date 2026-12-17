'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { ALERTA_LABEL, type Alerta, type TipoAlerta } from '@/lib/tablero'

export function AlertasSection({ alertas }: { alertas: Alerta[] }) {
  const [expandidos, setExpandidos] = useState<Set<TipoAlerta>>(new Set())
  const tipos = (Object.keys(ALERTA_LABEL) as TipoAlerta[]).filter(t => alertas.some(a => a.tipo === t))

  return (
    <section id="alertas" className="space-y-3 scroll-mt-4">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Alertas de datos ({alertas.length})</h2>
        <p className="text-xs text-slate-400">Desde julio 2026 · independiente del período · no modifican los números</p>
      </div>
      {alertas.length === 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-4 flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Sin alertas
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-xl divide-y divide-amber-100">
          {tipos.map(tipo => {
            const delTipo = alertas.filter(a => a.tipo === tipo)
            const visibles = expandidos.has(tipo) ? delTipo : delTipo.slice(0, 5)
            return visibles.map((a, i) => (
              <div key={`${tipo}-${i}`} className="flex items-start gap-2 px-4 py-2.5 text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-amber-800">{ALERTA_LABEL[tipo]}</p>
                  <p className="text-slate-600">{a.descripcion}</p>
                  {i === visibles.length - 1 && delTipo.length > visibles.length && (
                    <button onClick={() => setExpandidos(s => new Set(s).add(tipo))} className="text-xs text-amber-700 hover:underline cursor-pointer">
                      +{delTipo.length - visibles.length} más
                    </button>
                  )}
                </div>
                <Link href={a.href} className="text-xs text-indigo-600 hover:underline shrink-0">Corregir →</Link>
              </div>
            ))
          })}
        </div>
      )}
    </section>
  )
}
