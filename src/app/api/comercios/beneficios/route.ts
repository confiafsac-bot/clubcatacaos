import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const comercioId = req.nextUrl.searchParams.get('comercio_id')?.trim() || '';
  const soloActivos = req.nextUrl.searchParams.get('activos') === '1';

  if (!comercioId) {
    return NextResponse.json(
      { ok: false, error: 'El parámetro comercio_id es obligatorio.' },
      { status: 400 }
    );
  }

  let query = supabase
    .from('comercios_beneficios')
    .select('*')
    .eq('comercio_id', comercioId)
    .order('creado_en', { ascending: false });

  if (soloActivos) {
    query = query.eq('activo', true);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    beneficios: data ?? [],
  });
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const comercioId = String(body?.comercio_id ?? '').trim();
  const titulo = String(body?.titulo ?? '').trim();
  const descripcion = String(body?.descripcion ?? '').trim() || null;
  const descuentoPct = Math.min(
    100,
    Math.max(0, Number(body?.descuento_pct ?? 0) || 0)
  );

  if (!comercioId || !titulo) {
    return NextResponse.json(
      { ok: false, error: 'comercio_id y titulo son obligatorios.' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('comercios_beneficios')
    .insert({
      comercio_id: comercioId,
      titulo,
      descripcion,
      descuento_pct: descuentoPct,
      activo: true,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, beneficio: data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const id = String(body?.id ?? '').trim();
  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'El campo id es obligatorio.' },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  if (typeof body?.titulo === 'string') {
    const t = body.titulo.trim();
    if (!t) {
      return NextResponse.json(
        { ok: false, error: 'El título no puede estar vacío.' },
        { status: 400 }
      );
    }
    updates.titulo = t;
  }
  if (typeof body?.descripcion === 'string') {
    updates.descripcion = body.descripcion.trim() || null;
  }
  if (body?.descuento_pct !== undefined) {
    updates.descuento_pct = Math.min(
      100,
      Math.max(0, Number(body.descuento_pct) || 0)
    );
  }
  if (typeof body?.activo === 'boolean') {
    updates.activo = body.activo;
  }

  const { data, error } = await supabase
    .from('comercios_beneficios')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, beneficio: data });
}

export async function DELETE(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const id = req.nextUrl.searchParams.get('id')?.trim() || '';
  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'El parámetro id es obligatorio.' },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from('comercios_beneficios')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, eliminado: id });
}