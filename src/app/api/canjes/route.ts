import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { normalizarCodigoPase } from '@/lib/pase-qr';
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

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'Configuración de Supabase incompleta.' }, { status: 500 });
  }

  const body = await req.json();
  const codigoNormalizado = normalizarCodigoPase(String(body?.codigo_qr ?? ''));
  const comercioId = String(body?.comercio_id ?? '').trim();
  const ofertaId = body?.oferta_id ? String(body.oferta_id).trim() : null;

  if (!codigoNormalizado || !comercioId) {
    return NextResponse.json(
      { error: 'Se requieren codigo_qr y comercio_id.' },
      { status: 400 }
    );
  }

  // 1. Verificar comercio activo
  const { data: comercio, error: comercioErr } = await supabase
    .from('comercios')
    .select('id, nombre, verificado, estado_operativo')
    .eq('id', comercioId)
    .maybeSingle();

  if (comercioErr || !comercio) {
    return NextResponse.json({ error: 'Comercio no encontrado.' }, { status: 404 });
  }

  const habilitado =
    Boolean(comercio.verificado) || comercio.estado_operativo === 'activo';
  if (!habilitado) {
    return NextResponse.json(
      { error: 'El comercio aún no está activo para canjes productivos.' },
      { status: 403 }
    );
  }

  // 2. Verificar pase CC-XXXXX activo y vigente
  const { data: pase, error: paseErr } = await supabase
    .from('pases')
    .select('id, codigo_qr, estado, vence_en')
    .eq('codigo_qr', codigoNormalizado)
    .maybeSingle();

  if (paseErr || !pase) {
    return NextResponse.json({ error: 'Pase no encontrado.' }, { status: 404 });
  }

  if (pase.estado !== 'activo') {
    return NextResponse.json(
      { error: `El pase está ${pase.estado}. No se puede canjear.` },
      { status: 409 }
    );
  }

  if (pase.vence_en && new Date(pase.vence_en).getTime() < Date.now()) {
    return NextResponse.json({ error: 'El pase está vencido.' }, { status: 409 });
  }

  // 3. Si aplica oferta programada, validar día, hora Lima y stock
  let ofertaSeleccionada: OfertaComercio | null = null;
  if (ofertaId) {
    const { data: ofertaData, error: ofertaErr } = await supabase
      .from('ofertas_comercio')
      .select('*')
      .eq('id', ofertaId)
      .eq('comercio_id', comercioId)
      .maybeSingle();

    if (ofertaErr || !ofertaData) {
      return NextResponse.json({ error: 'Oferta no encontrada para este comercio.' }, { status: 404 });
    }

    ofertaSeleccionada = ofertaData as OfertaComercio;
    const evalRes = evaluarVigenciaOferta(ofertaSeleccionada);
    if (!evalRes.vigente) {
      return NextResponse.json(
        { error: evalRes.motivo || 'Oferta no vigente en este momento.' },
        { status: 409 }
      );
    }
  }

  // 4. Registrar canje e incrementar contador de oferta si aplica
  const { data: canje, error: canjeErr } = await supabase
    .from('canjes')
    .insert({
      pase_id: pase.id,
      codigo_qr: pase.codigo_qr,
      comercio_id: comercio.id,
      oferta_id: ofertaSeleccionada?.id ?? null,
      estado_canje: 'aprobado',
      monto_consumo: body?.monto_consumo ?? null,
      descuento_aplicado: body?.descuento_aplicado ?? null,
    })
    .select('*')
    .single();

  if (canjeErr) {
    return NextResponse.json({ error: canjeErr.message }, { status: 500 });
  }

  if (ofertaSeleccionada) {
    await supabase
      .from('ofertas_comercio')
      .update({ canjes_realizados: ofertaSeleccionada.canjes_realizados + 1 })
      .eq('id', ofertaSeleccionada.id);
  }

  return NextResponse.json({ canje }, { status: 201 });
}