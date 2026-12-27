import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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
  const codigo = searchParams.get('codigo')?.trim().toUpperCase();
  const comercioId = searchParams.get('comercio_id')?.trim();

  if (codigo) {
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
        { error: 'Pase QR no encontrado.' },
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
    const codigo = String(body.codigo ?? '').trim().toUpperCase();
    const comercioId = String(body.comercio_id ?? '').trim();
    const montoOriginal = Number(body.monto_original ?? body.monto ?? 0);
    const descuentoPct = Number(body.descuento_pct ?? 10);

    if (!codigo || !comercioId) {
      return NextResponse.json(
        { error: 'Faltan codigo o comercio_id.' },
        { status: 400 }
      );
    }

    if (!Number.isFinite(montoOriginal) || montoOriginal <= 0) {
      return NextResponse.json(
        { error: 'Monto inválido.' },
        { status: 400 }
      );
    }

    const pct = Math.min(Math.max(Number.isFinite(descuentoPct) ? descuentoPct : 10, 0), 50);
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