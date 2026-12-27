import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
type TelegramCallbackUpdate = {
  callback_query?: {
    id: string;
    data?: string;
    from?: { id?: number };
    message?: {
      message_id: number;
      chat: { id: number | string };
    };
  };
};
type PagoConciliacionRow = {
  id: string;
  tipo: 'socio_pase' | 'comercio_mensualidad' | string;
  referencia_id: string;
  codigo_ref?: string | null;
  estado: 'pendiente' | 'aprobado' | 'rechazado' | string;
};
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
  }).catch(() => {});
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
  }).catch(() => {});
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      reply_to_message_id: messageId,
      text: texto,
    }),
  }).catch(() => {});
}
export async function GET() {
  return NextResponse.json({
    ok: true,
    route: '/api/telegram/webhook',
    methods: ['POST'],
  });
}
export async function POST(req: NextRequest) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  const headerSecret = req.headers.get('x-telegram-bot-api-secret-token')?.trim();
  if (expectedSecret && headerSecret !== expectedSecret) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }
  let update: TelegramCallbackUpdate;
  try {
    update = (await req.json()) as TelegramCallbackUpdate;
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }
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
  const { data: pagoData, error: pagoErr } = await supabase
    .from('pagos_conciliacion')
    .select('id, tipo, referencia_id, codigo_ref, estado')
    .eq('id', pagoId)
    .maybeSingle();
  const pago = pagoData as PagoConciliacionRow | null;
  if (pagoErr || !pago) {
    await responderCallback(cb.id, 'Pago no encontrado.');
    return NextResponse.json({ ok: true });
  }
  const referenciaEtiqueta = pago.codigo_ref || pago.referencia_id;
  if (pago.estado !== 'pendiente') {
    await responderCallback(cb.id, `Ya estaba ${pago.estado}.`);
    await editarMensaje(
      cb.message.chat.id,
      cb.message.message_id,
      pago.estado === 'aprobado'
        ? `✅ YA APROBADO: ${referenciaEtiqueta}`
        : `❌ YA RECHAZADO: ${referenciaEtiqueta}`
    );
    return NextResponse.json({ ok: true });
  }
  const nuevoEstado = aprobar ? 'aprobado' : 'rechazado';
  const { error: updateErr } = await supabase
    .from('pagos_conciliacion')
    .update({
      estado: nuevoEstado,
      revisado_en: new Date().toISOString(),
    })
    .eq('id', pagoId)
    .eq('estado', 'pendiente');
  if (updateErr) {
    await responderCallback(cb.id, 'Error al actualizar pago.');
    return NextResponse.json({ ok: true });
  }
  if (aprobar) {
    if (pago.tipo === 'socio_pase') {
      const ahora = new Date();
      const venceEn = new Date(ahora);
      venceEn.setDate(venceEn.getDate() + 15); // 15 días por defecto para pase masivo

      const payloadActivacion = {
        activo: true,
        activado_en: ahora.toISOString(),
        vence_en: venceEn.toISOString(),
      };

      const { data: updatedById } = await supabase
        .from('pases_qr')
        .update(payloadActivacion)
        .eq('id', pago.referencia_id)
        .select('id');

      if (!updatedById || updatedById.length === 0) {
        await supabase
          .from('pases_qr')
          .update(payloadActivacion)
          .eq('codigo', pago.codigo_ref || pago.referencia_id);
      }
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
      ? `✅ APROBADO: ${referenciaEtiqueta}`
      : `❌ RECHAZADO: ${referenciaEtiqueta}`
  );
  return NextResponse.json({ ok: true });
}
