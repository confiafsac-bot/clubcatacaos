import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  crearTokenOficina,
  getCookieNameOficina,
  hashPin,
  verificarTokenOficina,
} from '@/lib/oficina-auth';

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

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cookieName = getCookieNameOficina(id);
  const token = req.cookies.get(cookieName)?.value;
  const autenticado = verificarTokenOficina(token, id);
  return NextResponse.json({ autenticado });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'Configuración de Supabase incompleta.' }, { status: 500 });
  }

  const body = await req.json();
  const pin = String(body?.pin ?? '').trim();

  if (pin.length < 4) {
    return NextResponse.json({ error: 'Ingresa un PIN de al menos 4 dígitos.' }, { status: 400 });
  }

  const { data: comercio, error } = await supabase
    .from('comercios')
    .select('id, pin_caja_hash')
    .eq('id', id)
    .maybeSingle();

  if (error || !comercio) {
    return NextResponse.json({ error: 'Comercio no encontrado.' }, { status: 404 });
  }

  // Si aún no tiene PIN configurado en BD, lo fija en el primer acceso (MVP controlado)
  const pinHashEntrante = hashPin(pin);
  if (!comercio.pin_caja_hash) {
    const { error: updErr } = await supabase
      .from('comercios')
      .update({ pin_caja_hash: pinHashEntrante })
      .eq('id', id);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }
  } else if (comercio.pin_caja_hash !== pinHashEntrante) {
    return NextResponse.json({ error: 'PIN incorrecto.' }, { status: 401 });
  }

  const token = crearTokenOficina(id);
  const res = NextResponse.json({ ok: true, autenticado: true });
  res.cookies.set(getCookieNameOficina(id), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 12,
  });
  return res;
}