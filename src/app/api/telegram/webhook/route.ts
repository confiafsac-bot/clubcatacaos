import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { answerCallbackQuery, editTelegramText } from '@/lib/telegram';

function getAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: NextRequest) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (secret) {
    const headerSecret = req.headers.get('x-telegram-bot-api-secret-token');
    if (headerSecret !== secret) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
  }

  const update = await req.json().catch(() => null);
  const cb = update?.callback_query;
  if (!cb?.data || !cb?.id) {
    return NextResponse.json({ ok: true });
  }

  const supabase = getAdmin();
  if (!supabase) {
    await answerCallbackQuery(cb.id, 'Falta configuración en servidor');
    return NextResponse.json({ ok: true });
  }

  const [accion, id] = String(cb.data).split(':');
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;

  if (accion === 'com_ok' && id) {
    await supabase
      .from('comercios')
      .update({ verificado: true, estado_pago: 'activo' })
      .eq('id', id);
    await answerCallbackQuery(cb.id, 'Comercio activado');
    if (chatId && messageId) {
      await editTelegramText(chatId, messageId, `✅ Comercio <code>${id}</code> ACTIVADO.`);
    }
  } else if (accion === 'com_del' && id) {
    await supabase.from('comercios').delete().eq('id', id);
    await answerCallbackQuery(cb.id, 'Comercio eliminado');
    if (chatId && messageId) {
      await editTelegramText(chatId, messageId, `🗑️ Comercio <code>${id}</code> ELIMINADO.`);
    }
  } else if (accion === 'pase_ok' && id) {
    const { data: sol } = await supabase
      .from('solicitudes_pase')
      .update({ estado: 'aprobado' })
      .eq('id', id)
      .select('dni, codigo_pase')
      .single();

    if (sol) {
      await supabase.from('pases_qr').upsert(
        {
          codigo: sol.codigo_pase,
          dni: sol.dni,
          tipo_pase: 'visitante',
          activo: true,
        },
        { onConflict: 'codigo' }
      );
    }
    await answerCallbackQuery(cb.id, 'Pase activado');
    if (chatId && messageId) {
      await editTelegramText(
        chatId,
        messageId,
        `✅ Pase <b>${sol?.codigo_pase ?? id}</b> (DNI ${sol?.dni ?? ''}) ACTIVADO.`
      );
    }
  } else if (accion === 'pase_del' && id) {
    await supabase.from('solicitudes_pase').update({ estado: 'rechazado' }).eq('id', id);
    await answerCallbackQuery(cb.id, 'Solicitud eliminada');
    if (chatId && messageId) {
      await editTelegramText(chatId, messageId, `🗑️ Solicitud de pase <code>${id}</code> ELIMINADA.`);
    }
  }

  return NextResponse.json({ ok: true });
}