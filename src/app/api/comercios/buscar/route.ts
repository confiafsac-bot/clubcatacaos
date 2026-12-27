import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export async function GET(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) {
    return NextResponse.json(
      { error: 'Configuración de Supabase incompleta.' },
      { status: 500 }
    );
  }
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let query = supabase
    .from('comercios')
    .select('id, nombre, rubro, direccion, verificado, estado_operativo')
    .order('nombre', { ascending: true })
    .limit(20);
  if (q.length > 0) {
    query = query.ilike('nombre', `%${q}%`);
  }
  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ comercios: data ?? [] });
}
