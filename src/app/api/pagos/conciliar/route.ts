import { NextRequest, NextResponse } from 'next/server';
import { verificarAdmin } from '@/lib/admin-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

const CUPO_FUNDADORES_MAX = 100;

type CategoriaMiembro = 'fundador' | 'activo' | 'premium';

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarCategoria(raw: unknown): CategoriaMiembro {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'fundador') return 'fundador';
  if (val === 'premium') return 'premium';
  return 'activo';
}

function normalizarPlan(raw: unknown): '15d' | '365d' {
  const val = String(raw ?? '').trim().toLowerCase();
  return val === '365d' || val === 'anual' || val === '365' ? '365d' : '15d';
}

function calcularVenceEn(planVigencia: string | null | undefined): string {
  const dias = normalizarPlan(planVigencia) === '365d' ? 365 : 15;
  return new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString();
}

function esErrorColumnaInexistente(message?: string | null): boolean {
  const msg = String(message ?? '').toLowerCase();
  return (
    msg.includes('column') &&
    (msg.includes('does not exist') || msg.includes('schema cache'))
  );
}

function getBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.clubcatacaos.com').replace(
    /\/+$/,
    ''
  );
}

async function notificarTelegramPago(texto: string): Promise<{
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

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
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
  } finally {
    clearTimeout(timer);
  }
}

async function asignarSiguienteNumeroFundador(
  supabase: NonNullable<ReturnType<typeof getSupabaseAdmin>>,
  codigoExcluir?: string
): Promise<number | null> {
  const { data, error } = await supabase
    .from('pases_qr')
    .select('codigo, numero_fundador, categoria_miembro')
    .not('numero_fundador', 'is', null);

  if (error) {
    if (esErrorColumnaInexistente(error.message)) return null;
    throw new Error(error.message);
  }

  const ocupados = new Set<number>();
  for (const row of data ?? []) {
    const cod = normalizarCodigo(String(row.codigo ?? ''));
    if (codigoExcluir && cod === normalizarCodigo(codigoExcluir)) continue;
    const num = Number(row.numero_fundador);
    if (Number.isInteger(num) && num >= 1 && num <= CUPO_FUNDADORES_MAX) {
      ocupados.add(num);
    }
  }

  for (let candidato = 1; candidato <= CUPO_FUNDADORES_MAX; candidato += 1) {
    if (!ocupados.has(candidato)) {
      return candidato;
    }
  }

  return null;
}

