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

async function responderCallback(callbackQueryId: string, text: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      text,
      show_alert: false,
    }),
  });
}

async function editarMensaje(
  chatId: number | string,
  messageId: number,
  texto: string
) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/editMessageReplyMarkup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      reply_markup: { inline_keyboard: [] },
    }),
  });
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      reply_to_message_id: messageId,
      text: texto,
    }),
  });
}

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const headerSecret = req.headers.get('x-telegram-bot-api-secret-token')?.trim();
  if (expectedSecret && headerSecret !== expectedSecret) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  const update = (await req.json()) as {
    callback_query?: {
      id: string;
      data?: string;
      from?: { id?: number };
      message?: { message_id: number; chat: { id: number | string } };
    };
  };

  const cb = update.callback_query;
  if (!cb?.data || !cb.message) {
    return NextResponse.json({ ok: true });
  }

  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  const senderId = cb.from?.id ? String(cb.from.id) : '';
  const chatId = String(cb.message.chat.id);
  if (adminChatId && senderId !== adminChatId && chatId !== adminChatId) {
    await responderCallback(cb.id, 'Sin permiso de administrador.');
    return NextResponse.json({ ok: true });
  }

  const partes = cb.data.split(':');
  if (partes.length !== 3 || partes[0] !== 'pago') {
    await responderCallback(cb.id, 'Acción no reconocida.');
    return NextResponse.json({ ok: true });
  }

  const [, accion, pagoId] = partes;
  const aprobar = accion === 'aprobar';
  const rechazar = accion === 'rechazar';
  if (!aprobar && !rechazar) {
    await responderCallback(cb.id, 'Acción inválida.');
    return NextResponse.json({ ok: true });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    await responderCallback(cb.id, 'Falta SERVICE_ROLE_KEY.');
    return NextResponse.json({ ok: true });
  }

  const { data: pago } = await supabase
    .from('pagos_conciliacion')
    .select('*')
    .eq('id', pagoId)
    .maybeSingle();

  if (!pago) {
    await responderCallback(cb.id, 'Pago no encontrado.');
    return NextResponse.json({ ok: true });
  }

  const nuevoEstado = aprobar ? 'aprobado' : 'rechazado';
  await supabase
    .from('pagos_conciliacion')
    .update({ estado: nuevoEstado, revisado_en: new Date().toISOString() })
    .eq('id', pagoId);

  if (aprobar) {
    if (pago.tipo === 'socio_pase') {
      await supabase
        .from('pases')
        .update({ estado: 'activo' })
        .eq('id', pago.referencia_id);
    } else if (pago.tipo === 'comercio_mensualidad') {
      await supabase
        .from('comercios')
        .update({ verificado: true, estado_operativo: 'activo' })
        .eq('id', pago.referencia_id);
    }
  }

  await responderCallback(
    cb.id,
    aprobar ? 'Pago aprobado y activado.' : 'Pago rechazado.'
  );
  await editarMensaje(
    cb.message.chat.id,
    cb.message.message_id,
    aprobar
      ? `✅ APROBADO: ${pago.codigo_ref || pago.referencia_id}`
      : `❌ RECHAZADO: ${pago.codigo_ref || pago.referencia_id}`
  );

  return NextResponse.json({ ok: true });
}