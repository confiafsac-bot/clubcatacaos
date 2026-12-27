import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getCookieNameOficina, verificarTokenOficina } from '@/lib/oficina-auth';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; ofertaId: string }> }
) {
  const { id, ofertaId } = await context.params;
  const token = req.cookies.get(getCookieNameOficina(id))?.value;
  if (!verificarTokenOficina(token, id)) {
    return NextResponse.json({ error: 'Sesión de oficina no autorizada.' }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'Configuración de Supabase incompleta.' }, { status: 500 });
  }

  const body = await req.json();
  const activa = Boolean(body?.activa);

  const { data, error } = await supabase
    .from('ofertas_comercio')
    .update({ activa })
    .eq('id', ofertaId)
    .eq('comercio_id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ oferta: data });
}