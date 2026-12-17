'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { mesLabel } from '@/lib/dates'
import { formatUSD } from '@/lib/utils'
import { CATEGORIA_GASTO_LABEL } from '@/lib/types'
import { esFija, formatPct, META_MENSUAL_USD, type MesTablero } from '@/lib/tablero'

const C = {
  indigo800: '#3730a3', indigo700: '#4338ca', indigo600: '#4f46e5', indigo500: '#6366f1', indigo300: '#a5b4fc',
  slate300: '#cbd5e1', slate400: '#94a3b8', slate500: '#64748b',
  emerald600: '#059669', red500: '#ef4444', amber500: '#f59e0b',
  amber600: '#d97706', amber400: '#fbbf24', amber200: '#fde68a',
}
const VARIABLES = [
  { cat: 'limpieza', color: C.amber600 },
  { cat: 'lavanderia', color: C.amber400 },
  { cat: 'comision', color: C.amber200 },
]
const ESCALA_FIJOS = [C.indigo800, C.indigo700, C.indigo500, C.indigo300]

const IZQ = 40, DER = 100, ARR = 16, ABA = 30, ALTO = 200
const ABBR = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const usdCorto = (n: number) => Math.round(n).toLocaleString('es-AR')
const catLabel = (c: string) => CATEGORIA_GASTO_LABEL[c as keyof typeof CATEGORIA_GASTO_LABEL] ?? c

/** Paso "lindo" (1, 2, 2,5 o 5 × 10^k) para que [min, max] entre en 4 divisiones. */
function escalaLinda(minV: number, maxV: number): { min: number; max: number } {
  const crudo = (maxV - minV) / 4
  const p = 10 ** Math.floor(Math.log10(crudo))
  const paso = ([1, 2, 2.5, 5, 10].find(m => m * p >= crudo) ?? 10) * p
  const min = Math.floor(minV / paso) * paso
  return { min, max: Math.max(min + paso * 4, Math.ceil(maxV / paso) * paso) }
}
const miles = (v: number) => `${(v / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })}k`

interface Escala {
  x: (i: number) => number // centro de la columna i
  y: (v: number) => number
  id: string
  barra: number // ancho de barra según el ancho de columna
  fin: number // x donde termina el área del gráfico
}

interface MarcoProps {
  serie: MesTablero[]
  min: number
  max: number
  formatoY: (v: number) => string
  ariaLabel: string
  promedio: { valor: number; label: string }
  titulos: string[] // <title> por columna
  children: (e: Escala) => ReactNode
}

