import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export const AREAS_CLUB = [
  'beneficios',
  'social',
  'cultura',
  'deporte',
  'empresarial',
  'turismo',
] as const;

export type AreaClub = (typeof AREAS_CLUB)[number];

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarArea(raw: unknown): AreaClub | null {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'experiencias' || val === 'familia') return 'turismo';
  if (val === 'comunidad') return 'social';
  return (AREAS_CLUB as readonly string[]).includes(val) ? (val as AreaClub) : null;
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const codigoRaw =
    req.nextUrl.searchParams.get('codigo')?.trim() ||
    req.nextUrl.searchParams.get('pase_codigo')?.trim() ||
    '';
  const areaRaw = req.nextUrl.searchParams.get('area')?.trim().toLowerCase() || '';

  if (!codigoRaw) {
    return NextResponse.json(
      { ok: false, error: 'El parámetro codigo es obligatorio.' },
      { status: 400 }
    );
  }

  const paseCodigo = normalizarCodigo(codigoRaw);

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

  const construirQuery = (orderCol: 'creado_en' | 'created_at') => {
    let q = supabase
      .from('pasaporte_sellos')
      .select('*')
      .eq('pase_codigo', paseCodigo)
      .order(orderCol, { ascending: false });
    if (areaFiltro) q = q.eq('area', areaFiltro);
    return q;
  };

  let { data, error } = await construirQuery('creado_en');
  if (error && error.message.toLowerCase().includes('creado_en')) {
    const retry = await construirQuery('created_at');
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  const sellos = Array.isArray(data) ? data : [];
  const areasCubiertas = Array.from(
    new Set(
      sellos
        .map((s) => normalizarArea(s.area) ?? String(s.area ?? '').toLowerCase())
        .filter(Boolean)
    )
  );

  return NextResponse.json({
    ok: true,
    pase_codigo: paseCodigo,
    total: sellos.length,
    areas_cubiertas: areasCubiertas,
    sellos,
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
  const codigoRaw = String(body?.pase_codigo ?? body?.codigo ?? '').trim();
  const titulo = String(body?.titulo ?? '').trim();
  const area = normalizarArea(body?.area ?? 'turismo');
  const eventoId =
    typeof body?.evento_id === 'string' && body.evento_id.trim()
      ? body.evento_id.trim()
      : null;
  const comercioId =
    typeof body?.comercio_id === 'string' && body.comercio_id.trim()
      ? body.comercio_id.trim()
      : null;

  if (!codigoRaw) {
    return NextResponse.json(
      { ok: false, error: 'El código de carnet (pase_codigo) es obligatorio.' },
      { status: 400 }
    );
  }

  if (!titulo) {
    return NextResponse.json(
      { ok: false, error: 'El título del sello es obligatorio.' },
      { status: 400 }
    );
  }

  if (!area) {
    return NextResponse.json(
      { ok: false, error: 'Área del club no válida.' },
      { status: 400 }
    );
  }

  const paseCodigo = normalizarCodigo(codigoRaw);

  if (eventoId) {
    const { data: existente } = await supabase
      .from('pasaporte_sellos')
      .select('*')
      .eq('pase_codigo', paseCodigo)
      .eq('evento_id', eventoId)
      .maybeSingle();

    if (existente) {
      return NextResponse.json({
        ok: true,
        duplicado: true,
        sello: existente,
      });
    }
  }

  const { data, error } = await supabase
    .from('pasaporte_sellos')
    .insert({
      pase_codigo: paseCodigo,
      titulo,
      area,
      evento_id: eventoId,
      comercio_id: comercioId,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, sello: data }, { status: 201 });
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
    .from('pasaporte_sellos')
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