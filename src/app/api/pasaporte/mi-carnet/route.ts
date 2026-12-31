import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

type PagoRow = {
  id?: string | null;
  estado?: string | null;
  referencia_id?: string | null;
  monto?: number | null;
  plan_vigencia?: string | null;
  observaciones?: string | Record<string, unknown> | null;
  creado_en?: string | null;
  created_at?: string | null;
};

type PaseRow = {
  codigo?: string | null;
  titular?: string | null;
  activo?: boolean | null;
  estado?: string | null;
  plan_vigencia?: string | null;
  vence_en?: string | null;
  categoria_miembro?: string | null;
  numero_fundador?: number | null;
  created_at?: string | null;
};

function normalizarCodigo(raw: string | null | undefined): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-');
}

function extraerNombreObservaciones(raw: unknown): string | null {
  if (!raw) return null;
  try {
    const obj = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : raw;
    if (obj && typeof obj === 'object') {
      const record = obj as Record<string, unknown>;
      for (const clave of ['nombre', 'titular', 'nombre_completo']) {
        const val = String(record[clave] ?? '').trim();
        if (val) return val;
      }
    }
  } catch {
    // Ignorar si observaciones no es JSON válido
  }
  return null;
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const codigoParam = normalizarCodigo(req.nextUrl.searchParams.get('codigo'));
  let usuarioId: string | null = null;
  let usuarioEmail: string | null = null;
  let usuarioNombre: string | null = null;

  const authHeader = req.headers.get('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const { data: authData } = await supabase.auth.getUser(token);
      if (authData?.user) {
        usuarioId = authData.user.id;
        usuarioEmail = authData.user.email ?? null;
        const meta = (authData.user.user_metadata ?? {}) as Record<string, unknown>;
        const metaNombre = String(meta.full_name ?? meta.name ?? '').trim();
        usuarioNombre = metaNombre || null;
      }
    }
  }

  // Buscar último pago en pagos_conciliacion por referencia_id o user_id
  let ultimoPago: PagoRow | null = null;
  if (codigoParam) {
    const { data: pagosPorCodigo } = await supabase
      .from('pagos_conciliacion')
      .select('id, estado, referencia_id, monto, plan_vigencia, observaciones, creado_en')
      .ilike('referencia_id', codigoParam)
      .order('creado_en', { ascending: false })
      .limit(1);

    if (Array.isArray(pagosPorCodigo) && pagosPorCodigo.length > 0) {
      ultimoPago = pagosPorCodigo[0] as PagoRow;
    }
  }

  if (!ultimoPago && usuarioId) {
    const { data: pagosPorUsuario } = await supabase
      .from('pagos_conciliacion')
      .select('id, estado, referencia_id, monto, plan_vigencia, observaciones, creado_en')
      .eq('user_id', usuarioId)
      .order('creado_en', { ascending: false })
      .limit(1);

    if (Array.isArray(pagosPorUsuario) && pagosPorUsuario.length > 0) {
      ultimoPago = pagosPorUsuario[0] as PagoRow;
    }
  }

  const codigoEfectivo = normalizarCodigo(codigoParam || ultimoPago?.referencia_id);
  let paseRow: PaseRow | null = null;

  if (codigoEfectivo) {
    const { data: pases } = await supabase
      .from('pases_qr')
      .select('*')
      .ilike('codigo', codigoEfectivo)
      .limit(1);

    if (Array.isArray(pases) && pases.length > 0) {
      paseRow = pases[0] as PaseRow;
    }
  }

  const nombreDesdePase = String(paseRow?.titular ?? '').trim() || null;
  const nombreDesdePago = extraerNombreObservaciones(ultimoPago?.observaciones);
  const nombreResuelto = nombreDesdePase || nombreDesdePago || usuarioNombre || null;

  const venceEn = paseRow?.vence_en ?? null;
  const venceMs = venceEn ? Date.parse(venceEn) : NaN;
  const ahoraMs = Date.now();
  const activoOk = paseRow?.activo !== false;
  const estadoOk = String(paseRow?.estado ?? 'activo').toLowerCase() !== 'vencido';
  const noVencido = !Number.isFinite(venceMs) || venceMs > ahoraMs;
  const vigente = Boolean(paseRow?.codigo && activoOk && estadoOk && noVencido);

  const diasRestantes = Number.isFinite(venceMs)
    ? Math.max(0, Math.ceil((venceMs - ahoraMs) / 86_400_000))
    : null;

  return NextResponse.json({
    ok: true,
    autenticado: Boolean(usuarioId),
    usuario: {
      id: usuarioId,
      email: usuarioEmail,
      nombre: usuarioNombre,
    },
    ultimo_pago: ultimoPago
      ? {
          id: ultimoPago.id ?? '',
          estado: ultimoPago.estado ?? 'pendiente',
          referencia_id: ultimoPago.referencia_id ?? null,
          monto: ultimoPago.monto ?? null,
          plan_vigencia: ultimoPago.plan_vigencia ?? null,
        }
      : null,
    pase: paseRow?.codigo
      ? {
          codigo: normalizarCodigo(paseRow.codigo),
          estado: vigente ? 'activo' : paseRow.estado ?? 'inactivo',
          vigente,
          activo: vigente,
          vencido: Boolean(Number.isFinite(venceMs) && venceMs <= ahoraMs),
          plan_vigencia: paseRow.plan_vigencia ?? ultimoPago?.plan_vigencia ?? '15d',
          vence_en: venceEn,
          dias_restantes: diasRestantes,
          categoria_miembro: paseRow.categoria_miembro ?? null,
          numero_fundador: paseRow.numero_fundador ?? null,
          titular: nombreResuelto,
          nombre: nombreResuelto,
        }
      : null,
  });
}