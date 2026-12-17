import { calcularNoches, esTerminada, toISO } from './dates'
import { esDeContabilidadNueva, INICIO_CONTABILIDAD } from './cuentaPaola'
import { CATEGORIA_GASTO_LABEL, type Gasto, type Ingreso, type Reserva } from './types'

/** Meta de resultado global: USD 1.500 limpios por casa por mes, sin importar corto o largo. */
export const CASAS = 5
export const META_MENSUAL_USD = 1500 * CASAS
/** Una reserva confirmada de 28 noches o más es alquiler largo. */
const MIN_NOCHES_LARGO = 28
export const MES_INICIO = INICIO_CONTABILIDAD.slice(0, 7)
const MESES_PROYECCION = 3

export const GASTOS_VARIABLES = ['limpieza', 'lavanderia', 'comision']
/** Fijos para la alerta de recurrente repetido (no 'marketing', 'otro', etc., que pueden repetirse). */
const RECURRENTES = ['expensas', 'internet', 'luz', 'gas', 'jardinero']

export interface DatosTablero {
  reservas: Reserva[]
  ingresos: Ingreso[]
  gastos: Gasto[]
}

export interface MesTablero {
  mes: string // YYYY-MM
  enCurso: boolean
  proyectado: boolean
  facturado: number
  facturadoLargo: number
  cobrado: number
  gastos: number
  gastoFijo: number
  gastoVariable: number
  gastosPorCategoria: Record<string, number> // vacío en meses proyectados (gasto estimado por regla)
  resultado: number
  noches: number // noches cortas ocupadas (sin alquiler largo)
  disponibles: number
  ocupacion: number | null // % — null en meses proyectados
  equilibrio: number | null // %
}

export interface Totales {
  facturado: number
  facturadoLargo: number
  cobrado: number
  gastos: number
  gastoFijo: number
  gastoVariable: number
  resultado: number
}

const div = (a: number, b: number): number | null => (b > 0 ? a / b : null)

export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

/** Meses YYYY-MM de desde a hasta inclusive. */
export function rangoMeses(desde: string, hasta: string): string[] {
  const meses: string[] = []
  for (let m = desde; m <= hasta; m = sumarMeses(m, 1)) meses.push(m)
  return meses
}

const diasDelMes = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

const sumarDias = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const esFija = (categoria: string) => !GASTOS_VARIABLES.includes(categoria)

interface Estadia {
  reserva: Reserva
  entrada: string // ISO
  noches: number
  tarifa: number // USD por noche
  largo: boolean
  nochesISO: string[]
}

/** Reservas confirmadas con al menos una noche desde el inicio de la contabilidad. */
function estadias(reservas: Reserva[]): Estadia[] {
  return reservas
    .filter(r => r.estado_reserva === 'confirmada' && toISO(r.fecha_salida) > INICIO_CONTABILIDAD)
    .map(r => {
      const entrada = toISO(r.fecha_entrada)
      const noches = calcularNoches(r.fecha_entrada, r.fecha_salida)
      return {
        reserva: r,
        entrada,
        noches,
        tarifa: noches > 0 ? (r.monto_total_usd ?? 0) / noches : 0,
        largo: noches >= MIN_NOCHES_LARGO,
        nochesISO: Array.from({ length: Math.max(noches, 0) }, (_, i) => sumarDias(entrada, i)),
      }
    })
}

