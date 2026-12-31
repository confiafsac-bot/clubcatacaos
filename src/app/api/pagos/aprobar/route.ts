import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { requireAdmin } from '@/lib/admin-auth';

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function extraerColumnaFaltante(message: string): string | null {
  const match =
    message.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    message.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return match?.[1] ?? null;
}

function parseObservaciones(raw: unknown): Record<string, unknown> {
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

async function notificarTelegram(texto: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();

  if (!token || !chatId) {
    return {
      ok: false,
      error: 'Falta TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID en el entorno.',
    };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: texto,
        disable_web_page_preview: true,
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
    } | null;

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.description || `HTTP ${res.status} al enviar a Telegram.`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error de red con Telegram.',
    };
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: 'Supabase no configurado.' }, { status: 500 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const pagoId = String(body?.pago_id ?? body?.id ?? '').trim();
  const accion = String(body?.accion ?? 'aprobar').toLowerCase();

  if (!pagoId) {
    return NextResponse.json({ ok: false, error: 'Falta pago_id.' }, { status: 400 });
  }

  const { data: pago, error: errPago } = await supabase
    .from('pagos_conciliacion')
    .select('*')
    .eq('id', pagoId)
    .maybeSingle();

  if (errPago) {
    return NextResponse.json({ ok: false, error: errPago.message }, { status: 500 });
  }
  if (!pago) {
    return NextResponse.json({ ok: false, error: 'Pago no encontrado.' }, { status: 404 });
  }

  if (accion === 'rechazar') {
    const { error: errRech } = await supabase
      .from('pagos_conciliacion')
      .update({ estado: 'rechazado' })
      .eq('id', pagoId);

    if (errRech) {
      return NextResponse.json({ ok: false, error: errRech.message }, { status: 500 });
    }

    const tgRech = await notificarTelegram(
      [
        '❌ Pago rechazado en Club Catacaos',
        `• Pago ID: ${pagoId}`,
        `• Tipo: ${String(pago.tipo ?? '')}`,
        `• Ref: ${String(pago.referencia_id ?? pago.codigo_ref ?? '')}`,
      ].join('\n')
    );
    if (!tgRech.ok) console.error('[telegram-aprobar-rechazar]', tgRech.error);

    return NextResponse.json({
      ok: true,
      estado: 'rechazado',
      pago_id: pagoId,
      telegram_ok: tgRech.ok,
      telegram_error: tgRech.ok ? null : tgRech.error,
    });
  }

  const obs = parseObservaciones(pago.observaciones);
  const diasRaw = Number(pago.vigencia_dias ?? obs.vigencia_dias ?? 15);
  const dias = diasRaw === 365 ? 365 : 15;
  const planVigencia = dias === 365 ? '365d' : '15d';
  const referenciaRaw = String(pago.referencia_id ?? pago.codigo_ref ?? '').trim();
  const referenciaId = pago.tipo === 'socio_pase' ? normalizarCodigo(referenciaRaw) : referenciaRaw;
  const userId = pago.user_id
    ? String(pago.user_id)
    : obs.user_id
    ? String(obs.user_id)
    : null;
  const dni = obs.dni ? String(obs.dni).trim() || null : null;
  const titularObs =
    String(obs.nombre ?? obs.titular ?? obs.nombre_completo ?? '').trim() || null;

  const ahora = new Date();
  const venceEn = new Date(ahora.getTime() + dias * 24 * 60 * 60 * 1000).toISOString();

  if (pago.tipo === 'socio_pase' && referenciaId) {
    const { data: existente } = await supabase
      .from('pases_qr')
      .select('id')
      .or(dni ? `codigo.eq.${referenciaId},dni.eq.${dni}` : `codigo.eq.${referenciaId}`)
      .limit(1)
      .maybeSingle();

    let pasePayload: Record<string, unknown> = {
      codigo: referenciaId,
      titular: titularObs,
      user_id: userId,
      tipo_pase: dias === 365 ? 'anual' : 'socio',
      dni,
      plan_vigencia: planVigencia,
      activado_en: ahora.toISOString(),
      vence_en: venceEn,
      activo: true,
      estado: 'activo',
    };

    for (let i = 0; i < 8; i++) {
      const query = existente?.id
        ? supabase.from('pases_qr').update(pasePayload).eq('id', existente.id)
        : supabase.from('pases_qr').upsert(pasePayload, { onConflict: 'codigo' });

      const { error } = await query;
      if (!error) break;

      const faltante = extraerColumnaFaltante(error.message);
      if (faltante && faltante in pasePayload) {
        const next = { ...pasePayload };
        delete next[faltante];
        pasePayload = next;
        continue;
      }
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }
  }

  if (pago.tipo === 'comercio_mensualidad' && referenciaId) {
    const { error: errComercio } = await supabase
      .from('comercios')
      .update({
        verificado: true,
        estado_pago: 'aprobado',
        estado_operativo: 'activo',
        activado_en: ahora.toISOString(),
        vence_en: venceEn,
      })
      .eq('id', referenciaId);

    if (errComercio) {
      return NextResponse.json({ ok: false, error: errComercio.message }, { status: 500 });
    }
  }

  const { error: errUpd } = await supabase
    .from('pagos_conciliacion')
    .update({ estado: 'aprobado' })
    .eq('id', pagoId);

  if (errUpd) {
    return NextResponse.json({ ok: false, error: errUpd.message }, { status: 500 });
  }

  const tgOk = await notificarTelegram(
    [
      '✅ Pago aprobado en Club Catacaos',
      `• Pago ID: ${pagoId}`,
      `• Tipo: ${String(pago.tipo ?? '')} · Ref: ${referenciaId || '—'}`,
      `• Vigencia: ${planVigencia} · Vence: ${venceEn.slice(0, 10)}`,
    ].join('\n')
  );
  if (!tgOk.ok) console.error('[telegram-aprobar]', tgOk.error);

  return NextResponse.json({
    ok: true,
    estado: 'aprobado',
    pago_id: pagoId,
    referencia_id: referenciaId,
    user_id: userId,
    vence_en: venceEn,
    telegram_ok: tgOk.ok,
    telegram_error: tgOk.ok ? null : tgOk.error,
  });
}