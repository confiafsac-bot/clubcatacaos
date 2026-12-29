import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const ALLOWED_FIELDS = [
  'nombre',
  'rubro',
  'descripcion',
  'telefono',
  'whatsapp',
  'direccion',
  'horario',
  'horarios',
  'instagram',
  'facebook',
  'tiktok',
  'logo_url',
  'banner_url',
  'portada_url',
  'delivery',
  'estacionamiento',
  'acepta_yape',
  'acepta_plin',
  'acepta_tarjeta',
  'acepta_efectivo',
] as const;

const BOOLEAN_FIELDS = new Set([
  'delivery',
  'estacionamiento',
  'acepta_yape',
  'acepta_plin',
  'acepta_tarjeta',
  'acepta_efectivo',
]);

function sanitizarPayload(raw: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};

  for (const field of ALLOWED_FIELDS) {
    if (!(field in raw)) continue;
    const value = raw[field];

    if (BOOLEAN_FIELDS.has(field)) {
      payload[field] = Boolean(value);
      continue;
    }

    if (value === null || value === undefined) {
      payload[field] = null;
      continue;
    }

    const limpio = String(value).trim();
    if (field === 'nombre') {
      if (limpio) payload[field] = limpio;
    } else {
      payload[field] = limpio || null;
    }
  }

  // Sincronización con columnas heredadas de comercios
  if ('banner_url' in payload && !('portada_url' in payload)) {
    payload.portada_url = payload.banner_url;
  } else if ('portada_url' in payload && !('banner_url' in payload)) {
    payload.banner_url = payload.portada_url;
  }

  if ('horarios' in payload && !('horario' in payload)) {
    payload.horario = payload.horarios;
  } else if ('horario' in payload && !('horarios' in payload)) {
    payload.horarios = payload.horario;
  }

  return payload;
}

function extraerColumnaFaltante(message: string): string | null {
  const match =
    message.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    message.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const session = await getServerSession().catch(() => null);
  const idParam = new URL(req.url).searchParams.get('id')?.trim();

  if (idParam) {
    const { data, error } = await supabase
      .from('comercios')
      .select('*')
      .eq('id', idParam)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json(
        { ok: false, error: 'Comercio no encontrado.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, comercio: data });
  }

  if (!session?.userId) {
    return NextResponse.json(
      { ok: false, error: 'Falta el parámetro id o una sesión activa.' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('comercios')
    .select('*')
    .eq('user_id', session.userId)
    .order('creado_en', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { ok: false, error: 'No hay comercio vinculado a tu cuenta.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, comercio: data });
}

export async function PATCH(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const session = await getServerSession().catch(() => null);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { ok: false, error: 'JSON inválido en la petición.' },
      { status: 400 }
    );
  }

  let id = String(body.id ?? body.comercio_id ?? '').trim();
  if (!id && session?.userId) {
    const { data: propio } = await supabase
      .from('comercios')
      .select('id')
      .eq('user_id', session.userId)
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle();
    id = propio?.id ? String(propio.id) : '';
  }

  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'Falta el id del comercio para actualizar.' },
      { status: 400 }
    );
  }

  const payload = sanitizarPayload(body);
  if (Object.keys(payload).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'No hay campos válidos para actualizar.' },
      { status: 400 }
    );
  }

  let currentPayload = { ...payload };
  let updated: Record<string, unknown> | null = null;
  let lastError: { message: string } | null = null;

  for (let intento = 0; intento < ALLOWED_FIELDS.length; intento++) {
    const { data, error } = await supabase
      .from('comercios')
      .update(currentPayload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (!error) {
      updated = (data as Record<string, unknown> | null) ?? null;
      lastError = null;
      break;
    }

    lastError = error;
    const faltante = extraerColumnaFaltante(error.message);
    if (faltante && faltante in currentPayload) {
      const nextPayload = { ...currentPayload };
      delete nextPayload[faltante];
      currentPayload = nextPayload;
      continue;
    }
    break;
  }

  if (lastError) {
    return NextResponse.json(
      { ok: false, error: lastError.message },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { ok: false, error: 'Comercio no encontrado.' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    comercio: updated,
    campos_guardados: Object.keys(currentPayload),
  });
}