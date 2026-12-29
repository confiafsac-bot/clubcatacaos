import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const TIPOS_VALIDOS = new Set(['socio_pase', 'comercio_mensualidad']);

function extraerColumnaFaltante(message: string): string | null {
  const match =
    message.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    message.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return match?.[1] ?? null;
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
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { ok: false, error: 'JSON inválido en la petición.' },
      { status: 400 }
    );
  }

  const referenciaId = String(
    body.referencia_id ?? body.codigo_ref ?? body.codigo ?? ''
  ).trim();
  const monto = Number(body.monto);

  if (!referenciaId || !Number.isFinite(monto) || monto <= 0) {
    return NextResponse.json(
      { ok: false, error: 'Datos de pago incompletos (referencia_id y monto).' },
      { status: 400 }
    );
  }

  const session = await getServerSession().catch(() => null);
  const tipoRaw = String(body.tipo ?? 'socio_pase').trim();
  const tipo = TIPOS_VALIDOS.has(tipoRaw) ? tipoRaw : 'socio_pase';

  const planRaw = String(body.plan_vigencia ?? body.plan ?? '15d').toLowerCase();
  const planVigencia =
    planRaw === '365d' || planRaw === 'anual' || planRaw === '365'
      ? '365d'
      : '15d';
  const vigenciaDias =
    Number(body.vigencia_dias) === 365 || planVigencia === '365d' ? 365 : 15;
  const voucherUrl = String(body.voucher_url ?? '').trim() || null;

  const observacionesObj =
    body.observaciones && typeof body.observaciones === 'object'
      ? (body.observaciones as Record<string, unknown>)
      : {};

  let currentPayload: Record<string, unknown> = {
    tipo,
    estado: 'pendiente',
    referencia_id: referenciaId,
    codigo_ref: referenciaId,
    monto,
    plan_vigencia: planVigencia,
    vigencia_dias: vigenciaDias,
    voucher_url: voucherUrl,
    observaciones: {
      ...observacionesObj,
      plan_vigencia: planVigencia,
      vigencia_dias: vigenciaDias,
      user_id: session?.userId ?? null,
    },
  };

  let pagoCreado: Record<string, unknown> | null = null;
  let lastError: { message: string } | null = null;

  for (let i = 0; i < 8; i++) {
    const { data, error } = await supabase
      .from('pagos_conciliacion')
      .insert(currentPayload)
      .select('*')
      .maybeSingle();

    if (!error) {
      pagoCreado = (data as Record<string, unknown> | null) ?? null;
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

  return NextResponse.json(
    {
      ok: true,
      pago: pagoCreado ?? {
        referencia_id: referenciaId,
        monto,
        estado: 'pendiente',
        plan_vigencia: planVigencia,
      },
    },
    { status: 201 }
  );
}