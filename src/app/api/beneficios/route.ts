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

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const soloActivos = req.nextUrl.searchParams.get('activos') === '1';
  const comercioId = req.nextUrl.searchParams.get('comercio_id')?.trim() || '';
  const areaFiltro = req.nextUrl.searchParams.get('area')?.trim().toLowerCase() || '';
  const soloAgenda = req.nextUrl.searchParams.get('en_agenda') === '1';

  const buildQuery = (orderCol: 'creado_en' | 'created_at') => {
    let q = supabase
      .from('comercios_beneficios')
      .select('*')
      .order(orderCol, { ascending: false })
      .limit(150);

    if (comercioId) q = q.eq('comercio_id', comercioId);
    if (soloActivos) q = q.or('activo.is.null,activo.eq.true');
    if (soloAgenda) q = q.eq('en_agenda', true);
    return q;
  };

  let { data, error } = await buildQuery('creado_en');
  if (error && error.message.toLowerCase().includes('creado_en')) {
    const fallback = await buildQuery('created_at');
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  let filas = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
  if (areaFiltro && AREAS_VALIDAS.has(areaFiltro)) {
    filas = filas.filter((f) => {
      const tipoRow = String(f.tipo ?? 'beneficio');
      return normalizarAreas(f.areas, tipoRow).includes(areaFiltro);
    });
  }

  const ids = Array.from(
    new Set(filas.map((f) => String(f.comercio_id ?? '').trim()).filter(Boolean))
  );

  const nombres = new Map<string, string>();
  if (ids.length > 0) {
    const { data: comercios } = await supabase
      .from('comercios')
      .select('id, nombre')
      .in('id', ids);

    if (Array.isArray(comercios)) {
      for (const c of comercios as Array<{ id?: string; nombre?: string }>) {
        if (c.id) nombres.set(String(c.id), String(c.nombre ?? 'Negocio Aliado'));
      }
    }
  }

  const beneficios = filas.map((f) => {
    const tipoRow = String(f.tipo ?? 'beneficio');
    return {
      ...f,
      tipo: tipoRow,
      areas: normalizarAreas(f.areas, tipoRow),
      en_agenda: Boolean(f.en_agenda),
      comercio_nombre:
        nombres.get(String(f.comercio_id ?? '')) ?? 'Negocio Aliado',
    };
  });

  return NextResponse.json({ ok: true, beneficios });
}