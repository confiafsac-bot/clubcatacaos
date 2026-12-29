import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function calcularVigencia(venceEn: string | null | undefined, activo: unknown) {
  if (!activo || !venceEn) {
    return { vigente: false, vencido: false, diasRestantes: null as number | null };
  }
  const ms = new Date(venceEn).getTime();
  if (!Number.isFinite(ms)) {
    return { vigente: false, vencido: false, diasRestantes: null as number | null };
  }
  const diff = ms - Date.now();
  const dias = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  return {
    vigente: diff > 0,
    vencido: diff <= 0,
    diasRestantes: dias,
  };
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const session = await getServerSession().catch(() => null);
  const codigoParam = new URL(req.url).searchParams.get('codigo')?.trim().toUpperCase();

  let pase: Record<string, unknown> | null = null;

  if (session?.userId) {
    const { data } = await supabase
      .from('pases_qr')
      .select('*')
      .eq('user_id', session.userId)
      .order('vence_en', { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    pase = (data as Record<string, unknown> | null) ?? null;
  }

  if (!pase && codigoParam) {
    const { data } = await supabase
      .from('pases_qr')
      .select('*')
      .eq('codigo', codigoParam)
      .maybeSingle();
    pase = (data as Record<string, unknown> | null) ?? null;
  }

  let ultimoPago: Record<string, unknown> | null = null;
  if (session?.userId) {
    const { data } = await supabase
      .from('pagos_conciliacion')
      .select('id, tipo, estado, referencia_id, monto, plan_vigencia, vigencia_dias, voucher_url, observaciones, creado_en')
      .eq('user_id', session.userId)
      .order('creado_en', { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    ultimoPago = (data as Record<string, unknown> | null) ?? null;
  }

  if (!ultimoPago && codigoParam) {
    const { data } = await supabase
      .from('pagos_conciliacion')
      .select('id, tipo, estado, referencia_id, monto, plan_vigencia, vigencia_dias, voucher_url, observaciones, creado_en')
      .eq('referencia_id', codigoParam)
      .order('creado_en', { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    ultimoPago = (data as Record<string, unknown> | null) ?? null;
  }

  const estadoVigencia = pase
    ? calcularVigencia(pase.vence_en as string | null, pase.activo)
    : { vigente: false, vencido: false, diasRestantes: null };

  return NextResponse.json({
    ok: true,
    autenticado: Boolean(session?.userId),
    usuario: session
      ? { id: session.userId, email: session.email, nombre: session.nombre, rol: session.rol }
      : null,
    pase: pase
      ? {
          codigo: String(pase.codigo ?? ''),
          tipo_pase: pase.tipo_pase ?? 'socio',
          plan_vigencia: pase.plan_vigencia ?? '15d',
          activado_en: pase.activado_en ?? null,
          vence_en: pase.vence_en ?? null,
          activo: Boolean(pase.activo),
          vigente: estadoVigencia.vigente,
          vencido: estadoVigencia.vencido,
          dias_restantes: estadoVigencia.diasRestantes,
        }
      : null,
    ultimo_pago: ultimoPago,
  });
}