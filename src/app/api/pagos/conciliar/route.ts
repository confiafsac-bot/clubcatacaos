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
function extensionDesdeMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/heic' || mime === 'image/heif') return 'heic';
  return 'jpg';
}
export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Configuración de Supabase incompleta.' },
      { status: 500 }
    );
  }
  const contentType = req.headers.get('content-type') || '';
  let tipo: 'socio_pase' | 'comercio_mensualidad' = 'socio_pase';
  let referenciaId = '';
  let codigoRef = '';
  let monto = 0;
  let medioPago = 'plin_yape_otros_bancos_banco_dale';
  let numeroOperacion: string | null = null;
  let voucherUrl: string | null = null;
  let voucherBuffer: Buffer | null = null;
  let voucherMime = 'image/jpeg';
  let plan: string | null = null;
  let vigenciaDias: number | null = null;
  let nombre: string | null = null;
  let whatsapp: string | null = null;
  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    tipo =
      form.get('tipo') === 'comercio_mensualidad'
        ? 'comercio_mensualidad'
        : 'socio_pase';
    referenciaId = String(form.get('referencia_id') ?? '').trim();
    codigoRef = String(form.get('codigo_ref') ?? '').trim() || referenciaId;
    monto = Number(form.get('monto') ?? 0);
    medioPago = String(
      form.get('medio_pago') ?? 'plin_yape_otros_bancos_banco_dale'
    ).trim();
    const opRaw = form.get('numero_operacion');
    numeroOperacion = opRaw ? String(opRaw).trim() || null : null;
    plan = form.get('plan') ? String(form.get('plan')).trim() : null;
    const vigRaw = Number(form.get('vigencia_dias') ?? 0);
    vigenciaDias = Number.isFinite(vigRaw) && vigRaw > 0 ? vigRaw : null;
    nombre = form.get('nombre') ? String(form.get('nombre')).trim() : null;
    whatsapp = form.get('whatsapp') ? String(form.get('whatsapp')).trim() : null;
    const archivo = form.get('voucher');
    if (archivo && archivo instanceof File && archivo.size > 0) {
      if (!archivo.type.startsWith('image/')) {
        return NextResponse.json(
          { error: 'El voucher debe ser una imagen.' },
          { status: 400 }
        );
      }
      if (archivo.size > 6 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'El voucher supera los 6 MB.' },
          { status: 400 }
        );
      }
      voucherMime = archivo.type || 'image/jpeg';
      voucherBuffer = Buffer.from(await archivo.arrayBuffer());
    }
  } else {
    const body = await req.json();
    tipo =
      body?.tipo === 'comercio_mensualidad'
        ? 'comercio_mensualidad'
        : 'socio_pase';
    referenciaId = String(body?.referencia_id ?? '').trim();
    codigoRef = String(body?.codigo_ref ?? '').trim() || referenciaId;
    monto = Number(body?.monto ?? 0);
    medioPago = String(
      body?.medio_pago ?? 'plin_yape_otros_bancos_banco_dale'
    ).trim();
    numeroOperacion = body?.numero_operacion
      ? String(body.numero_operacion).trim()
      : null;
    voucherUrl = body?.voucher_url ? String(body.voucher_url).trim() : null;
    plan = body?.plan ? String(body.plan).trim() : null;
    vigenciaDias = body?.vigencia_dias ? Number(body.vigencia_dias) : null;
    nombre = body?.nombre ? String(body.nombre).trim() : null;
    whatsapp = body?.whatsapp ? String(body.whatsapp).trim() : null;
  }
  if (!referenciaId || !Number.isFinite(monto) || monto <= 0) {
    return NextResponse.json(
      { error: 'Datos de pago incompletos (referencia_id y monto).' },
      { status: 400 }
    );
  }
  const fileHash = voucherBuffer
    ? crypto.createHash('sha256').update(voucherBuffer).digest('hex')
    : null;
  const baseHash = numeroOperacion
    ? `op:${medioPago}:${numeroOperacion.toLowerCase()}`
    : fileHash
      ? `file:${fileHash}`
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
      .eq('estado', 'aprobado')
      .maybeSingle();
    if (duplicado) {
      return NextResponse.json(
        { error: 'Este comprobante u operación ya fue aprobado anteriormente.' },
        { status: 409 }
      );
    }
  }
  let storageError: string | null = null;
  if (voucherBuffer && fileHash) {
    const ext = extensionDesdeMime(voucherMime);
    const path = `${tipo}/${codigoRef}-${fileHash.slice(0, 12)}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from('vouchers')
      .upload(path, voucherBuffer, {
        contentType: voucherMime,
        upsert: false,
      });
    if (uploadError) {
      storageError = uploadError.message;
    } else {
      const { data: pub } = supabase.storage.from('vouchers').getPublicUrl(path);
      voucherUrl = pub?.publicUrl || null;
    }
  }
  const observaciones = JSON.stringify({
    nombre,
    whatsapp,
    plan,
    vigencia_dias: vigenciaDias,
  });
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
      observaciones,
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
    plan,
    vigenciaDias,
    nombre,
    whatsapp,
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
    {
      pago,
      codigo_ref: codigoRef,
      storage_error: storageError,
      telegram_enviado: alerta.ok,
      telegram_error: alerta.error ?? null,
    },
    { status: 201 }
  );
}
