import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { resolverPago } from '@/lib/pagos-resolver';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const pagoId = String(body?.pago_id ?? body?.id ?? '').trim();
  const accionRaw = String(body?.accion ?? 'aprobar').toLowerCase();
  const accion = accionRaw === 'rechazar' ? 'rechazar' : 'aprobar';

  if (!pagoId) {
    return NextResponse.json({ ok: false, error: 'Falta pago_id.' }, { status: 400 });
  }

  const resultado = await resolverPago(pagoId, accion);
  return NextResponse.json(resultado, { status: resultado.status });
}