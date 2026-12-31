import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

type FilaGenerica = Record<string, unknown>;

function normalizarTexto(v: unknown, fallback: string): string {
  if (typeof v === 'string' && v.trim()) return v.trim();
  return fallback;
}

function normalizarCodigo(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-');
}

function normalizarNumero(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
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

  const limiteRaw = Number(req.nextUrl.searchParams.get('limit') ?? '100');
  const limite = Number.isFinite(limiteRaw)
    ? Math.min(100, Math.max(1, Math.floor(limiteRaw)))
    : 100;

  const { data, error } = await supabase
    .from('pases_qr')
    .select('*')
    .limit(limite * 2);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  const filas = (Array.isArray(data) ? data : []) as FilaGenerica[];

  // Mapa de nombres desde pagos_conciliacion.observaciones por referencia_id
  const nombresPorCodigo = new Map<string, string>();
  const { data: pagos } = await supabase
    .from('pagos_conciliacion')
    .select('referencia_id, observaciones, creado_en')
    .order('creado_en', { ascending: false })
    .limit(500);

  if (Array.isArray(pagos)) {
    for (const pago of pagos as FilaGenerica[]) {
      const ref = normalizarCodigo(pago.referencia_id);
      if (!ref || nombresPorCodigo.has(ref)) continue;
      const nombre = extraerNombreObservaciones(pago.observaciones);
      if (nombre) nombresPorCodigo.set(ref, nombre);
    }
  }

  const filtradas = filas.filter((row) => {
    const codigo = normalizarCodigo(row.codigo ?? row.code ?? row.pase_codigo);
    if (!codigo) return false;
    const categoria = String(row.categoria_miembro ?? row.categoria ?? '').toLowerCase();
    if (
      categoria &&
      categoria !== 'fundador' &&
      categoria !== 'activo' &&
      categoria !== 'premium'
    ) {
      return false;
    }
    return true;
  });

  const ahoraMs = Date.now();

  const fundadores = filtradas
    .slice(0, limite)
    .map((row, idx) => {
      const codigo =
        normalizarCodigo(row.codigo ?? row.code ?? row.pase_codigo) ||
        `CC-${idx + 1}`;
      const nombrePago = nombresPorCodigo.get(codigo);
      const titular = normalizarTexto(
        row.titular ??
          nombrePago ??
          row.nombre ??
          row.nombre_completo ??
          row.titular_nombre ??
          row.usuario,
        'Miembro Fundador'
      );

      const venceMs =
        typeof row.vence_en === 'string' && row.vence_en.trim()
          ? Date.parse(row.vence_en)
          : NaN;
      const vencido = Number.isFinite(venceMs) && venceMs <= ahoraMs;
      const activoFlag = row.activo !== false;

      const estadoBase = normalizarTexto(row.estado ?? row.status, 'activo');
      const estado = !activoFlag
        ? 'inactivo'
        : vencido
          ? 'vencido'
          : estadoBase;

      const categoriaMiembro = normalizarTexto(
        row.categoria_miembro ?? row.categoria,
        'fundador'
      );
      const numeroFundador = normalizarNumero(
        row.numero_fundador ?? row.fundador_numero ?? row.nro_fundador,
        idx + 1
      );
      const creadoEn = normalizarTexto(row.creado_en ?? row.created_at, '') || null;

      return {
        codigo,
        titular,
        estado,
        categoria_miembro: categoriaMiembro,
        numero_fundador: numeroFundador,
        creado_en: creadoEn,
      };
    })
    .sort((a, b) => a.numero_fundador - b.numero_fundador);

  return NextResponse.json({
    ok: true,
    cupo_maximo: 100,
    total: fundadores.length,
    fundadores,
  });
}