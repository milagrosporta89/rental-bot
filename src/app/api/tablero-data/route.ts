import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Solo lectura. Las fechas son texto DD/MM/YYYY, así que el corte por INICIO_CONTABILIDAD se hace en lib/tablero.ts.
export async function GET() {
  const supabase = createAdminClient()
  const [reservas, ingresos, gastos] = await Promise.all([
    supabase.from('reservas').select('*'),
    supabase.from('ingresos').select('*'),
    supabase.from('gastos').select('*'),
  ])
  const error = reservas.error ?? ingresos.error ?? gastos.error
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ reservas: reservas.data, ingresos: ingresos.data, gastos: gastos.data })
}
