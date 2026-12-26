import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const paseId = String(body?.pase_id || '').trim();
    const comercioId = String(body?.comercio_id || '').trim();
    const beneficio = String(body?.beneficio_aplicado || 'Beneficio ClubCatacaos').trim();
    const montoRaw = body?.monto_consumo;
    const montoConsumo =
      montoRaw === null || montoRaw === undefined || montoRaw === ''
        ? null
        : Number(montoRaw);

    if (!paseId || !comercioId) {
      return NextResponse.json(
        { error: 'Faltan pase_id o comercio_id.' },
        { status: 400 }
      );
    }

    const { data: pase, error: paseErr } = await supabaseAdmin
      .from('pases_qr')
      .select('id, activo')
      .eq('id', paseId)
      .maybeSingle();

    if (paseErr || !pase || !pase.activo) {
      return NextResponse.json(
        { error: 'El pase no existe o está inactivo.' },
        { status: 400 }
      );
    }

    const { data: comercio, error: comErr } = await supabaseAdmin
      .from('comercios')
      .select('id, estado_pago')
      .eq('id', comercioId)
      .maybeSingle();

    if (comErr || !comercio || comercio.estado_pago === 'suspendido') {
      return NextResponse.json(
        { error: 'El comercio no está habilitado para validar.' },
        { status: 400 }
      );
    }

    const { data: canje, error: insErr } = await supabaseAdmin
      .from('canjes')
      .insert({
        pase_id: paseId,
        comercio_id: comercioId,
        monto_consumo:
          montoConsumo !== null && Number.isFinite(montoConsumo) ? montoConsumo : null,
        beneficio_aplicado: beneficio,
      })
      .select('id, creado_en')
      .single();

    if (insErr) {
      return NextResponse.json(
        { error: 'No se pudo registrar el canje.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, canje }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 });
  }
}