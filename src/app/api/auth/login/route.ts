import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { setSessionCookie, verifyPassword, type RolUsuario } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const email = String(body?.email ?? '').trim().toLowerCase();
  const password = String(body?.password ?? '');

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: 'Ingresa correo y contraseña.' },
      { status: 400 }
    );
  }

  const { data: usuario, error } = await supabase
    .from('usuarios_cuenta')
    .select('id, email, nombre, rol, password_hash')
    .eq('email', email)
    .maybeSingle();

  if (error || !usuario?.password_hash) {
    return NextResponse.json(
      { ok: false, error: 'Credenciales inválidas.' },
      { status: 401 }
    );
  }

  const valida = verifyPassword(password, String(usuario.password_hash));
  if (!valida) {
    return NextResponse.json(
      { ok: false, error: 'Credenciales inválidas.' },
      { status: 401 }
    );
  }

  const rol = (usuario.rol as RolUsuario) || 'turista';
  const res = NextResponse.json({
    ok: true,
    usuario: {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol,
    },
  });

  setSessionCookie(res, {
    userId: String(usuario.id),
    email: String(usuario.email),
    nombre: usuario.nombre ? String(usuario.nombre) : null,
    rol,
  });

  return res;
}