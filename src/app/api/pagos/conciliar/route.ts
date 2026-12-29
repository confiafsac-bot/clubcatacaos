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

async function notificarTelegram(params: {
  pagoId: string;
  tipo: string;
  referenciaId: string;
  monto: number;
  planVigencia: string;
  vigenciaDias: number;
  voucherUrl: string | null;
  nombre?: string | null;
  dni?: string | null;
  whatsapp?: string | null;
  userId?: string | null;
}): Promise<{ enviado: boolean; motivo?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { enviado: false, motivo: 'Falta TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID' };
  }

  const caption = [
    '🧾 *Nuevo pago por conciliar*',
    `• *ID:* \`${params.pagoId}\``,
    `• *Tipo:* \`${params.tipo}\``,
    `• *Referencia:* \`${params.referenciaId}\``,
    `• *Monto:* S/ ${params.monto.toFixed(2)}`,
    `• *Plan:* ${params.planVigencia} (${params.vigenciaDias} días)`,
    params.nombre ? `• *Titular:* ${params.nombre}` : null,
    params.dni ? `• *DNI:* ${params.dni}` : null,
    params.whatsapp ? `• *WhatsApp:* ${params.whatsapp}` : null,
    params.userId ? `• *User ID:* \`${params.userId}\`` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '✅ Aprobar', callback_data: `aprobar_pago:${params.pagoId}` },
        { text: '❌ Rechazar', callback_data: `rechazar_pago:${params.pagoId}` },
      ],
    ],
  };

  try {
    if (params.voucherUrl) {
      const res = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          photo: params.voucherUrl,
          caption,
          parse_mode: 'Markdown',
          reply_markup: replyMarkup,
        }),
      });
      if (res.ok) return { enviado: true };
    }

    const resMsg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: params.voucherUrl ? `${caption}\n• *Voucher:* ${params.voucherUrl}` : caption,
        parse_mode: 'Markdown',
        reply_markup: replyMarkup,
      }),
    });

    if (!resMsg.ok) {
      const txt = await resMsg.text().catch(() => '');
      return { enviado: false, motivo: txt || `HTTP ${resMsg.status}` };
    }
    return { enviado: true };
  } catch (err) {
    return {
      enviado: false,
      motivo: err instanceof Error ? err.message : 'Error de red en Telegram',
    };
  }
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: 'Supabase no configurado.' }, { status: 500 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, error: 'JSON inválido.' }, { status: 400 });
  }

  const referenciaId = String(body.referencia_id ?? body.codigo_ref ?? body.codigo ?? '').trim();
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
  const planVigencia = planRaw === '365d' || planRaw === 'anual' || planRaw === '365' ? '365d' : '15d';
  const vigenciaDias = Number(body.vigencia_dias) === 365 || planVigencia === '365d' ? 365 : 15;
  const voucherUrl = String(body.voucher_url ?? '').trim() || null;

  const obs =
    body.observaciones && typeof body.observaciones === 'object'
      ? (body.observaciones as Record<string, unknown>)
      : {};

  let currentPayload: Record<string, unknown> = {
    tipo,
    estado: 'pendiente',
    user_id: session?.userId ?? null,
    referencia_id: referenciaId,
    codigo_ref: referenciaId,
    monto,
    plan_vigencia: planVigencia,
    vigencia_dias: vigenciaDias,
    voucher_url: voucherUrl,
    observaciones: {
      ...obs,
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
      const next = { ...currentPayload };
      delete next[faltante];
      currentPayload = next;
      continue;
    }
    break;
  }

  if (lastError) {
    return NextResponse.json({ ok: false, error: lastError.message }, { status: 500 });
  }

  const pagoId = String(pagoCreado?.id ?? referenciaId);
  const telegram = await notificarTelegram({
    pagoId,
    tipo,
    referenciaId,
    monto,
    planVigencia,
    vigenciaDias,
    voucherUrl,
    nombre: obs.nombre ? String(obs.nombre) : null,
    dni: obs.dni ? String(obs.dni) : null,
    whatsapp: obs.whatsapp ? String(obs.whatsapp) : null,
    userId: session?.userId ?? null,
  });

  return NextResponse.json(
    {
      ok: true,
      pago: pagoCreado ?? {
        id: pagoId,
        referencia_id: referenciaId,
        monto,
        estado: 'pendiente',
        plan_vigencia: planVigencia,
      },
      telegram,
    },
    { status: 201 }
  );
}