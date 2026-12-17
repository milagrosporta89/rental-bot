'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { hoyISO, mesLabel, toDDMMYYYY } from '@/lib/dates'
import { alertas, indicadoresPeriodo, MES_INICIO, porCobrar, reservadoFuturo, type DatosTablero } from '@/lib/tablero'
import { PeriodoSelector, type Periodo } from '@/components/tablero/PeriodoSelector'
import { ResultadoSection } from '@/components/tablero/ResultadoSection'
import { OperacionSection } from '@/components/tablero/OperacionSection'
import { CostosSection } from '@/components/tablero/CostosSection'
import { FuturoSection } from '@/components/tablero/FuturoSection'
import { EvolucionSection } from '@/components/tablero/EvolucionSection'
import { AlertasSection } from '@/components/tablero/AlertasSection'

const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/** Período desde la URL; lo inválido o fuera de rango cae a los defaults (jul 2026 .. mes en curso). */
function leerPeriodo(sp: URLSearchParams, mesActual: string): Periodo {
  const d = sp.get('desde') ?? ''
  const desde = MES_RE.test(d) && d >= MES_INICIO && d <= mesActual ? d : MES_INICIO
  const h = sp.get('hasta') ?? ''
  const hasta = MES_RE.test(h) && h >= desde && h <= mesActual ? h : mesActual
  return { desde, hasta, proyeccion: sp.get('proy') === '1' && hasta === mesActual }
}

function urlPeriodo({ desde, hasta, proyeccion }: Periodo, mesActual: string): string {
  const sp = new URLSearchParams()
  if (desde !== MES_INICIO) sp.set('desde', desde)
  if (hasta !== mesActual) sp.set('hasta', hasta)
  if (proyeccion) sp.set('proy', '1')
  const q = sp.toString()
  return q ? `?${q}` : '/tablero'
}

function Tablero() {
  const router = useRouter()
  const sp = useSearchParams()
  const hoy = hoyISO()
  const mesActual = hoy.slice(0, 7)
  const periodo = leerPeriodo(new URLSearchParams(sp.toString()), mesActual)
  const [datos, setDatos] = useState<DatosTablero | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(() => {
    fetch('/api/tablero-data')
      .then(async r => {
        const json = await r.json()
        if (!r.ok) throw new Error(json.error ?? 'Error al cargar los datos.')
        setDatos(json)
      })
      .catch(e => setError(e.message))
      .finally(() => setCargando(false))
  }, [])

  useEffect(cargar, [cargar])
  const reintentar = () => { setCargando(true); setError(''); cargar() }

  // Parámetros corregidos → URL limpia, sin agregar historial.
  const url = urlPeriodo(periodo, mesActual)
  const actual = sp.toString() ? `?${sp.toString()}` : '/tablero'
  useEffect(() => { if (url !== actual) router.replace(url) }, [url, actual, router])

  const calc = useMemo(() => datos && {
    ind: indicadoresPeriodo(datos, periodo.desde, periodo.hasta, periodo.proyeccion, hoy),
    futuro: reservadoFuturo(datos, hoy),
    cobrar: porCobrar(datos),
    alertas: alertas(datos, hoy),
  }, [datos, periodo.desde, periodo.hasta, periodo.proyeccion, hoy])

  const selector = (
    <PeriodoSelector
      {...periodo} mesActual={mesActual} disabled={!calc}
      sinMesesProyectados={!!calc && periodo.proyeccion && calc.ind.mesesProyectados === 0}
      onChange={p => router.replace(urlPeriodo(p, mesActual))}
    />
  )

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end sm:justify-between gap-3">
          <h1 className="text-lg font-semibold text-slate-800">Tablero</h1>
          {selector}
        </div>

        {cargando ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-400 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
          </div>
        ) : error || !calc ? (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex gap-3 max-w-md mx-auto">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="text-sm font-medium text-amber-800">No se pudo cargar el tablero</p>
              <p className="text-sm text-amber-700">{error || 'Error desconocido.'}</p>
              <Button variant="outline" size="sm" onClick={reintentar}>Reintentar</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <p className="text-sm text-slate-500">
                {mesLabel(periodo.desde)} – {mesLabel(periodo.hasta)} · promedio de {calc.ind.mesesReales} {calc.ind.mesesReales === 1 ? 'mes' : 'meses'}
                {calc.ind.mesesProyectados > 0 && ` · incluye ${calc.ind.mesesProyectados} ${calc.ind.mesesProyectados === 1 ? 'mes proyectado' : 'meses proyectados'}`}
              </p>
              {periodo.hasta === mesActual && (
                <p className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 text-xs rounded-md px-2 py-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {mesLabel(mesActual).split(' ')[0]} en curso: cuenta como mes entero y sus gastos pueden estar incompletos
                </p>
              )}
              {calc.alertas.length > 0 && (
                <a href="#alertas" className="block text-xs text-amber-700 hover:underline">{calc.alertas.length} alertas de datos ↓</a>
              )}
            </div>
            <ResultadoSection ind={calc.ind} />
            <OperacionSection r={calc.ind.ratios} />
            <CostosSection ind={calc.ind} />
            <FuturoSection hoy={toDDMMYYYY(hoy)} reservado={calc.futuro} cobrar={calc.cobrar} />
            <EvolucionSection
              serie={calc.ind.meses}
              promedios={calc.ind.conProyeccion?.promedios ?? calc.ind.promedios}
              ocupacion={calc.ind.ratios.ocupacion}
              conProyeccion={!!calc.ind.conProyeccion}
            />
            <AlertasSection alertas={calc.alertas} />
          </>
        )}
      </div>
    </div>
  )
}

export default function TableroPage() {
  return (
    <Suspense>
      <Tablero />
    </Suspense>
  )
}
