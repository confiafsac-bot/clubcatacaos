import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, usuario: null }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({
      ok: true,
      usuario: {
        id: session.userId,
        email: session.email,
        nombre: session.nombre,
        rol: session.rol,
      },
    });
  }

  const { data: usuario } = await supabase
    .from('usuarios_cuenta')
    .select('id, email, nombre, rol')
    .eq('id', session.userId)
    .maybeSingle();

  if (!usuario) {
    return NextResponse.json({ ok: false, usuario: null }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    usuario,
  });
}