/** Ejes, grilla, etiquetas de meses, columnas con tooltip y línea de promedio — común a los 3 gráficos. */
function Marco({ serie, min, max, formatoY, ariaLabel, promedio, titulos, children }: MarcoProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  // Se mide el contenedor para que las columnas ocupen el ancho disponible sin escalar el texto.
  const ref = useRef<HTMLDivElement>(null)
  const [anchoCont, setAnchoCont] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setAnchoCont(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  const COL = Math.max(44, (anchoCont - IZQ - DER) / serie.length)
  const ancho = IZQ + serie.length * COL + DER
  const alto = ALTO - ARR - ABA
  const y = (v: number) => ARR + alto - ((v - min) / (max - min)) * alto
  const x = (i: number) => IZQ + i * COL + COL / 2
  const ticks = [0, 1, 2, 3, 4].map(k => min + ((max - min) * k) / 4)
  const barra = Math.min(28, COL * 0.35)
  const primerProy = serie.findIndex(m => m.proyectado)

  return (
    <div ref={ref} className="overflow-x-auto">
      <svg width={ancho} height={ALTO} viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label={ariaLabel} className="block">
        <defs>
          {Object.values(C).map(color => (
            <pattern key={color} id={`${id}-${color.slice(1)}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="white" />
              <line x1="0" y1="0" x2="0" y2="6" stroke={color} strokeWidth="3" />
            </pattern>
          ))}
        </defs>
        {serie.map((m, i) => m.proyectado && <rect key={m.mes} x={IZQ + i * COL} y={ARR} width={COL} height={alto} fill="#f8fafc" />)}
        {primerProy >= 0 && (
          <text x={IZQ + primerProy * COL + 4} y={ARR - 4} className="fill-slate-400" fontSize="10">proyección</text>
        )}
        {ticks.map(t => (
          <g key={t}>
            <line x1={IZQ} x2={ancho - DER} y1={y(t)} y2={y(t)} stroke="#f1f5f9" />
            <text x={IZQ - 4} y={y(t) + 3} textAnchor="end" fontSize="10" className="fill-slate-400">{formatoY(t)}</text>
          </g>
        ))}
        {min < 0 && <line x1={IZQ} x2={ancho - DER} y1={y(0)} y2={y(0)} stroke={C.slate300} />}
        {children({ x, y, id, barra, fin: ancho - DER })}
        <line x1={IZQ} x2={ancho - DER} y1={y(promedio.valor)} y2={y(promedio.valor)} stroke={C.slate500} strokeWidth="1.5" strokeDasharray="2 3" />
        <text x={ancho - DER + 4} y={y(promedio.valor) + 3} fontSize="10" className="fill-slate-500">{promedio.label}</text>
        {serie.map((m, i) => {
          const mes = Number(m.mes.slice(5))
          return (
            <g key={m.mes}>
              <text
                x={x(i)} y={ALTO - ABA + 14} textAnchor="middle" fontSize="10"
                className={m.proyectado ? 'fill-slate-400 italic' : 'fill-slate-500'}
              >
                {m.enCurso ? '• ' : ''}{ABBR[mes - 1]}
              </text>
              {(mes === 1 || i === 0) && (
                <text x={x(i)} y={ALTO - ABA + 26} textAnchor="middle" fontSize="9" className="fill-slate-400">{m.mes.slice(0, 4)}</text>
              )}
              <rect x={IZQ + i * COL} y={ARR} width={COL} height={alto} fill="transparent">
                <title>{titulos[i]}</title>
              </rect>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

const relleno = (e: Escala, m: MesTablero, color: string) => (m.proyectado ? `url(#${e.id}-${color.slice(1)})` : color)
const estiloMes = (m: MesTablero, color: string) => ({
  opacity: m.enCurso ? 0.6 : 1,
  stroke: m.proyectado ? color : undefined,
  strokeWidth: m.proyectado ? 1 : undefined,
})
const sufijoMes = (m: MesTablero) =>
  m.enCurso ? ' (en curso)' : m.proyectado ? ' (proyección: solo lo reservado + gastos estimados)' : ''

/** Polilínea que se corta donde el valor es null. */
function lineas(puntos: ({ x: number; y: number } | null)[]): string[] {
  const tramos: string[] = []
  let actual: string[] = []
  for (const p of puntos) {
    if (p) actual.push(`${p.x},${p.y}`)
    else if (actual.length) { tramos.push(actual.join(' ')); actual = [] }
  }
  if (actual.length) tramos.push(actual.join(' '))
  return tramos
}

function Leyenda({ items, serie }: { items: { label: string; color: string; linea?: boolean }[]; serie: MesTablero[] }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 mt-2">
      {items.map(it => (
        <span key={it.label} className="flex items-center gap-1">
          <span className={it.linea ? 'w-3 h-0.5' : 'w-2.5 h-2.5 rounded-sm'} style={{ background: it.color }} /> {it.label}
        </span>
      ))}
      {serie.some(m => m.enCurso) && <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-slate-500 opacity-60" /> en curso</span>}
      {serie.some(m => m.proyectado) && (
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm border border-slate-500" style={{ background: 'repeating-linear-gradient(45deg, #64748b 0 2px, white 2px 4px)' }} /> proyección
        </span>
      )}
    </div>
  )
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
      <p className="text-xs text-slate-500 mb-1">{titulo}</p>
      {children}
    </div>
  )
}

function GraficoResultado({ serie, promedio, conProy }: { serie: MesTablero[]; promedio: number; conProy: boolean }) {
  const valores = serie.flatMap(m => [m.facturado, m.gastos, m.resultado])
  const { min, max } = escalaLinda(Math.min(0, promedio, ...valores), Math.max(1000, META_MENSUAL_USD, promedio, ...valores))
  return (
    <Tarjeta titulo="Facturado vs gastos y resultado (USD)">
      <Marco
        serie={serie} min={min} max={max} formatoY={miles}
        ariaLabel="Facturado, gastos y resultado por mes"
        promedio={{ valor: promedio, label: `${conProy ? 'Prom. c/proy.' : 'Prom.'} ${usdCorto(promedio)}` }}
        titulos={serie.map(m => `${mesLabel(m.mes)}${sufijoMes(m)} · Facturado ${formatUSD(m.facturado)} · Gastos ${formatUSD(m.gastos)} · Resultado ${formatUSD(m.resultado)}`)}
      >
        {e => {
          const ancho = e.barra * 0.6
          const reales = serie.filter(m => !m.proyectado).length
          const pts = serie.map((m, i) => ({ x: e.x(i), y: e.y(m.resultado) }))
          return (
            <>
              {serie.map((m, i) => (
                <g key={m.mes}>
                  <rect x={e.x(i) - ancho - 1} width={ancho} y={e.y(Math.max(0, m.facturado))} height={Math.abs(e.y(0) - e.y(m.facturado))} fill={relleno(e, m, C.indigo600)} style={estiloMes(m, C.indigo600)} />
                  <rect x={e.x(i) + 1} width={ancho} y={e.y(Math.max(0, m.gastos))} height={Math.abs(e.y(0) - e.y(m.gastos))} fill={relleno(e, m, C.slate300)} style={estiloMes(m, C.slate400)} />
                </g>
              ))}
              <line x1={IZQ} x2={e.fin} y1={e.y(META_MENSUAL_USD)} y2={e.y(META_MENSUAL_USD)} stroke={C.amber500} strokeDasharray="4 4" />
              <text x={e.fin + 4} y={e.y(META_MENSUAL_USD) + 3} fontSize="10" fill={C.amber500}>Meta {usdCorto(META_MENSUAL_USD)}</text>
              <polyline points={pts.slice(0, reales).map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={C.emerald600} strokeWidth="2" />
              {reales < serie.length && (
                <polyline points={pts.slice(Math.max(0, reales - 1)).map(p => `${p.x},${p.y}`).join(' ')} fill="none" stroke={C.emerald600} strokeWidth="2" strokeDasharray="4 3" />
              )}
              {serie.map((m, i) => <circle key={m.mes} cx={pts[i].x} cy={pts[i].y} r="3" fill={m.resultado < 0 ? C.red500 : C.emerald600} />)}
            </>
          )
        }}
      </Marco>
      <Leyenda serie={serie} items={[
        { label: 'Facturado', color: C.indigo600 }, { label: 'Gastos', color: C.slate300 },
        { label: 'Resultado', color: C.emerald600, linea: true }, { label: 'Meta', color: C.amber500, linea: true },
        { label: 'Promedio del período', color: C.slate500, linea: true },
      ]} />
    </Tarjeta>
  )
}

function GraficoOcupacion({ serie, ocupacion }: { serie: MesTablero[]; ocupacion: number | null }) {
  const max = Math.max(100, Math.ceil(Math.max(0, ...serie.map(m => m.equilibrio ?? 0)) / 10) * 10)
  return (
    <Tarjeta titulo="Ocupación y ocupación de equilibrio (%)">
      <Marco
        serie={serie} min={0} max={max} formatoY={v => `${Math.round(v)}%`}
        ariaLabel="Ocupación por mes con ocupación de equilibrio"
        promedio={{ valor: ocupacion ?? 0, label: `Período ${formatPct(ocupacion)}` }}
        titulos={serie.map(m => m.proyectado
          ? `${mesLabel(m.mes)}${sufijoMes(m)} · sin dato`
          : `${mesLabel(m.mes)}${sufijoMes(m)} · Ocupación ${formatPct(m.ocupacion)} · Equilibrio ${formatPct(m.equilibrio)} · ${m.noches} de ${m.disponibles} noches`)}
      >
        {e => (
          <>
            {serie.map((m, i) => {
              if (m.ocupacion == null) return null
              const color = m.equilibrio != null && m.ocupacion < m.equilibrio ? C.indigo300 : C.indigo600
              return <rect key={m.mes} x={e.x(i) - e.barra / 2} width={e.barra} y={e.y(m.ocupacion)} height={e.y(0) - e.y(m.ocupacion)} fill={color} style={estiloMes(m, color)} />
            })}
            {lineas(serie.map((m, i) => (m.equilibrio == null ? null : { x: e.x(i), y: e.y(m.equilibrio) }))).map(pts => (
              <polyline key={pts} points={pts} fill="none" stroke={C.amber500} strokeWidth="2" strokeDasharray="4 3" />
            ))}
            {serie.map((m, i) => m.equilibrio != null && <circle key={m.mes} cx={e.x(i)} cy={e.y(m.equilibrio)} r="2.5" fill={C.amber500} />)}
          </>
        )}
      </Marco>
      <Leyenda serie={serie.filter(m => !m.proyectado)} items={[
        { label: 'Ocupación', color: C.indigo600 }, { label: 'Debajo del equilibrio', color: C.indigo300 },
        { label: 'Equilibrio', color: C.amber500, linea: true }, { label: 'Ocupación del período', color: C.slate500, linea: true },
      ]} />
    </Tarjeta>
  )
}

function GraficoGastosRubro({ serie, promedio, conProy }: { serie: MesTablero[]; promedio: number; conProy: boolean }) {
  const totalesFijos = new Map<string, number>()
  for (const m of serie) for (const [c, v] of Object.entries(m.gastosPorCategoria)) if (esFija(c)) totalesFijos.set(c, (totalesFijos.get(c) ?? 0) + v)
  const top = [...totalesFijos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c], i) => ({ cat: c, color: ESCALA_FIJOS[i] }))
  const segmentos = (m: MesTablero) => {
    if (m.proyectado) return [{ label: 'Fijos estimados', valor: m.gastoFijo, color: C.slate400 }, { label: 'Variables estimados', valor: m.gastoVariable, color: C.amber400 }]
    const g = m.gastosPorCategoria
    const enTop = top.reduce((s, t) => s + (g[t.cat] ?? 0), 0)
    return [
      ...top.map(t => ({ label: catLabel(t.cat), valor: g[t.cat] ?? 0, color: t.color })),
      { label: 'Otros fijos', valor: m.gastoFijo - enTop, color: C.slate400 },
      ...VARIABLES.map(v => ({ label: catLabel(v.cat), valor: g[v.cat] ?? 0, color: v.color })),
    ]
  }
  const { max } = escalaLinda(0, Math.max(1000, promedio, ...serie.map(m => m.gastos)))

  return (
    <Tarjeta titulo="Gastos por rubro (USD)">
      <Marco
        serie={serie} min={0} max={max} formatoY={miles}
        ariaLabel="Gastos por rubro apilados por mes"
        promedio={{ valor: promedio, label: `${conProy ? 'Prom. c/proy.' : 'Prom.'} ${usdCorto(promedio)}` }}
        titulos={serie.map(m => `${mesLabel(m.mes)}${sufijoMes(m)} · Total ${formatUSD(m.gastos)}${segmentos(m).filter(s => s.valor > 0).map(s => ` · ${s.label} ${formatUSD(s.valor)}`).join('')}`)}
      >
        {e => serie.map((m, i) => {
          let acumulado = 0
          return (
            <g key={m.mes}>
              {segmentos(m).map((s, k) => {
                if (s.valor <= 0) return null
                const y0 = e.y(acumulado)
                acumulado += s.valor
                const esPrimerVariable = m.proyectado ? k === 1 : k === top.length + 1
                return (
                  <g key={s.label}>
                    <rect x={e.x(i) - e.barra / 2} width={e.barra} y={e.y(acumulado)} height={y0 - e.y(acumulado)} fill={relleno(e, m, s.color)} style={estiloMes(m, s.color)} />
                    {esPrimerVariable && <line x1={e.x(i) - e.barra / 2} x2={e.x(i) + e.barra / 2} y1={y0} y2={y0} stroke="white" strokeWidth="2" />}
                  </g>
                )
              })}
            </g>
          )
        })}
      </Marco>
      <div className="text-xs text-slate-500 mt-2 space-y-1">
        <Leyenda serie={serie} items={[{ label: 'Fijos:', color: 'transparent' }, ...top.map(t => ({ label: catLabel(t.cat), color: t.color })), { label: 'Otros fijos', color: C.slate400 }]} />
        <Leyenda serie={[]} items={[{ label: 'Variables:', color: 'transparent' }, ...VARIABLES.map(v => ({ label: catLabel(v.cat), color: v.color }))]} />
      </div>
    </Tarjeta>
  )
}

interface Props {
  serie: MesTablero[]
  promedios: { resultado: number; gastos: number }
  ocupacion: number | null
  conProyeccion: boolean
}

export function EvolucionSection({ serie, promedios, ocupacion, conProyeccion }: Props) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-slate-700">Mes a mes</h2>
        <p className="text-xs text-slate-400">Contexto del período: la línea punteada es el promedio</p>
      </div>
      <GraficoResultado serie={serie} promedio={promedios.resultado} conProy={conProyeccion} />
      <div className="grid gap-3 lg:grid-cols-2">
        <GraficoOcupacion serie={serie} ocupacion={ocupacion} />
        <GraficoGastosRubro serie={serie} promedio={promedios.gastos} conProy={conProyeccion} />
      </div>
    </section>
  )
}