/** Movimientos reales de un mes (sin estimar nada). */
function mesReal(mes: string, est: Estadia[], datos: DatosTablero, mesActual: string): MesTablero {
  let facturado = 0, facturadoLargo = 0, noches = 0, nochesLargo = 0
  for (const e of est) {
    const n = e.nochesISO.filter(d => d.startsWith(mes)).length
    facturado += n * e.tarifa
    if (e.largo) { facturadoLargo += n * e.tarifa; nochesLargo += n } else noches += n
  }
  const cobrado = datos.ingresos.reduce((s, i) => (toISO(i.fecha).startsWith(mes) ? s + (i.monto_usd ?? 0) : s), 0)
  const gastosPorCategoria: Record<string, number> = {}
  let gastoFijo = 0, gastoVariable = 0
  for (const g of datos.gastos) {
    if (!toISO(g.fecha).startsWith(mes) || g.monto_usd == null) continue
    gastosPorCategoria[g.categoria] = (gastosPorCategoria[g.categoria] ?? 0) + g.monto_usd
    if (esFija(g.categoria)) gastoFijo += g.monto_usd
    else gastoVariable += g.monto_usd
  }
  const disponibles = diasDelMes(mes) * CASAS - nochesLargo
  const facturadoCorto = facturado - facturadoLargo
  return {
    mes, enCurso: mes === mesActual, proyectado: false,
    facturado, facturadoLargo, cobrado, gastos: gastoFijo + gastoVariable, gastoFijo, gastoVariable, gastosPorCategoria,
    resultado: facturado - gastoFijo - gastoVariable,
    noches, disponibles,
    ocupacion: div(noches * 100, disponibles),
    equilibrio: equilibrio(gastoFijo, div(facturadoCorto, noches), div(gastoVariable, noches), disponibles),
  }
}

/** % de noches disponibles que hay que ocupar para cubrir los fijos. null si no se puede calcular. */
function equilibrio(fijo: number, tarifa: number | null, variablePorNoche: number | null, disponibles: number): number | null {
  if (tarifa == null || variablePorNoche == null || tarifa <= variablePorNoche || disponibles <= 0) return null
  return (fijo / (tarifa - variablePorNoche) / disponibles) * 100
}

function sumar(meses: MesTablero[]): Totales {
  const t: Totales = { facturado: 0, facturadoLargo: 0, cobrado: 0, gastos: 0, gastoFijo: 0, gastoVariable: 0, resultado: 0 }
  for (const m of meses) for (const k of Object.keys(t) as (keyof Totales)[]) t[k] += m[k]
  return t
}

function promediar(t: Totales, n: number): Totales {
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / n])) as unknown as Totales
}

