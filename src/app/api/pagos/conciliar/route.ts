import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { enviarAlertaTelegramPago } from '@/lib/telegram-conciliacion';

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

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'Configuración de Supabase incompleta.' }, { status: 500 });
  }

  const body = await req.json();
  const tipo = body?.tipo === 'comercio_mensualidad' ? 'comercio_mensualidad' : 'socio_pase';
  const referenciaId = String(body?.referencia_id ?? '').trim();
  const codigoRef = String(body?.codigo_ref ?? '').trim() || referenciaId;
  const monto = Number(body?.monto ?? 0);
  const medioPago = String(body?.medio_pago ?? 'yape_plin').trim();
  const numeroOperacion = body?.numero_operacion ? String(body.numero_operacion).trim() : null;
  const voucherUrl = body?.voucher_url ? String(body.voucher_url).trim() : null;

  if (!referenciaId || !Number.isFinite(monto) || monto <= 0) {
    return NextResponse.json(
      { error: 'Datos de pago incompletos (referencia_id y monto).' },
      { status: 400 }
    );
  }

  const baseHash = numeroOperacion
    ? `op:${medioPago}:${numeroOperacion.toLowerCase()}`
    : voucherUrl
      ? `url:${voucherUrl}`
      : null;

  const voucherHash = baseHash
    ? crypto.createHash('sha256').update(baseHash).digest('hex')
    : null;

  if (voucherHash) {
    const { data: duplicado } = await supabase
      .from('pagos_conciliacion')
      .select('id, estado')
      .eq('voucher_hash', voucherHash)
      .neq('estado', 'rechazado')
      .maybeSingle();

    if (duplicado) {
      return NextResponse.json(
        { error: 'Este comprobante u operación ya fue registrado.' },
        { status: 409 }
      );
    }
  }

  const { data: pago, error } = await supabase
    .from('pagos_conciliacion')
    .insert({
      tipo,
      referencia_id: referenciaId,
      codigo_ref: codigoRef,
      monto,
      medio_pago: medioPago,
      numero_operacion: numeroOperacion,
      voucher_hash: voucherHash,
      voucher_url: voucherUrl,
      estado: 'pendiente',
    })
    .select('*')
    .single();

  if (error || !pago) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo registrar el pago.' },
      { status: 500 }
    );
  }

  const alerta = await enviarAlertaTelegramPago({
    pagoId: pago.id,
    tipo,
    titulo: codigoRef,
    monto,
    medioPago,
    numeroOperacion,
    voucherUrl,
  });

  if (alerta.ok && alerta.messageId) {
    await supabase
      .from('pagos_conciliacion')
      .update({
        telegram_chat_id: process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || null,
        telegram_message_id: alerta.messageId,
      })
      .eq('id', pago.id);
  }

  return NextResponse.json(
    { pago, telegram_enviado: alerta.ok, telegram_error: alerta.error ?? null },
    { status: 201 }
  );
}