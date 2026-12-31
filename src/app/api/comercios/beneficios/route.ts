import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function normalizarImagenUrl(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const val = String(raw).trim();
  if (!val) return null;
  if (val.startsWith('/') || /^https?:\/\//i.test(val)) {
    return val;
  }
  return null;
}

function esErrorColumnaFaltante(mensaje: string | undefined): boolean {
  if (!mensaje) return false;
  const m = mensaje.toLowerCase();
  return m.includes('imagen_url') && (m.includes('column') || m.includes('schema cache'));
}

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

  let query = supabase
    .from('comercios_beneficios')
    .select('*')
    .order('creado_en', { ascending: false });

  if (comercioId) {
    query = query.eq('comercio_id', comercioId);
  } else {
    query = query.limit(100);
  }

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

  const filas = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
  const comercioIds = Array.from(
    new Set(
      filas
        .map((row) => String(row.comercio_id ?? '').trim())
        .filter(Boolean)
    )
  );

  const nombresComercio = new Map<string, string>();
  if (comercioIds.length > 0) {
    const { data: comercios } = await supabase
      .from('comercios')
      .select('id, nombre')
      .in('id', comercioIds);

    if (Array.isArray(comercios)) {
      for (const c of comercios as Array<{ id?: string; nombre?: string }>) {
        if (c.id) nombresComercio.set(String(c.id), String(c.nombre ?? 'Negocio Aliado'));
      }
    }
  }

  const beneficios = filas.map((row) => ({
    ...row,
    comercio_nombre:
      nombresComercio.get(String(row.comercio_id ?? '')) ?? 'Negocio Aliado',
  }));

  return NextResponse.json({
    ok: true,
    beneficios,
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
  const imagenUrl = normalizarImagenUrl(body?.imagen_url) ?? null;

  if (!comercioId || !titulo) {
    return NextResponse.json(
      { ok: false, error: 'comercio_id y titulo son obligatorios.' },
      { status: 400 }
    );
  }

  const payloadBase: Record<string, unknown> = {
    comercio_id: comercioId,
    titulo,
    descripcion,
    descuento_pct: descuentoPct,
    activo: true,
  };

  let { data, error } = await supabase
    .from('comercios_beneficios')
    .insert({ ...payloadBase, imagen_url: imagenUrl })
    .select('*')
    .single();

  if (error && esErrorColumnaFaltante(error.message)) {
    const retry = await supabase
      .from('comercios_beneficios')
      .insert(payloadBase)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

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

  const imagenNormalizada = normalizarImagenUrl(body?.imagen_url);
  if (imagenNormalizada !== undefined) {
    updates.imagen_url = imagenNormalizada;
  }

  let { data, error } = await supabase
    .from('comercios_beneficios')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error && 'imagen_url' in updates && esErrorColumnaFaltante(error.message)) {
    const { imagen_url: _omit, ...updatesSinFoto } = updates;
    const retry = await supabase
      .from('comercios_beneficios')
      .update(updatesSinFoto)
      .eq('id', id)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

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