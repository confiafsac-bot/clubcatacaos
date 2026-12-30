import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

type PlanVigencia = '15d' | '365d';

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarPlan(raw: unknown): PlanVigencia {
  const val = String(raw ?? '').toLowerCase();
  return val === '365d' || val === 'anual' || val === '365' ? '365d' : '15d';
}

function esErrorColumnaInexistente(message?: string | null): boolean {
  const msg = String(message ?? '').toLowerCase();
  return msg.includes('column') && (msg.includes('does not exist') || msg.includes('schema cache'));
}

async function notificarTelegram(params: {
  pagoId: string;
  tipo: string;
  referenciaId: string;
  monto: number;
  planVigencia: PlanVigencia;
  voucherUrl: string | null;
  reglamentoVersion: string | null;
}): Promise<{ enviado: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { enviado: false, error: 'Telegram no configurado.' };
  }

  const lineas = [
    '🧾 *Nuevo voucher pendiente de conciliación*',
    `• ID: \`${params.pagoId}\``,
    `• Tipo: *${params.tipo}*`,
    `• Referencia: \`${params.referenciaId}\``,
    `• Plan: *${params.planVigencia}* · Monto: *S/. ${params.monto.toFixed(2)}*`,
    params.reglamentoVersion
      ? `• Reglamento aceptado: *v${params.reglamentoVersion}*`
      : null,
    params.voucherUrl ? `• Voucher: ${params.voucherUrl}` : null,
  ].filter(Boolean);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lineas.join('\n'),
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '✅ Aprobar', callback_data: `pago:aprobar:${params.pagoId}` },
              { text: '❌ Rechazar', callback_data: `pago:rechazar:${params.pagoId}` },
            ],
          ],
        },
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      return { enviado: false, error: String(data?.description || 'Error Telegram') };
    }
    return { enviado: true };
  } catch (err) {
    return {
      enviado: false,
      error: err instanceof Error ? err.message : 'Error de red Telegram',
    };
  }
}

async function registrarAceptacionReglamentoEnPase(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  params: {
    codigo: string;
    planVigencia: PlanVigencia;
    reglamentoAceptadoEn: string;
    reglamentoVersion: string;
    titular?: string | null;
    dni?: string | null;
    whatsapp?: string | null;
  }
) {
  const payloadUpdate = {
    reglamento_aceptado_en: params.reglamentoAceptadoEn,
    reglamento_version: params.reglamentoVersion,
  };

  const { data: updated, error: updateError } = await supabase
    .from('pases_qr')
    .update(payloadUpdate)
    .eq('codigo', params.codigo)
    .select('codigo')
    .maybeSingle();

  if (updateError) {
    if (esErrorColumnaInexistente(updateError.message)) {
      return { guardado: false, motivo: 'columnas_pendientes_migracion' };
    }
    return { guardado: false, motivo: updateError.message };
  }

  if (updated?.codigo) {
    return { guardado: true };
  }

  const { error: insertError } = await supabase.from('pases_qr').insert({
    codigo: params.codigo,
    estado: 'pendiente',
    plan_vigencia: params.planVigencia,
    titular: params.titular || null,
    dni: params.dni || null,
    whatsapp: params.whatsapp || null,
    reglamento_aceptado_en: params.reglamentoAceptadoEn,
    reglamento_version: params.reglamentoVersion,
  });

  if (insertError) {
    if (esErrorColumnaInexistente(insertError.message)) {
      return { guardado: false, motivo: 'columnas_pendientes_migracion' };
    }
    return { guardado: false, motivo: insertError.message };
  }

  return { guardado: true };
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  let body: Record<string, unknown> = {};
  let voucherUrl: string | null = null;

  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData().catch(() => null);
    if (!form) {
      return NextResponse.json(
        { ok: false, error: 'FormData inválido.' },
        { status: 400 }
      );
    }
    for (const [k, v] of form.entries()) {
      if (typeof v === 'string') body[k] = v;
    }
    const file = form.get('voucher') || form.get('file');
    if (file && typeof file === 'object' && 'arrayBuffer' in file) {
      const f = file as File;
      const ext = (f.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `vouchers/pase-${Date.now()}.${ext}`;
      const buf = Buffer.from(await f.arrayBuffer());
      const { error: upErr } = await supabase.storage
        .from('comercios')
        .upload(path, buf, { contentType: f.type || 'image/jpeg', upsert: true });
      if (!upErr) {
        const { data: pub } = supabase.storage.from('comercios').getPublicUrl(path);
        voucherUrl = pub?.publicUrl || null;
      }
    }
  } else {
    body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  }

  const tipo = String(body.tipo ?? 'socio_pase').trim() || 'socio_pase';
  const referenciaRaw = String(body.referencia_id ?? body.codigo_ref ?? '').trim();
  const referenciaId = normalizarCodigo(
    referenciaRaw || `CC-${Date.now().toString().slice(-5)}`
  );
  const planVigencia = normalizarPlan(body.plan_vigencia ?? body.plan);
  const monto = Math.max(
    0,
    Number(body.monto ?? (planVigencia === '365d' ? 50 : 5)) || 0
  );
  voucherUrl =
    voucherUrl ||
    (typeof body.voucher_url === 'string' && body.voucher_url.trim()
      ? body.voucher_url.trim()
      : null);

  const obs =
    body.observaciones && typeof body.observaciones === 'object'
      ? (body.observaciones as Record<string, unknown>)
      : {};

  const reglamentoAceptado =
    body.reglamento_aceptado === true || obs.reglamento_aceptado === true;
  const reglamentoVersion = String(
    body.reglamento_version ?? obs.reglamento_version ?? '1.0'
  ).trim() || '1.0';
  const reglamentoAceptadoEn = reglamentoAceptado ? new Date().toISOString() : null;

  const observacionesFinal = {
    ...obs,
    plan_vigencia: planVigencia,
    reglamento_aceptado: reglamentoAceptado,
    reglamento_version: reglamentoVersion,
    ...(reglamentoAceptadoEn ? { reglamento_aceptado_en: reglamentoAceptadoEn } : {}),
  };

  const { data: pago, error: pagoErr } = await supabase
    .from('pagos_conciliacion')
    .insert({
      tipo,
      referencia_id: referenciaId,
      monto,
      plan_vigencia: planVigencia,
      voucher_url: voucherUrl,
      estado: 'pendiente',
      observaciones: observacionesFinal,
    })
    .select('*')
    .single();

  if (pagoErr) {
    return NextResponse.json(
      { ok: false, error: pagoErr.message },
      { status: 500 }
    );
  }

  let reglamentoStatus: { guardado: boolean; motivo?: string } | null = null;
  if (tipo === 'socio_pase' && reglamentoAceptado && reglamentoAceptadoEn) {
    reglamentoStatus = await registrarAceptacionReglamentoEnPase(supabase, {
      codigo: referenciaId,
      planVigencia,
      reglamentoAceptadoEn,
      reglamentoVersion,
      titular: typeof obs.nombre === 'string' ? obs.nombre : null,
      dni: typeof obs.dni === 'string' ? obs.dni : null,
      whatsapp: typeof obs.whatsapp === 'string' ? obs.whatsapp : null,
    });
  }

  const telegram = await notificarTelegram({
    pagoId: String(pago.id),
    tipo,
    referenciaId,
    monto,
    planVigencia,
    voucherUrl,
    reglamentoVersion: reglamentoAceptado ? reglamentoVersion : null,
  });

  return NextResponse.json(
    {
      ok: true,
      pago,
      reglamento: reglamentoStatus,
      telegram,
    },
    { status: 201 }
  );
}