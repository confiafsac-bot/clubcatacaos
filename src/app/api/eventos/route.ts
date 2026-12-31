import { NextRequest, NextResponse } from 'next/server';
import * as adminAuth from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export const AREAS_CLUB = [
  'beneficios',
  'social',
  'cultura',
  'deporte',
  'empresarial',
  'turismo',
] as const;

export const FRECUENCIAS_EVENTO = [
  'semanal',
  'mensual',
  'trimestral',
  'semestral',
  'anual',
] as const;

export type AreaClub = (typeof AREAS_CLUB)[number];
export type FrecuenciaEvento = (typeof FRECUENCIAS_EVENTO)[number];

type FilaGenerica = Record<string, unknown>;

function normalizarArea(raw: unknown): AreaClub | null {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'experiencias' || val === 'familia') return 'turismo';
  if (val === 'comunidad') return 'social';
  return (AREAS_CLUB as readonly string[]).includes(val) ? (val as AreaClub) : null;
}

function normalizarFrecuencia(raw: unknown): FrecuenciaEvento | null {
  const val = String(raw ?? '').trim().toLowerCase();
  return (FRECUENCIAS_EVENTO as readonly string[]).includes(val)
    ? (val as FrecuenciaEvento)
    : null;
}

function parsearPrecio(raw: unknown, fallback = 0): number | null {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

function esErrorColumnaInexistente(message?: string | null): boolean {
  const msg = String(message ?? '').toLowerCase();
  return (
    msg.includes('column') &&
    (msg.includes('does not exist') || msg.includes('schema cache'))
  );
}

function extraerColumnaFaltante(message?: string | null): string | null {
  const msg = String(message ?? '');
  const m =
    msg.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    msg.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return m?.[1] ?? null;
}

function coincideAreaAgenda(row: FilaGenerica, areaFiltro: AreaClub): boolean {
  const areaDirecta = normalizarArea(row.area);
  if (areaDirecta === areaFiltro) return true;

  const areasArr = Array.isArray(row.areas)
    ? row.areas.map((a) => String(a ?? '').trim().toLowerCase())
    : [];

  if (areaFiltro === 'turismo') {
    return (
      areasArr.includes('turismo') ||
      areasArr.includes('experiencias') ||
      areasArr.includes('familia')
    );
  }
  if (areaFiltro === 'social') {
    return areasArr.includes('social') || areasArr.includes('comunidad');
  }
  return areasArr.includes(areaFiltro);
}

async function autorizarAdmin(
  req: NextRequest
): Promise<{ ok: boolean; error?: string }> {
  const mod = adminAuth as Record<string, unknown>;

  for (const nombre of [
    'verificarAdmin',
    'isAdminAuthorized',
    'requireAdminAuth',
    'validarAdminRequest',
  ]) {
    const fn = mod[nombre];
    if (typeof fn === 'function') {
      const res = await (fn as (r: NextRequest) => unknown)(req);
      if (res === true) return { ok: true };
      if (typeof res === 'object' && res !== null && 'ok' in res) {
        const obj = res as { ok?: boolean; error?: string };
        return obj.ok
          ? { ok: true }
          : { ok: false, error: obj.error || 'No autorizado.' };
      }
      return { ok: false, error: 'No autorizado.' };
    }
  }

  const esperado = (
    process.env.ADMIN_API_TOKEN ||
    process.env.ADMIN_SECRET ||
    ''
  ).trim();

  if (!esperado) {
    return {
      ok: false,
      error: 'Autenticación de administrador no configurada en el servidor.',
    };
  }

  const headerToken = req.headers.get('x-admin-token')?.trim() || '';
  const authHeader = req.headers.get('authorization')?.trim() || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const tokenRecibido = headerToken || bearerToken;
  if (!tokenRecibido || tokenRecibido !== esperado) {
    return { ok: false, error: 'No autorizado para crear eventos.' };
  }

  return { ok: true };
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const areaRaw = req.nextUrl.searchParams.get('area')?.trim().toLowerCase() || '';
  const freqRaw =
    req.nextUrl.searchParams.get('frecuencia')?.trim().toLowerCase() || '';
  const limitRaw = Number(req.nextUrl.searchParams.get('limit') ?? '100');
  const limit = Number.isFinite(limitRaw)
    ? Math.min(200, Math.max(1, Math.floor(limitRaw)))
    : 100;

  let areaFiltro: AreaClub | null = null;
  if (areaRaw && areaRaw !== 'todas') {
    areaFiltro = normalizarArea(areaRaw);
    if (!areaFiltro) {
      return NextResponse.json(
        { ok: false, error: 'Área del club no válida.' },
        { status: 400 }
      );
    }
  }

  let freqFiltro: FrecuenciaEvento | null = null;
  if (freqRaw && freqRaw !== 'todas') {
    freqFiltro = normalizarFrecuencia(freqRaw);
    if (!freqFiltro) {
      return NextResponse.json(
        { ok: false, error: 'Frecuencia no válida.' },
        { status: 400 }
      );
    }
  }

  const construirQueryEventos = (incluirActivo: boolean) => {
    let q = supabase.from('eventos_club').select('*');
    if (incluirActivo) q = q.eq('activo', true);
    if (areaFiltro) q = q.eq('area', areaFiltro);
    if (freqFiltro) q = q.eq('frecuencia', freqFiltro);
    return q.order('fecha_inicio', { ascending: true }).limit(limit);
  };

  let resultado = await construirQueryEventos(true);
  if (resultado.error && esErrorColumnaInexistente(resultado.error.message)) {
    resultado = await construirQueryEventos(false);
  }

  if (resultado.error) {
    return NextResponse.json(
      { ok: false, error: resultado.error.message },
      { status: 500 }
    );
  }

  const eventosClub: FilaGenerica[] = (resultado.data ?? []).map((row) => ({
    ...(row as FilaGenerica),
    origen: 'eventos_club',
  }));

  // Publicaciones de comercios marcadas con en_agenda = true (si la columna existe)
  let eventosAgendaComercio: FilaGenerica[] = [];
  if (!freqFiltro) {
    const agendaRes = await supabase
      .from('comercios_beneficios')
      .select('*')
      .eq('en_agenda', true)
      .eq('activo', true)
      .limit(limit);

    if (!agendaRes.error && Array.isArray(agendaRes.data)) {
      const filasAgenda = agendaRes.data as FilaGenerica[];
      const filtradas = areaFiltro
        ? filasAgenda.filter((f) => coincideAreaAgenda(f, areaFiltro))
        : filasAgenda;

      eventosAgendaComercio = filtradas.map((f) => ({
        id: `pub-${String(f.id ?? '')}`,
        publicacion_id: f.id ?? null,
        comercio_id: f.comercio_id ?? null,
        titulo: f.titulo ?? 'Actividad del club',
        descripcion: f.descripcion ?? f.etiqueta_beneficio ?? null,
        area: normalizarArea(Array.isArray(f.areas) ? f.areas[0] : 'beneficios') ?? 'beneficios',
        areas: Array.isArray(f.areas) ? f.areas : ['beneficios'],
        frecuencia: 'puntual',
        fecha_inicio: f.fecha_evento ?? f.creado_en ?? new Date().toISOString(),
        lugar: f.lugar_evento ?? null,
        precio_socio: f.precio_miembro ?? 0,
        precio_general: f.precio_normal ?? f.precio_miembro ?? 0,
        cupo: f.cupo ?? null,
        imagen_url: f.imagen_url ?? null,
        activo: true,
        origen: 'agenda_comercio',
      }));
    }
  }

  const combinados = [...eventosClub, ...eventosAgendaComercio].sort((a, b) => {
    const ta = Date.parse(String(a.fecha_inicio ?? ''));
    const tb = Date.parse(String(b.fecha_inicio ?? ''));
    const va = Number.isFinite(ta) ? ta : Number.MAX_SAFE_INTEGER;
    const vb = Number.isFinite(tb) ? tb : Number.MAX_SAFE_INTEGER;
    return va - vb;
  });

  const eventos = combinados.slice(0, limit);

  return NextResponse.json({
    ok: true,
    total: eventos.length,
    eventos,
  });
}

export async function POST(req: NextRequest) {
  const auth = await autorizarAdmin(req);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'No autorizado.' },
      { status: 401 }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

  const titulo = String(body?.titulo ?? '').trim();
  const descripcion =
    typeof body?.descripcion === 'string' && body.descripcion.trim()
      ? body.descripcion.trim()
      : null;
  const area = normalizarArea(body?.area ?? 'social');
  const frecuencia = normalizarFrecuencia(body?.frecuencia ?? 'mensual');
  const lugar =
    typeof body?.lugar === 'string' && body.lugar.trim()
      ? body.lugar.trim()
      : null;
  const imagenUrl =
    typeof body?.imagen_url === 'string' && body.imagen_url.trim()
      ? body.imagen_url.trim()
      : null;
  const fechaInicioRaw = String(body?.fecha_inicio ?? '').trim();

  if (!titulo) {
    return NextResponse.json(
      { ok: false, error: 'El campo titulo es obligatorio.' },
      { status: 400 }
    );
  }

  if (!area) {
    return NextResponse.json(
      { ok: false, error: 'Área del club no válida.' },
      { status: 400 }
    );
  }

  if (!frecuencia) {
    return NextResponse.json(
      { ok: false, error: 'Frecuencia no válida.' },
      { status: 400 }
    );
  }

  const precioSocio = parsearPrecio(body?.precio_socio, 0);
  const precioGeneral = parsearPrecio(body?.precio_general, precioSocio ?? 0);

  if (precioSocio === null || precioGeneral === null) {
    return NextResponse.json(
      { ok: false, error: 'precio_socio y precio_general deben ser números >= 0.' },
      { status: 400 }
    );
  }

  const fechaInicio = fechaInicioRaw ? new Date(fechaInicioRaw) : new Date();
  if (Number.isNaN(fechaInicio.getTime())) {
    return NextResponse.json(
      { ok: false, error: 'fecha_inicio no tiene un formato válido.' },
      { status: 400 }
    );
  }

  const cupoRaw = body?.cupo ?? body?.cupo_maximo;
  const cupo =
    cupoRaw !== undefined &&
    cupoRaw !== null &&
    cupoRaw !== '' &&
    Number.isFinite(Number(cupoRaw))
      ? Math.max(1, Math.floor(Number(cupoRaw)))
      : null;

  let payload: Record<string, unknown> = {
    titulo,
    descripcion,
    area,
    frecuencia,
    fecha_inicio: fechaInicio.toISOString(),
    lugar,
    precio_socio: precioSocio,
    precio_general: precioGeneral,
    cupo,
    imagen_url: imagenUrl,
    activo: true,
  };

  let data: unknown = null;
  let error: { message?: string } | null = null;

  for (let i = 0; i < 6; i++) {
    const res = await supabase
      .from('eventos_club')
      .insert(payload)
      .select('*')
      .single();
    data = res.data;
    error = res.error;
    if (!error) break;

    const faltante = extraerColumnaFaltante(error.message);
    if (faltante && faltante in payload) {
      const next = { ...payload };
      delete next[faltante];
      payload = next;
      continue;
    }
    break;
  }

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message || 'Error al crear el evento.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, evento: data }, { status: 201 });
}