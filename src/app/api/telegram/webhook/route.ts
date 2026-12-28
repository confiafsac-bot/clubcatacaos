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
  dni?: string | null;
  comercio_id?: string | null;
} {
  if (!raw) return {};
  if (typeof raw === 'object') return raw as { dni?: string | null; comercio_id?: string | null };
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
    return NextResponse.json({ ok: false, error: 'Supabase no configurado.' }, { status: 500 });
  }

  const update = await req.json().catch(() => null);
  const callback = update?.callback_query;
  if (!callback) return NextResponse.json({ ok: true });

  const callbackId = String(callback.id ?? '');
  const data = String(callback.data ?? '').trim();
  const chatId = callback.message?.chat?.id;
  const messageId = callback.message?.message_id;
  const textoOriginal = String(callback.message?.text ?? callback.message?.caption ?? '');

  // Formato 1: activación directa de negocio/comercio (incluye com_ok / com_no / com_rechazar)
  const negocioMatch = data.match(
    /^(?:(?:negocio|comercio):(aprobar|activar|rechazar)|com_(ok|no|rechazar)):\s*(.+)$/i
  );
  if (negocioMatch) {
    const accion = (negocioMatch[1] || negocioMatch[2]).toLowerCase();
    const comercioId = negocioMatch[3].trim();
    const aprobar = accion === 'aprobar' || accion === 'activar' || accion === 'ok';

    const { error } = await supabase
      .from('comercios')
      .update({
        verificado: aprobar,
        estado_pago: aprobar ? 'activo' : 'rechazado',
      })
      .eq('id', comercioId);

    if (error) {
      await telegramPost('answerCallbackQuery', {
        callback_query_id: callbackId,
        text: `Error: ${error.message}`,
        show_alert: true,
      });
      return NextResponse.json({ ok: true });
    }

    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: aprobar ? 'Negocio activado.' : 'Negocio rechazado.',
    });

    if (chatId && messageId) {
      const extra = aprobar
        ? `\n\n✅ Negocio dado de alta: ${comercioId} (verificado = true, estado_pago = activo)`
        : `\n\n❌ Negocio rechazado: ${comercioId}`;
      await telegramPost('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: `${textoOriginal}${extra}`,
        reply_markup: { inline_keyboard: [] },
      });
    }
    return NextResponse.json({ ok: true });
  }

  // Formato 2: conciliación en pagos_conciliacion
  const pagoMatch = data.match(/^pago:(aprobar|rechazar):\s*(.+)$/i);
  if (!pagoMatch) {
    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: `Acción no reconocida: ${data.slice(0, 40)}`,
      show_alert: true,
    });
    return NextResponse.json({ ok: true });
  }

  const accion = pagoMatch[1].toLowerCase();
  const pagoId = pagoMatch[2].trim();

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
  await supabase.from('pagos_conciliacion').update({ estado: nuevoEstado }).eq('id', pagoId);

  const obs = extraerObservaciones(pago.observaciones);
  let detalleExtra = '';

  if (accion === 'aprobar' && pago.tipo === 'socio_pase') {
    const codigo = normalizarCodigo(String(pago.codigo_ref || pago.referencia_id || ''));
    if (codigo) {
      await supabase
        .from('pases_qr')
        .upsert(
          { codigo, tipo_pase: 'visitante_ruta', activo: true, dni: obs.dni ?? null },
          { onConflict: 'codigo' }
        );
      detalleExtra = `\n\n✅ Pase activado en pases_qr: ${codigo}`;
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
    if (comercioId) {
      await supabase
        .from('comercios')
        .update({ verificado: true, estado_pago: 'activo' })
        .eq('id', comercioId);
      detalleExtra = `\n\n✅ Comercio dado de alta: ${comercioId} (verificado = true, estado_pago = activo)`;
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