function mediana(xs: number[]): number | null {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function indicadoresPeriodo(datos: DatosTablero, desde: string, hasta: string, proyeccion: boolean, hoy: string) {
  const mesActual = hoy.slice(0, 7)
  const est = estadias(datos.reservas)
  const reales = rangoMeses(desde, hasta).map(m => mesReal(m, est, datos, mesActual))

  // Proyección: meses futuros con al menos una noche confirmada; gastos estimados con los meses cerrados.
  const proyectados: MesTablero[] = []
  if (proyeccion && hasta === mesActual) {
    const cerrados = rangoMeses(MES_INICIO, sumarMeses(mesActual, -1)).map(m => mesReal(m, est, datos, mesActual))
    const base = sumar(cerrados)
    const fijoEstimado = div(base.gastoFijo, cerrados.length) ?? 0
    const variablePorNoche = div(base.gastoVariable, cerrados.reduce((s, m) => s + m.noches, 0)) ?? 0
    for (let i = 1; i <= MESES_PROYECCION; i++) {
      const m = mesReal(sumarMeses(mesActual, i), est, datos, mesActual)
      if (m.noches === 0 && m.facturadoLargo === 0) continue
      const gastoVariable = variablePorNoche * m.noches
      proyectados.push({
        ...m, proyectado: true, cobrado: 0, gastoFijo: fijoEstimado, gastoVariable, gastos: fijoEstimado + gastoVariable,
        gastosPorCategoria: {}, resultado: m.facturado - fijoEstimado - gastoVariable, ocupacion: null, equilibrio: null,
      })
    }
  }

  const totales = sumar(reales)
  const margen = div(totales.resultado * 100, totales.facturado)
  const todos = [...reales, ...proyectados]
  const totalesConProy = sumar(todos)

  // Ratios: solo meses reales, con las sumas del período, sin alquiler largo.
  const nochesOcupadas = reales.reduce((s, m) => s + m.noches, 0)
  const nochesDisponibles = reales.reduce((s, m) => s + m.disponibles, 0)
  const facturadoCorto = totales.facturado - totales.facturadoLargo
  const desdeISO = `${desde}-01`
  const hastaISO = `${sumarMeses(hasta, 1)}-01`
  const nochesEstadias = est.filter(e => !e.largo && e.entrada >= desdeISO && e.entrada < hastaISO).map(e => e.noches)
  const tarifa = div(facturadoCorto, nochesOcupadas)
  const fijoPorNoche = div(totales.gastoFijo, nochesOcupadas)
  const variablePorNoche = div(totales.gastoVariable, nochesOcupadas)
  const variablePorEstadia = div(totales.gastoVariable, nochesEstadias.length)
  const estadiaMediana = mediana(nochesEstadias)

  return {
    meses: todos,
    mesesReales: reales.length,
    mesesProyectados: proyectados.length,
    totales,
    promedios: promediar(totales, reales.length),
    margen,
    conProyeccion: proyectados.length > 0
      ? { totales: totalesConProy, promedios: promediar(totalesConProy, todos.length), margen: div(totalesConProy.resultado * 100, totalesConProy.facturado) }
      : null,
    ratios: {
      nochesOcupadas,
      nochesDisponibles,
      ocupacion: div(nochesOcupadas * 100, nochesDisponibles),
      tarifa,
      ingresoPorNocheDisponible: div(facturadoCorto, nochesDisponibles),
      estadias: nochesEstadias.length,
      estadiaMediana,
      fijoPorNoche,
      variablePorNoche,
      costoEstadiaTipica: fijoPorNoche != null && estadiaMediana != null && variablePorEstadia != null
        ? fijoPorNoche * estadiaMediana + variablePorEstadia : null,
      ocupacionEquilibrio: equilibrio(totales.gastoFijo, tarifa, variablePorNoche, nochesDisponibles),
    },
  }
}

export type IndicadoresPeriodo = ReturnType<typeof indicadoresPeriodo>

/** Noches y USD confirmados en [mañana, hoy + N días], con el alquiler largo aparte. */
export function reservadoFuturo(datos: DatosTablero, hoy: string) {
  const est = estadias(datos.reservas)
  return ([30, 60, 90] as const).map(dias => {
    const hastaISO = sumarDias(hoy, dias)
    const r = { dias, noches: 0, usd: 0, nochesLargo: 0, usdLargo: 0 }
    for (const e of est) {
      const n = e.nochesISO.filter(d => d > hoy && d <= hastaISO).length
      if (e.largo) { r.nochesLargo += n; r.usdLargo += n * e.tarifa } else { r.noches += n; r.usd += n * e.tarifa }
    }
    return r
  })
}

/** Saldos pendientes de reservas confirmadas: deuda (terminadas) vs a cobrar (en curso o futuras). */
export function porCobrar(datos: DatosTablero) {
  const conSaldo = estadias(datos.reservas).map(e => e.reserva).filter(r => (r.saldo_usd ?? 0) > 0)
  const deuda = conSaldo.filter(r => esTerminada(r.fecha_salida)).sort((a, b) => b.saldo_usd - a.saldo_usd)
  const aCobrar = conSaldo.filter(r => !esTerminada(r.fecha_salida))
  return {
    deuda: { total: deuda.reduce((s, r) => s + r.saldo_usd, 0), reservas: deuda },
    aCobrar: { total: aCobrar.reduce((s, r) => s + r.saldo_usd, 0), cantidad: aCobrar.length },
  }
}

export type TipoAlerta = 'duplicado' | 'recurrente_repetido' | 'mes_sin_recurrente' | 'adelanto_sin_resolver' | 'monto_sin_usd' | 'categoria_desconocida'

export interface Alerta {
  tipo: TipoAlerta
  descripcion: string
  href: string
}

export const ALERTA_LABEL: Record<TipoAlerta, string> = {
  duplicado: 'Gasto posiblemente duplicado',
  recurrente_repetido: 'Gasto recurrente repetido en el mes',
  mes_sin_recurrente: 'Mes sin gasto recurrente',
  adelanto_sin_resolver: 'Adelanto de reserva cancelada sin resolver',
  monto_sin_usd: 'Monto sin USD',
  categoria_desconocida: 'Categoría de gasto desconocida',
}

const categoriaLabel = (c: string) => CATEGORIA_GASTO_LABEL[c as keyof typeof CATEGORIA_GASTO_LABEL] ?? c
const usd = (n: number | null) => (n == null ? 'sin USD' : `USD ${Math.ceil(n).toLocaleString('es-AR')}`)
const hrefGasto = (g: Gasto) => `/gastos/nuevo?edit=${g.id}`

function agrupar<T>(xs: T[], clave: (x: T) => string): T[][] {
  const grupos = new Map<string, T[]>()
  for (const x of xs) grupos.set(clave(x), [...(grupos.get(clave(x)) ?? []), x])
  return [...grupos.values()]
}

/** Datos sospechosos desde el inicio de la contabilidad (independiente del período). Solo informan. */
export function alertas(datos: DatosTablero, hoy: string): Alerta[] {
  const gastos = datos.gastos.filter(g => toISO(g.fecha) >= INICIO_CONTABILIDAD)
  const reservasPorId = new Map(datos.reservas.map(r => [r.id, r]))
  const ingresos = datos.ingresos.filter(i => esDeContabilidadNueva(i.fecha, i.id_reserva, reservasPorId))
  const out: Alerta[] = []
  const conUsd = gastos.filter(g => g.monto_usd != null)

  for (const grupo of agrupar(conUsd, g => `${toISO(g.fecha)}|${g.monto_usd}|${g.categoria}`)) {
    if (grupo.length < 2) continue
    const g = grupo[0]
    out.push({ tipo: 'duplicado', descripcion: `${g.fecha} · ${categoriaLabel(g.categoria)} · ${usd(g.monto_usd)} · ${grupo.length} veces`, href: hrefGasto(grupo[1]) })
  }

  const recurrentes = conUsd.filter(g => RECURRENTES.includes(g.categoria))
  for (const grupo of agrupar(recurrentes, g => `${toISO(g.fecha).slice(0, 7)}|${g.monto_usd}|${g.categoria}`)) {
    // Si todos son de la misma fecha ya salen como duplicado.
    if (grupo.length < 2 || new Set(grupo.map(g => g.fecha)).size < 2) continue
    const g = grupo[0]
    out.push({ tipo: 'recurrente_repetido', descripcion: `${grupo.map(x => x.fecha).join(', ')} · ${categoriaLabel(g.categoria)} · ${usd(g.monto_usd)}`, href: hrefGasto(grupo[1]) })
  }

  for (const mes of rangoMeses(MES_INICIO, sumarMeses(hoy.slice(0, 7), -1))) {
    for (const c of ['expensas', 'internet']) {
      if (!gastos.some(g => g.categoria === c && toISO(g.fecha).startsWith(mes))) {
        out.push({ tipo: 'mes_sin_recurrente', descripcion: `${mes.slice(5)}/${mes.slice(0, 4)} · sin ${categoriaLabel(c)}`, href: '/gastos' })
      }
    }
  }

  for (const i of ingresos) {
    const r = i.id_reserva ? reservasPorId.get(i.id_reserva) : undefined
    if (i.tipo_movimiento === 'adelanto' && r?.estado_reserva === 'cancelada' && i.resolucion_cancelacion == null) {
      out.push({ tipo: 'adelanto_sin_resolver', descripcion: `${i.fecha} · reserva ${r.id} (${r.nombre_pax}) · ${usd(i.monto_usd)}`, href: `/reservas/${r.id}` })
    }
  }

  for (const g of gastos) if (g.monto_usd == null) out.push({ tipo: 'monto_sin_usd', descripcion: `Gasto ${g.fecha} · ${categoriaLabel(g.categoria)}`, href: hrefGasto(g) })
  for (const i of ingresos) if (i.monto_usd == null) out.push({ tipo: 'monto_sin_usd', descripcion: `Ingreso ${i.fecha} · ${i.quien_pago}`, href: i.id_reserva ? `/reservas/${i.id_reserva}` : '/ingresos' })

  for (const g of gastos) if (!(g.categoria in CATEGORIA_GASTO_LABEL)) out.push({ tipo: 'categoria_desconocida', descripcion: `${g.fecha} · "${g.categoria}" · ${usd(g.monto_usd)}`, href: hrefGasto(g) })

  return out
}

export const formatPct = (x: number | null) => (x == null ? '—' : `${Math.round(x)}%`)