export async function GET(req: NextRequest) {
  const auth = await verificarAdmin(req);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const estado = req.nextUrl.searchParams.get('estado')?.trim() || '';
  const tipo = req.nextUrl.searchParams.get('tipo')?.trim() || '';

  const buildQuery = (columnaOrden: 'created_at' | 'creado_en') => {
    let query = supabase
      .from('pagos_conciliacion')
      .select('*')
      .order(columnaOrden, { ascending: false, nullsFirst: false })
      .limit(100);

    if (estado) query = query.eq('estado', estado);
    if (tipo) query = query.eq('tipo', tipo);
    return query;
  };

  let { data, error } = await buildQuery('created_at');
  if (error && esErrorColumnaInexistente(error.message)) {
    const respaldo = await buildQuery('creado_en');
    data = respaldo.data;
    error = respaldo.error;
  }

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, pagos: data ?? [] });
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const tipoRaw = String(body?.tipo ?? 'pase_qr').trim();
  const tipo = tipoRaw === 'socio_pase' ? 'pase_qr' : tipoRaw;

  const referenciaRaw = String(
    body?.referencia_id ?? body?.codigo_ref ?? ''
  ).trim();
  const referenciaId =
    tipo === 'pase_qr' ? normalizarCodigo(referenciaRaw) : referenciaRaw;
  const monto = Math.max(0, Number(body?.monto ?? 0) || 0);
  const planVigencia = normalizarPlan(body?.plan_vigencia ?? body?.plan ?? '15d');
  const voucherUrl =
    typeof body?.voucher_url === 'string' && body.voucher_url.trim()
      ? body.voucher_url.trim()
      : null;
  const observaciones =
    body?.observaciones && typeof body.observaciones === 'object'
      ? (body.observaciones as Record<string, unknown>)
      : {};

  if (!referenciaId) {
    return NextResponse.json(
      { ok: false, error: 'referencia_id es obligatorio.' },
      { status: 400 }
    );
  }

  const categoriaSolicitada = normalizarCategoria(
    body?.categoria_miembro ?? observaciones.categoria_miembro ?? 'activo'
  );

  const { data, error } = await supabase
    .from('pagos_conciliacion')
    .insert({
      tipo,
      referencia_id: referenciaId,
      monto,
      plan_vigencia: planVigencia,
      voucher_url: voucherUrl,
      estado: 'pendiente',
      observaciones: {
        ...observaciones,
        categoria_miembro: categoriaSolicitada,
      },
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  const titularObs =
    typeof observaciones.nombre === 'string' && observaciones.nombre.trim()
      ? observaciones.nombre.trim()
      : null;
  const whatsappObs =
    typeof observaciones.whatsapp === 'string' && observaciones.whatsapp.trim()
      ? observaciones.whatsapp.trim()
      : null;

  const mensaje = [
    '🆕 Nueva solicitud en Club Catacaos',
    `• Tipo: ${tipo}`,
    `• Referencia: ${referenciaId}`,
    `• Plan: ${planVigencia} · Categoría: ${categoriaSolicitada}`,
    `• Monto: S/. ${monto.toFixed(2)}`,
    titularObs ? `• Titular: ${titularObs}` : null,
    whatsappObs ? `• WhatsApp: ${whatsappObs}` : null,
    voucherUrl ? `• Voucher: ${voucherUrl}` : '• Voucher: no adjunto',
    `• Conciliar: ${getBaseUrl()}/admin/pagos`,
  ]
    .filter(Boolean)
    .join('\n');

  const tg = await notificarTelegramPago(mensaje);
  if (!tg.ok) {
    console.error('[telegram-pago]', tg.error);
  }

  return NextResponse.json(
    {
      ok: true,
      pago: data,
      telegram: {
        enviado: tg.ok,
        motivo: tg.ok ? null : tg.error,
      },
      telegram_ok: tg.ok,
      telegram_error: tg.ok ? null : tg.error,
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await verificarAdmin(req);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const pagoId = String(body?.id ?? body?.pago_id ?? '').trim();
  const accion = String(body?.accion ?? body?.estado ?? '')
    .trim()
    .toLowerCase();

  if (!pagoId) {
    return NextResponse.json(
      { ok: false, error: 'El campo id es obligatorio.' },
      { status: 400 }
    );
  }

  const nuevoEstado =
    accion === 'rechazar' || accion === 'rechazado' ? 'rechazado' : 'aprobado';

  const { data: pago, error: errPago } = await supabase
    .from('pagos_conciliacion')
    .select('*')
    .eq('id', pagoId)
    .single();

  if (errPago || !pago) {
    return NextResponse.json(
      { ok: false, error: 'Solicitud de pago no encontrada.' },
      { status: 404 }
    );
  }

  const obs =
    pago.observaciones && typeof pago.observaciones === 'object'
      ? (pago.observaciones as Record<string, unknown>)
      : {};

  const { data: pagoActualizado, error: errUpdatePago } = await supabase
    .from('pagos_conciliacion')
    .update({
      estado: nuevoEstado,
      revisado_en: new Date().toISOString(),
    })
    .eq('id', pagoId)
    .select('*')
    .single();

  if (errUpdatePago) {
    return NextResponse.json(
      { ok: false, error: errUpdatePago.message },
      { status: 500 }
    );
  }

  let numeroFundadorAsignado: number | null = null;

  if (nuevoEstado === 'aprobado' && pago.tipo === 'pase_qr') {
    const codigoPase = normalizarCodigo(String(pago.referencia_id ?? ''));
    const planVigencia = normalizarPlan(
      pago.plan_vigencia ?? obs.plan_vigencia ?? '15d'
    );
    const venceEn = calcularVenceEn(planVigencia);
    const categoriaObs = normalizarCategoria(obs.categoria_miembro ?? 'activo');
    const titularObs =
      typeof obs.nombre === 'string' && obs.nombre.trim()
        ? obs.nombre.trim()
        : null;

    const { data: paseActual } = await supabase
      .from('pases_qr')
      .select('codigo, categoria_miembro, numero_fundador')
      .eq('codigo', codigoPase)
      .maybeSingle();

    const categoriaFinal = normalizarCategoria(
      paseActual?.categoria_miembro ?? categoriaObs
    );

    const numeroExistente = Number(paseActual?.numero_fundador);
    if (
      Number.isInteger(numeroExistente) &&
      numeroExistente >= 1 &&
      numeroExistente <= CUPO_FUNDADORES_MAX
    ) {
      numeroFundadorAsignado = numeroExistente;
    } else if (categoriaFinal === 'fundador') {
      numeroFundadorAsignado = await asignarSiguienteNumeroFundador(
        supabase,
        codigoPase
      );
    }

    const payloadPase: Record<string, unknown> = {
      codigo: codigoPase,
      estado: 'activo',
      plan_vigencia: planVigencia,
      vence_en: venceEn,
      categoria_miembro:
        numeroFundadorAsignado !== null ? 'fundador' : categoriaFinal,
    };

    if (titularObs) {
      payloadPase.titular = titularObs;
    }
    if (numeroFundadorAsignado !== null) {
      payloadPase.numero_fundador = numeroFundadorAsignado;
    }

    const { error: errPase } = await supabase
      .from('pases_qr')
      .upsert(payloadPase, { onConflict: 'codigo' });

    if (errPase && esErrorColumnaInexistente(errPase.message)) {
      await supabase
        .from('pases_qr')
        .upsert(
          {
            codigo: codigoPase,
            estado: 'activo',
            plan_vigencia: planVigencia,
            vence_en: venceEn,
          },
          { onConflict: 'codigo' }
        );
    }
  }

  if (nuevoEstado === 'aprobado' && pago.tipo === 'comercio_upgrade') {
    const comercioId = String(pago.referencia_id ?? '').trim();
    const nivelSolicitado = String(obs.nivel_solicitado ?? 'destacado').trim();
    if (comercioId) {
      await supabase
        .from('comercios')
        .update({
          verificado: true,
          estado_pago: 'activo',
          nivel_comercial: nivelSolicitado,
          es_destacado:
            nivelSolicitado === 'destacado' || nivelSolicitado === 'patrocinador',
        })
        .eq('id', comercioId);
    }
  }

  const tgPatch = await notificarTelegramPago(
    [
      nuevoEstado === 'aprobado' ? '✅ Pago aprobado' : '❌ Pago rechazado',
      `• ID: ${pagoId}`,
      `• Tipo: ${pago.tipo} · Ref: ${pago.referencia_id}`,
      numeroFundadorAsignado !== null
        ? `• Fundador asignado: #${numeroFundadorAsignado}`
        : null,
    ]
      .filter(Boolean)
      .join('\n')
  );

  return NextResponse.json({
    ok: true,
    pago: pagoActualizado,
    numero_fundador: numeroFundadorAsignado,
    telegram: {
      enviado: tgPatch.ok,
      motivo: tgPatch.ok ? null : tgPatch.error,
    },
    telegram_ok: tgPatch.ok,
    telegram_error: tgPatch.ok ? null : tgPatch.error,
  });
}