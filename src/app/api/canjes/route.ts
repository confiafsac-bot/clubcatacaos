import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { esCodigoPaseValido, normalizarCodigoPase } from '@/lib/pase-qr';

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const rawCodigo = searchParams.get('codigo');
  const comercioId = searchParams.get('comercio_id')?.trim();

  if (rawCodigo !== null) {
    const codigo = normalizarCodigoPase(rawCodigo);
    if (!esCodigoPaseValido(codigo)) {
      return NextResponse.json(
        { error: 'Formato de pase inválido. Usa algo como CC-94821.' },
        { status: 400 }
      );
    }

    const { data: pase, error } = await supabase
      .from('pases_qr')
      .select('*')
      .eq('codigo', codigo)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!pase) {
      return NextResponse.json(
        { error: `Pase QR ${codigo} no encontrado.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ pase });
  }

  let query = supabase
    .from('canjes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (comercioId) {
    query = query.eq('comercio_id', comercioId);
  }

  const { data: canjes, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ canjes: canjes ?? [] });
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const codigo = normalizarCodigoPase(String(body.codigo ?? ''));
    const comercioId = String(body.comercio_id ?? '').trim();
    const montoOriginal = Number(body.monto_original ?? body.monto ?? 0);
    const descuentoPct = Number(body.descuento_pct ?? 10);

    if (!esCodigoPaseValido(codigo) || !comercioId) {
      return NextResponse.json(
        { error: 'Código de pase inválido o falta comercio_id.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(montoOriginal) || montoOriginal <= 0) {
      return NextResponse.json(
        { error: 'Monto inválido.' },
        { status: 400 }
      );
    }

    // Verificar existencia y estado del pase antes de registrar el canje
    const { data: pase, error: paseError } = await supabase
      .from('pases_qr')
      .select('codigo, estado')
      .eq('codigo', codigo)
      .maybeSingle();

    if (paseError) {
      return NextResponse.json({ error: paseError.message }, { status: 500 });
    }
    if (!pase) {
      return NextResponse.json(
        { error: `El pase ${codigo} no existe.` },
        { status: 404 }
      );
    }

    const estado = String(pase.estado || 'activo').toLowerCase();
    if (estado === 'bloqueado' || estado === 'revocado' || estado === 'vencido') {
      return NextResponse.json(
        { error: `El pase ${codigo} está ${estado}.` },
        { status: 409 }
      );
    }

    const pct = Math.min(
      Math.max(Number.isFinite(descuentoPct) ? descuentoPct : 10, 0),
      50
    );
    const montoDescuento = Number(((montoOriginal * pct) / 100).toFixed(2));
    const montoFinal = Number((montoOriginal - montoDescuento).toFixed(2));

    const { data: canje, error } = await supabase
      .from('canjes')
      .insert({
        codigo_pase: codigo,
        comercio_id: comercioId,
        monto_original: montoOriginal,
        descuento_pct: pct,
        monto_descuento: montoDescuento,
        monto_final: montoFinal,
      })
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, canje }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'JSON inválido en la solicitud.' },
      { status: 400 }
    );
  }
}