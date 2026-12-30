// src/lib/pagos-resolver.ts
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function extraerColumnaFaltante(message: string): string | null {
  const match =
    message.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    message.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return match?.[1] ?? null;
}

export async function resolverPago(pagoId: string, accion: 'aprobar' | 'rechazar') {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { ok: false as const, status: 500, error: 'Supabase no configurado.' };
  }

  const { data: pago, error: errPago } = await supabase
    .from('pagos_conciliacion')
    .select('*')
    .eq('id', pagoId)
    .maybeSingle();

  if (errPago) {
    return { ok: false as const, status: 500, error: errPago.message };
  }
  if (!pago) {
    return { ok: false as const, status: 404, error: 'Pago no encontrado.' };
  }

  if (accion === 'rechazar') {
    await supabase.from('pagos_conciliacion').update({ estado: 'rechazado' }).eq('id', pagoId);
    return { ok: true as const, status: 200, estado: 'rechazado', pago_id: pagoId };
  }

  const obsRaw = pago.observaciones;
  const obs =
    obsRaw && typeof obsRaw === 'object'
      ? (obsRaw as Record<string, unknown>)
      : (() => {
          try {
            return JSON.parse(String(obsRaw || '{}')) as Record<string, unknown>;
          } catch {
            return {};
          }
        })();

  const diasRaw = Number(pago.vigencia_dias ?? obs.vigencia_dias ?? 15);
  const dias = diasRaw === 365 ? 365 : 15;
  const planVigencia = dias === 365 ? '365d' : '15d';
  const referenciaId = String(pago.referencia_id ?? pago.codigo_ref ?? '').trim();
  const userId = pago.user_id ? String(pago.user_id) : obs.user_id ? String(obs.user_id) : null;
  const dni = obs.dni ? String(obs.dni).trim() || null : null;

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
      user_id: userId,
      tipo_pase: dias === 365 ? 'anual' : 'socio',
      dni,
      plan_vigencia: planVigencia,
      activado_en: ahora.toISOString(),
      vence_en: venceEn,
      activo: true,
    };

    for (let i = 0; i < 6; i++) {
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
      return { ok: false as const, status: 500, error: error.message };
    }
  }

  const { error: errUpd } = await supabase
    .from('pagos_conciliacion')
    .update({ estado: 'aprobado' })
    .eq('id', pagoId);

  if (errUpd) {
    return { ok: false as const, status: 500, error: errUpd.message };
  }

  return {
    ok: true as const,
    status: 200,
    estado: 'aprobado',
    pago_id: pagoId,
    referencia_id: referenciaId,
    user_id: userId,
    vence_en: venceEn,
  };
}