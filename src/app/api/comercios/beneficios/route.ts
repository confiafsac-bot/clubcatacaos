import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const AREAS_VALIDAS = new Set([
  'beneficios',
  'experiencias',
  'familia',
  'empresarial',
  'cultura',
  'deporte',
  'social',
  'comunidad',
]);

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

function normalizarAreas(raw: unknown, tipo: string): string[] {
  const lista = Array.isArray(raw)
    ? raw
        .map((x) => String(x ?? '').trim().toLowerCase())
        .filter((x) => AREAS_VALIDAS.has(x))
    : [];
  if (lista.length > 0) return Array.from(new Set(lista));
  if (tipo === 'experiencia') return ['experiencias', 'familia'];
  if (tipo === 'taller') return ['cultura'];
  if (tipo === 'campeonato') return ['deporte'];
  if (tipo === 'campana') return ['social'];
  if (tipo === 'convocatoria' || tipo === 'noticia') return ['comunidad'];
  return ['beneficios'];
}

function esErrorColumnaFaltante(mensaje: string | undefined): boolean {
  if (!mensaje) return false;
  const m = mensaje.toLowerCase();
  return (
    (m.includes('column') || m.includes('schema cache')) &&
    (m.includes('imagen_url') ||
      m.includes('areas') ||
      m.includes('tipo') ||
      m.includes('en_agenda') ||
      m.includes('fecha_evento') ||
      m.includes('lugar_evento') ||
      m.includes('cupo'))
  );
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
  const areaFiltro = req.nextUrl.searchParams.get('area')?.trim().toLowerCase() || '';
  const soloAgenda = req.nextUrl.searchParams.get('en_agenda') === '1';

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

  if (soloAgenda) {
    query = query.eq('en_agenda', true);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  let filas = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];

  if (areaFiltro && AREAS_VALIDAS.has(areaFiltro)) {
    filas = filas.filter((row) => {
      const tipoRow = String(row.tipo ?? 'beneficio');
      const areasRow = normalizarAreas(row.areas, tipoRow);
      return areasRow.includes(areaFiltro);
    });
  }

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

  const beneficios = filas.map((row) => {
    const tipoRow = String(row.tipo ?? 'beneficio');
    return {
      ...row,
      tipo: tipoRow,
      areas: normalizarAreas(row.areas, tipoRow),
      en_agenda: Boolean(row.en_agenda),
      comercio_nombre:
        nombresComercio.get(String(row.comercio_id ?? '')) ?? 'Negocio Aliado',
    };
  });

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
  const tipo = String(body?.tipo ?? 'beneficio').trim().toLowerCase() || 'beneficio';
  const areas = normalizarAreas(body?.areas, tipo);
  const enAgenda = Boolean(body?.en_agenda);
  const fechaEvento =
    typeof body?.fecha_evento === 'string' && body.fecha_evento.trim()
      ? body.fecha_evento.trim()
      : null;
  const lugarEvento =
    typeof body?.lugar_evento === 'string' && body.lugar_evento.trim()
      ? body.lugar_evento.trim()
      : null;
  const cupo =
    body?.cupo !== undefined && body?.cupo !== null && String(body.cupo).trim() !== ''
      ? Math.max(0, Number(body.cupo) || 0)
      : null;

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

  const payloadExtendido: Record<string, unknown> = {
    ...payloadBase,
    imagen_url: imagenUrl,
    tipo,
    areas,
    en_agenda: enAgenda,
    fecha_evento: fechaEvento,
    lugar_evento: lugarEvento,
    cupo,
  };

  let { data, error } = await supabase
    .from('comercios_beneficios')
    .insert(payloadExtendido)
    .select('*')
    .single();

  if (error && esErrorColumnaFaltante(error.message)) {
    const retry = await supabase
      .from('comercios_beneficios')
      .insert({ ...payloadBase, imagen_url: imagenUrl })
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
  if (typeof body?.tipo === 'string' && body.tipo.trim()) {
    updates.tipo = body.tipo.trim().toLowerCase();
  }
  if (Array.isArray(body?.areas)) {
    const tipoRef = String(updates.tipo ?? body?.tipo ?? 'beneficio');
    updates.areas = normalizarAreas(body.areas, tipoRef);
  }
  if (typeof body?.en_agenda === 'boolean') {
    updates.en_agenda = body.en_agenda;
  }
  if (body?.fecha_evento !== undefined) {
    updates.fecha_evento =
      typeof body.fecha_evento === 'string' && body.fecha_evento.trim()
        ? body.fecha_evento.trim()
        : null;
  }
  if (body?.lugar_evento !== undefined) {
    updates.lugar_evento =
      typeof body.lugar_evento === 'string' && body.lugar_evento.trim()
        ? body.lugar_evento.trim()
        : null;
  }
  if (body?.cupo !== undefined) {
    updates.cupo =
      body.cupo === null || String(body.cupo).trim() === ''
        ? null
        : Math.max(0, Number(body.cupo) || 0);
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

  if (error && esErrorColumnaFaltante(error.message)) {
    const {
      areas: _a,
      tipo: _t,
      en_agenda: _e,
      fecha_evento: _f,
      lugar_evento: _l,
      cupo: _c,
      ...updatesBase
    } = updates;
    const retry = await supabase
      .from('comercios_beneficios')
      .update(updatesBase)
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