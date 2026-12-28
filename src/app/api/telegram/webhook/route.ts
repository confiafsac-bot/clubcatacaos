import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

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

async function telegramPost(method: string, payload: Record<string, unknown>) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json().catch(() => null);
}

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function extraerObservaciones(raw: unknown): {
  nombre?: string | null;
  whatsapp?: string | null;
  dni?: string | null;
  plan?: string | null;
  vigencia_dias?: number | null;
  comercio_id?: string | null;
  voucher_url?: string | null;
} {
  if (!raw) return {};
  if (typeof raw === 'object') {
    return raw as Record<string, never>;
  }
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return {};
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (webhookSecret) {
    const headerSecret = req.headers.get('x-telegram-bot-api-secret-token')?.trim();
    if (headerSecret !== webhookSecret) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const update = await req.json().catch(() => null);
  const callback = update?.callback_query;
  if (!callback) {
    return NextResponse.json({ ok: true });
  }

  const callbackId = String(callback.id ?? '');
  const data = String(callback.data ?? '');
  const chatId = callback.message?.chat?.id;
  const messageId = callback.message?.message_id;
  const textoOriginal = String(callback.message?.text ?? '');

  // Esperamos formato: pago:aprobar:<id> o pago:rechazar:<id>
  const match = data.match(/^pago:(aprobar|rechazar):(.+)$/);
  if (!match) {
    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: 'Acción no reconocida.',
    });
    return NextResponse.json({ ok: true });
  }

  const accion = match[1];
  const pagoId = match[2].trim();

  const { data: pago, error: errPago } = await supabase
    .from('pagos_conciliacion')
    .select('*')
    .eq('id', pagoId)
    .maybeSingle();

  if (errPago || !pago) {
    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: 'Pago no encontrado en pagos_conciliacion.',
      show_alert: true,
    });
    return NextResponse.json({ ok: true });
  }

  const nuevoEstado = accion === 'aprobar' ? 'aprobado' : 'rechazado';
  const { error: errUpdatePago } = await supabase
    .from('pagos_conciliacion')
    .update({ estado: nuevoEstado })
    .eq('id', pagoId);

  if (errUpdatePago) {
    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: `Error actualizando pago: ${errUpdatePago.message}`,
      show_alert: true,
    });
    return NextResponse.json({ ok: true });
  }

  let detalleExtra = '';
  const obs = extraerObservaciones(pago.observaciones);

  if (accion === 'aprobar' && pago.tipo === 'socio_pase') {
    const codigo = normalizarCodigo(String(pago.codigo_ref || pago.referencia_id || ''));
    const tipoPase = 'visitante_ruta';
    if (!codigo) {
      detalleExtra = '\n\n⚠️ Pago aprobado, pero falta codigo_ref para crear el pase en pases_qr.';
    } else {
      const payloadPase: {
        codigo: string;
        tipo_pase: string;
        activo: boolean;
        dni?: string | null;
      } = {
        codigo,
        tipo_pase: tipoPase,
        activo: true,
      };
      if (obs.dni) {
        payloadPase.dni = String(obs.dni).trim();
      }
      const { error: errPase } = await supabase
        .from('pases_qr')
        .upsert(payloadPase, { onConflict: 'codigo' });
      if (errPase) {
        console.error('[telegram-webhook] Error upsert pases_qr:', errPase);
        detalleExtra = `\n\n⚠️ Pago aprobado, pero falló pases_qr: ${errPase.message}`;
      } else {
        detalleExtra = `\n\n✅ Pase activado en pases_qr: ${codigo} (activo = true)`;
      }
    }
  } else if (accion === 'rechazar') {
    const comercioId = String(pago.referencia_id || obs.comercio_id || '').trim();
    if (comercioId && pago.tipo !== 'socio_pase') {
      await supabase
        .from('comercios')
        .update({ verificado: false, estado_pago: 'rechazado' })
        .eq('id', comercioId);
    }
    detalleExtra = '\n\n❌ Pago marcado como rechazado.';
  } else {
    const comercioId = String(pago.referencia_id || obs.comercio_id || pago.codigo_ref || '').trim();
    if (!comercioId) {
      detalleExtra =
        '\n\n⚠️ Pago aprobado, pero falta referencia_id/codigo_ref para activar el comercio.';
    } else {
      const { error: errComercio } = await supabase
        .from('comercios')
        .update({ verificado: true, estado_pago: 'activo' })
        .eq('id', comercioId);

      if (errComercio) {
        detalleExtra = `\n\n⚠️ Pago aprobado, pero falló activar comercio: ${errComercio.message}`;
      } else {
        detalleExtra = `\n\n✅ Comercio dado de alta: ${comercioId} (verificado = true, estado_pago = activo)`;
      }
    }
  }

  await telegramPost('answerCallbackQuery', {
    callback_query_id: callbackId,
    text: accion === 'aprobar' ? 'Pago aprobado.' : 'Pago rechazado.',
  });

  if (chatId && messageId) {
    await telegramPost('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: `${textoOriginal}${detalleExtra}`,
      reply_markup: { inline_keyboard: [] },
    });
  }

  return NextResponse.json({ ok: true });
}