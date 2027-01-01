import { NextRequest, NextResponse } from 'next/server';
import { verificarAdmin } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const auth = await verificarAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: 'Supabase no configurado.' }, { status: 500 });
  }

  const consultar = (columnaOrden: 'creado_en' | 'created_at') =>
    supabase
      .from('pagos_conciliacion')
      .select('*')
      .eq('estado', 'pendiente')
      .order(columnaOrden, { ascending: false, nullsFirst: false })
      .limit(50);

  let { data, error } = await consultar('creado_en');

  if (error && error.message.toLowerCase().includes('creado_en')) {
    const reintento = await consultar('created_at');
    data = reintento.data;
    error = reintento.error;
  }

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, pagos: Array.isArray(data) ? data : [] });
}