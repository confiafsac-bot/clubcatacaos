import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { evaluarVigenciaOferta, type OfertaComercio } from '@/lib/ofertas-vigencia';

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
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'Configuración de Supabase incompleta.' }, { status: 500 });
  }

  const { data, error } = await supabase
    .from('ofertas_comercio')
    .select('*')
    .eq('comercio_id', id)
    .order('creado_en', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ofertas = (data ?? []).map((item: OfertaComercio) => ({
    ...item,
    evaluacion: evaluarVigenciaOferta(item),
  }));

  return NextResponse.json({ ofertas });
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
  const titulo = String(body?.titulo ?? '').trim();
  const tipo = String(body?.tipo ?? 'porcentaje_cuenta');
  const valor = Number(body?.valor ?? 0);
  const diasSemana = Array.isArray(body?.dias_semana)
    ? body.dias_semana.map((d: unknown) => Number(d)).filter((d: number) => d >= 0 && d <= 6)
    : [0, 1, 2, 3, 4, 5, 6];

  if (!titulo) {
    return NextResponse.json({ error: 'El título de la oferta es obligatorio.' }, { status: 400 });
  }

  if (!['porcentaje_cuenta', 'item_gratis', 'precio_fijo', 'combo'].includes(tipo)) {
    return NextResponse.json({ error: 'Tipo de oferta no válido.' }, { status: 400 });
  }

  const payload = {
    comercio_id: id,
    titulo,
    descripcion: body?.descripcion ? String(body.descripcion).trim() : null,
    tipo,
    valor: Number.isFinite(valor) ? valor : 0,
    item_objetivo: body?.item_objetivo ? String(body.item_objetivo).trim() : null,
    dias_semana: diasSemana.length ? diasSemana : [0, 1, 2, 3, 4, 5, 6],
    hora_inicio: String(body?.hora_inicio ?? '00:00'),
    hora_fin: String(body?.hora_fin ?? '23:59'),
    stock_maximo:
      body?.stock_maximo === null || body?.stock_maximo === undefined || body?.stock_maximo === ''
        ? null
        : Number(body.stock_maximo),
    activa: body?.activa !== false,
  };

  const { data, error } = await supabase
    .from('ofertas_comercio')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ oferta: data }, { status: 201 });
}