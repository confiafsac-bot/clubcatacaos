import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

type FilaGenerica = Record<string, unknown>;

function normalizarTexto(v: unknown, fallback: string): string {
  if (typeof v === 'string' && v.trim()) return v.trim();
  return fallback;
}

function normalizarNumero(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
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

  // Intento 1: traer filas de pases_qr sin asumir nombres exactos de columnas opcionales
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

  const filtradas = filas.filter((row) => {
    const codigo = normalizarTexto(row.codigo ?? row.code ?? row. pase_codigo, '');
    if (!codigo) return false;
    const categoria = String(row.categoria_miembro ?? row.categoria ?? '').toLowerCase();
    // Si existe categoría explícita y no es fundador ni vacía, la excluimos; si no existe columna, dejamos pasar
    if (categoria && categoria !== 'fundador' && categoria !== 'activo' && categoria !== 'premium') {
      return false;
    }
    return true;
  });

  const fundadores = filtradas
    .slice(0, limite)
    .map((row, idx) => {
      const codigo = normalizarTexto(row.codigo ?? row.code, `CC-${idx + 1}`).toUpperCase();
      const titular = normalizarTexto(
        row.titular ?? row.nombre ?? row.nombre_completo ?? row.titular_nombre ?? row.usuario,
        'Miembro Fundador'
      );
      const estado = normalizarTexto(row.estado ?? row.status, 'activo');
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