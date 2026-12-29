import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function extraerColumnaFaltante(message: string): string | null {
  const match =
    message.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    message.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return match?.[1] ?? null;
}

export async function POST(req: NextRequest) {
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
    await supabase.from('pagos_conciliacion').update({ estado: 'rechazado' }).eq('id', pagoId);
    return NextResponse.json({ ok: true, estado: 'rechazado', pago_id: pagoId });
  }

  const obs =
    pago.observaciones && typeof pago.observaciones === 'object'
      ? (pago.observaciones as Record<string, unknown>)
      : {};

  const diasRaw = Number(pago.vigencia_dias ?? obs.vigencia_dias ?? 15);
  const dias = diasRaw === 365 ? 365 : 15;
  const planVigencia = dias === 365 ? '365d' : '15d';
  const referenciaId = String(pago.referencia_id ?? pago.codigo_ref ?? '').trim();
  const userId = pago.user_id ? String(pago.user_id) : obs.user_id ? String(obs.user_id) : null;

  const ahora = new Date();
  const venceEn = new Date(ahora.getTime() + dias * 24 * 60 * 60 * 1000).toISOString();

  if (pago.tipo === 'socio_pase' && referenciaId) {
    let pasePayload: Record<string, unknown> = {
      codigo: referenciaId,
      user_id: userId,
      tipo_pase: 'socio',
      dni: obs.dni ? String(obs.dni) : null,
      plan_vigencia: planVigencia,
      activado_en: ahora.toISOString(),
      vence_en: venceEn,
      activo: true,
    };

    for (let i = 0; i < 6; i++) {
      const { error } = await supabase
        .from('pases_qr')
        .upsert(pasePayload, { onConflict: 'codigo' });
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
    await supabase
      .from('comercios')
      .update({
        verificado: true,
        estado_pago: 'aprobado',
        estado_operativo: 'activo',
        activado_en: ahora.toISOString(),
        vence_en: venceEn,
      })
      .eq('id', referenciaId);
  }

  const { error: errUpd } = await supabase
    .from('pagos_conciliacion')
    .update({ estado: 'aprobado' })
    .eq('id', pagoId);

  if (errUpd) {
    return NextResponse.json({ ok: false, error: errUpd.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    estado: 'aprobado',
    pago_id: pagoId,
    referencia_id: referenciaId,
    user_id: userId,
    vence_en: venceEn,
  });
}