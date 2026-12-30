import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

type PaseFundadorRow = {
  codigo?: string | null;
  titular?: string | null;
  estado?: string | null;
  categoria_miembro?: string | null;
  numero_fundador?: number | null;
  creado_en?: string | null;
  created_at?: string | null;
};

function esErrorColumnaInexistente(message?: string | null): boolean {
  const msg = String(message ?? '').toLowerCase();
  return msg.includes('column') && (msg.includes('does not exist') || msg.includes('schema cache'));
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

  const consultaCompleta = await supabase
    .from('pases_qr')
    .select('codigo, titular, estado, categoria_miembro, numero_fundador, creado_en')
    .eq('categoria_miembro', 'fundador')
    .order('numero_fundador', { ascending: true, nullsFirst: false })
    .order('creado_en', { ascending: true })
    .limit(limite);

  let filas: PaseFundadorRow[] = [];

  if (consultaCompleta.error) {
    if (!esErrorColumnaInexistente(consultaCompleta.error.message)) {
      return NextResponse.json(
        { ok: false, error: consultaCompleta.error.message },
        { status: 500 }
      );
    }

    // Respaldo si categoria_miembro / numero_fundador aún no existen en pases_qr
    const respaldo = await supabase
      .from('pases_qr')
      .select('codigo, titular, estado, created_at')
      .order('created_at', { ascending: true })
      .limit(limite);

    if (respaldo.error) {
      return NextResponse.json(
        { ok: false, error: respaldo.error.message },
        { status: 500 }
      );
    }

    filas = (respaldo.data ?? []).map((row, idx) => ({
      codigo: row.codigo,
      titular: row.titular,
      estado: row.estado,
      categoria_miembro: 'fundador',
      numero_fundador: idx + 1,
      creado_en: row.created_at ?? null,
    }));
  } else {
    filas = (consultaCompleta.data ?? []).map((row, idx) => ({
      codigo: row.codigo,
      titular: row.titular,
      estado: row.estado,
      categoria_miembro: row.categoria_miembro ?? 'fundador',
      numero_fundador: row.numero_fundador ?? idx + 1,
      creado_en: row.creado_en ?? null,
    }));
  }

  const fundadores = filas
    .filter((f) => Boolean(f.codigo))
    .map((f, idx) => ({
      codigo: String(f.codigo).trim().toUpperCase(),
      titular: f.titular ?? 'Miembro Fundador',
      estado: f.estado ?? 'activo',
      categoria_miembro: f.categoria_miembro ?? 'fundador',
      numero_fundador: f.numero_fundador ?? idx + 1,
      creado_en: f.creado_en ?? null,
    }));

  return NextResponse.json({
    ok: true,
    cupo_maximo: 100,
    total: fundadores.length,
    fundadores,
  });
}