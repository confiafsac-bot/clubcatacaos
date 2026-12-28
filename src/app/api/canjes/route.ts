import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getSupabaseServer() {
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

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function calcularVigenciaServidor(row: {
  activo?: boolean | null;
  vigente?: boolean | null;
  vence_en?: string | null;
  dias_restantes?: number | null;
}) {
  const ahoraMs = Date.now();
  let venceMs: number | null = null;
  if (row.vence_en) {
    const parsed = new Date(row.vence_en).getTime();
    if (Number.isFinite(parsed)) {
      venceMs = parsed;
    }
  }

  const diasCalculados =
    venceMs !== null
      ? Math.max(0, Math.ceil((venceMs - ahoraMs) / (1000 * 60 * 60 * 24)))
      : typeof row.dias_restantes === 'number' && Number.isFinite(row.dias_restantes)
      ? Math.max(0, Math.floor(row.dias_restantes))
      : 0;

  const noExpirado = venceMs !== null ? venceMs > ahoraMs : false;
  const vigente =
    row.vigente !== undefined
      ? Boolean(row.vigente) && noExpirado
      : Boolean(row.activo) && noExpirado;

  return {
    vigente,
    dias_restantes: diasCalculados,
    vence_en: row.vence_en ?? null,
    motivo: !row.activo
      ? 'inactivo'
      : venceMs === null
      ? 'sin_vencimiento'
      : !noExpirado
      ? 'vencido'
      : null,
  };
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseServer();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const codigoParam = searchParams.get('codigo')?.trim();
  const comercioIdParam = searchParams.get('comercio_id')?.trim();

  // 1. Consulta de vigencia de pase desde pases_qr_estado (con fallback a pases_qr)
  if (codigoParam) {
    const codigo = normalizarCodigo(codigoParam);

    let paseRow: Record<string, unknown> | null = null;

    const vistaRes = await supabase
      .from('pases_qr_estado')
      .select('*')
      .eq('codigo', codigo)
      .maybeSingle();

    if (!vistaRes.error && vistaRes.data) {
      paseRow = vistaRes.data as Record<string, unknown>;
    } else {
      const tablaRes = await supabase
        .from('pases_qr')
        .select('*')
        .eq('codigo', codigo)
        .maybeSingle();

      if (tablaRes.error || !tablaRes.data) {
        return NextResponse.json(
          { ok: false, error: 'Pase no encontrado.' },
          { status: 404 }
        );
      }
      paseRow = tablaRes.data as Record<string, unknown>;
    }

    const estadoVigencia = calcularVigenciaServidor({
      activo: Boolean(paseRow.activo),
      vigente:
        typeof paseRow.vigente === 'boolean' ? paseRow.vigente : undefined,
      vence_en: (paseRow.vence_en as string | null) ?? null,
      dias_restantes:
        typeof paseRow.dias_restantes === 'number'
          ? paseRow.dias_restantes
          : null,
    });

    const planVigencia = String(
      paseRow.plan_vigencia ?? paseRow.plan ?? '15d'
    );

    return NextResponse.json({
      ok: true,
      pase: {
        codigo: normalizarCodigo(String(paseRow.codigo ?? codigo)),
        titular: (paseRow.titular as string | null) ?? null,
        dni: (paseRow.dni as string | null) ?? null,
        activo: Boolean(paseRow.activo),
        estado: estadoVigencia.vigente
          ? 'activo'
          : estadoVigencia.motivo || 'inactivo',
        plan: planVigencia,
        plan_vigencia: planVigencia,
        vigente: estadoVigencia.vigente,
        vence_en: estadoVigencia.vence_en,
        dias_restantes: estadoVigencia.dias_restantes,
        motivo: estadoVigencia.motivo,
      },
    });
  }

  // 2. Historial de canjes por comercio (se conserva igual)
  if (comercioIdParam) {
    const { data: canjes, error } = await supabase
      .from('canjes')
      .select('*')
      .eq('comercio_id', comercioIdParam)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      canjes: canjes ?? [],
    });
  }

  return NextResponse.json(
    { ok: false, error: 'Indica codigo o comercio_id.' },
    { status: 400 }
  );
}