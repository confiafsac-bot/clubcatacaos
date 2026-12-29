import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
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

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function extraerObservaciones(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (webhookSecret) {
    const headerSecret = req.headers.get('x-telegram-bot-api-secret-token')?.trim() ?? '';
    if (!headerSecret || !timingSafeEqualStr(headerSecret, webhookSecret)) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY no configurado.' },
      { status: 500 }
    );
  }

  const update = await req.json().catch(() => null);
  const callback = update?.callback_query;
  if (!callback) return NextResponse.json({ ok: true });

  const callbackId = String(callback.id ?? '');
  const data = String(callback.data ?? '').trim();
  const chatId = callback.message?.chat?.id;
  const messageId = callback.message?.message_id;
  const textoOriginal = String(callback.message?.text ?? callback.message?.caption ?? '');

  const allowedChatId = (
    process.env.TELEGRAM_ADMIN_CHAT_ID ||
    process.env.TELEGRAM_CHAT_ID ||
    ''
  ).trim();
  if (allowedChatId && String(chatId ?? '') !== allowedChatId) {
    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: 'Chat no autorizado.',
      show_alert: true,
    });
    return NextResponse.json({ ok: true });
  }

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

    await telegramPost('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: error ? `Error: ${error.message}` : aprobar ? 'Negocio activado.' : 'Negocio rechazado.',
      show_alert: Boolean(error),
    });

    if (chatId && messageId && !error) {
      const extra = aprobar
        ? `\n\n✅ Negocio dado de alta: ${comercioId}`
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

  const obs = extraerObservaciones(pago.observaciones);
  const dni = obs.dni ? String(obs.dni).trim() || null : null;
  const userId = pago.user_id
    ? String(pago.user_id)
    : obs.user_id
    ? String(obs.user_id)
    : null;

  let detalleExtra = '';

  if (accion === 'aprobar') {
    const diasRaw = Number(pago.vigencia_dias ?? obs.vigencia_dias ?? 15);
    const dias = diasRaw === 365 ? 365 : 15;
    const planVigencia = dias === 365 ? '365d' : '15d';
    const ahora = new Date();
    const venceEn = new Date(ahora.getTime() + dias * 24 * 60 * 60 * 1000).toISOString();

    if (pago.tipo === 'socio_pase') {
      const codigo = normalizarCodigo(String(pago.codigo_ref || pago.referencia_id || ''));
      if (codigo) {
        const { data: existente } = await supabase
          .from('pases_qr')
          .select('id')
          .or(dni ? `codigo.eq.${codigo},dni.eq.${dni}` : `codigo.eq.${codigo}`)
          .limit(1)
          .maybeSingle();

        const payloadPase = {
          codigo,
          user_id: userId,
          tipo_pase: dias === 365 ? 'anual' : 'socio',
          dni,
          plan_vigencia: planVigencia,
          activado_en: ahora.toISOString(),
          vence_en: venceEn,
          activo: true,
        };

        const { error: errPase } = existente?.id
          ? await supabase.from('pases_qr').update(payloadPase).eq('id', existente.id)
          : await supabase.from('pases_qr').upsert(payloadPase, { onConflict: 'codigo' });

        if (errPase) {
          await telegramPost('answerCallbackQuery', {
            callback_query_id: callbackId,
            text: `Error activando pase: ${errPase.message}`,
            show_alert: true,
          });
          return NextResponse.json({ ok: true });
        }

        detalleExtra = `\n\n✅ Pase activado: ${codigo} (${planVigencia})`;
      }
    } else {
      const comercioId = String(pago.referencia_id || obs.comercio_id || pago.codigo_ref || '').trim();
      if (comercioId) {
        await supabase
          .from('comercios')
          .update({ verificado: true, estado_pago: 'activo' })
          .eq('id', comercioId);
        detalleExtra = `\n\n✅ Comercio dado de alta: ${comercioId}`;
      }
    }

    await supabase.from('pagos_conciliacion').update({ estado: 'aprobado' }).eq('id', pagoId);
  } else {
    await supabase.from('pagos_conciliacion').update({ estado: 'rechazado' }).eq('id', pagoId);
    detalleExtra = '\n\n❌ Pago marcado como rechazado.';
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