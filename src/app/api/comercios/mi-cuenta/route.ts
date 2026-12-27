import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id')?.trim();

  if (!id) {
    return NextResponse.json(
      { error: 'Falta el id del comercio.' },
      { status: 400 }
    );
  }

  const { data: comercio, error } = await supabase
    .from('comercios')
    .select(
      'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!comercio) {
    return NextResponse.json(
      { error: 'Comercio no encontrado.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ comercio });
}

export async function PATCH(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const id = String(body.id ?? '').trim();

    if (!id) {
      return NextResponse.json(
        { error: 'Falta el id del comercio.' },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (typeof body.nombre === 'string' && body.nombre.trim()) {
      updates.nombre = body.nombre.trim();
    }
    if (typeof body.direccion === 'string') {
      updates.direccion = body.direccion.trim() || null;
    }
    if (typeof body.whatsapp === 'string') {
      updates.whatsapp = body.whatsapp.trim() || null;
    }
    if (typeof body.descripcion === 'string') {
      updates.descripcion = body.descripcion.trim() || null;
    }
    if (typeof body.precio_referencia === 'string') {
      updates.precio_referencia = body.precio_referencia.trim() || null;
    }
    if (typeof body.logo_url === 'string' || body.logo_url === null) {
      updates.logo_url = body.logo_url ? body.logo_url.trim() : null;
    }
    if (Array.isArray(body.fotos_urls)) {
      updates.fotos_urls = body.fotos_urls
        .filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        .map((u: string) => u.trim());
    }

    const { data: comercio, error } = await supabase
      .from('comercios')
      .update(updates)
      .eq('id', id)
      .select(
        'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago'
      )
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, comercio });
  } catch {
    return NextResponse.json(
      { error: 'No se pudieron guardar los cambios.' },
      { status: 400 }
    );
  }
}