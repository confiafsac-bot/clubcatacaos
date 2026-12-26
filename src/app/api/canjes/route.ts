import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

type CanjeRequestBody = {
  codigo_pasaporte?: string;
  comercio_id?: string;
  detalle?: string;
  validado_por?: string;
};

function getAdminSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function normalizarCodigo(raw?: string): string {
  return (raw ?? '').trim().toUpperCase();
}

export async function GET(req: NextRequest) {
  const supabase = getAdminSupabase();
  if (!supabase) {
    return NextResponse.json(
      {
        error:
          'Configuración incompleta en el servidor (faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY).',
      },
      { status: 500 }
    );
  }

  const codigo = normalizarCodigo(req.nextUrl.searchParams.get('codigo') ?? '');
  if (!codigo) {
    return NextResponse.json(
      { error: 'Debe indicar el parámetro ?codigo= del pasaporte.' },
      { status: 400 }
    );
  }

  const { data: pase, error: paseError } = await supabase
    .from('pases_qr')
    .select('id, codigo, estado, vence_el, afiliacion_id, comercio_id')
    .eq('codigo', codigo)
    .maybeSingle();

  if (paseError) {
    return NextResponse.json(
      { error: 'No se pudo consultar el pasaporte.', detalle: paseError.message },
      { status: 500 }
    );
  }

  if (!pase) {
    return NextResponse.json(
      { error: 'Pasaporte QR no encontrado.' },
      { status: 404 }
    );
  }

  const { data: canjes, error: canjesError } = await supabase
    .from('canjes')
    .select('id, pase_id, comercio_id, detalle, validado_por, creado_en')
    .eq('pase_id', pase.id)
    .order('creado_en', { ascending: false });

  if (canjesError) {
    return NextResponse.json(
      { error: 'No se pudo cargar el historial de canjes.', detalle: canjesError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    pase,
    canjes: canjes ?? [],
  });
}

export async function POST(req: NextRequest) {
  const supabase = getAdminSupabase();
  if (!supabase) {
    return NextResponse.json(
      {
        error:
          'Configuración incompleta en el servidor (faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY).',
      },
      { status: 500 }
    );
  }

  let body: CanjeRequestBody;
  try {
    body = (await req.json()) as CanjeRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'JSON inválido en la solicitud.' },
      { status: 400 }
    );
  }

  const codigoPasaporte = normalizarCodigo(body.codigo_pasaporte);
  const comercioId = (body.comercio_id ?? '').trim();
  const detalle = (body.detalle ?? 'Canje de beneficio ClubCatacaos').trim();
  const validadoPor = (body.validado_por ?? 'caja_comercio').trim();

  if (!codigoPasaporte) {
    return NextResponse.json(
      { error: 'El código de pasaporte es obligatorio.' },
      { status: 400 }
    );
  }

  if (!comercioId) {
    return NextResponse.json(
      { error: 'El comercio_id es obligatorio para validar el canje.' },
      { status: 400 }
    );
  }

  // 1. Verificar comercio activo y conciliado
  const { data: comercio, error: comercioError } = await supabase
    .from('comercios')
    .select('id, nombre, verificado, estado_pago')
    .eq('id', comercioId)
    .maybeSingle();

  if (comercioError) {
    return NextResponse.json(
      { error: 'Error al verificar el comercio.', detalle: comercioError.message },
      { status: 500 }
    );
  }

  if (!comercio || !comercio.verificado || comercio.estado_pago === 'suspendido') {
    return NextResponse.json(
      { error: 'El comercio no está verificado o se encuentra suspendido.' },
      { status: 403 }
    );
  }

  // 2. Buscar el pasaporte QR
  const { data: pase, error: paseError } = await supabase
    .from('pases_qr')
    .select('id, codigo, estado, vence_el, afiliacion_id')
    .eq('codigo', codigoPasaporte)
    .maybeSingle();

  if (paseError) {
    return NextResponse.json(
      { error: 'Error al consultar el pasaporte QR.', detalle: paseError.message },
      { status: 500 }
    );
  }

  if (!pase) {
    return NextResponse.json(
      { error: 'Pasaporte QR no existe.' },
      { status: 404 }
    );
  }

  if (pase.estado !== 'activo') {
    return NextResponse.json(
      { error: `El pasaporte está en estado "${pase.estado}" y no puede canjearse.` },
      { status: 409 }
    );
  }

  if (pase.vence_el) {
    const fechaVencimiento = new Date(pase.vence_el);
    if (!Number.isNaN(fechaVencimiento.getTime()) && fechaVencimiento.getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'El pasaporte QR está vencido.' },
        { status: 409 }
      );
    }
  }

  // 3. Verificar afiliación mensual conciliada (si existe vínculo)
  if (pase.afiliacion_id) {
    const { data: afiliacion, error: afilError } = await supabase
      .from('afiliaciones_mensuales')
      .select('id, estado_pago, monto_total, monto_referido, monto_club')
      .eq('id', pase.afiliacion_id)
      .maybeSingle();

    if (afilError) {
      return NextResponse.json(
        { error: 'Error al verificar la afiliación mensual.', detalle: afilError.message },
        { status: 500 }
      );
    }

    if (afiliacion && afiliacion.estado_pago !== 'conciliado' && afiliacion.estado_pago !== 'activo') {
      return NextResponse.json(
        {
          error:
            'La afiliación mensual aún no está conciliada. Confirma el depósito antes de canjear.',
        },
        { status: 409 }
      );
    }
  }

  // 4. Registrar el canje en la tabla `canjes`
  const { data: canjeCreado, error: insertError } = await supabase
    .from('canjes')
    .insert({
      pase_id: pase.id,
      comercio_id: comercio.id,
      detalle,
      validado_por: validadoPor,
    })
    .select('id, pase_id, comercio_id, detalle, validado_por, creado_en')
    .single();

  if (insertError) {
    return NextResponse.json(
      { error: 'No se pudo registrar el canje.', detalle: insertError.message },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      mensaje: `Canje validado en ${comercio.nombre}.`,
      canje: canjeCreado,
      pasaporte: {
        codigo: pase.codigo,
        estado: pase.estado,
      },
    },
    { status: 201 }
  );
}