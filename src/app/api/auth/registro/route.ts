import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { hashPassword, setSessionCookie, type RolUsuario } from '@/lib/auth';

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
  const nombre = String(body?.nombre ?? '').trim() || null;
  const rolRaw = String(body?.rol ?? 'turista').toLowerCase();
  const rol: RolUsuario = rolRaw === 'comercio' ? 'comercio' : 'turista';

  if (!email || !email.includes('@')) {
    return NextResponse.json(
      { ok: false, error: 'Ingresa un correo válido.' },
      { status: 400 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' },
      { status: 400 }
    );
  }

  const { data: existente } = await supabase
    .from('usuarios_cuenta')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (existente?.id) {
    return NextResponse.json(
      { ok: false, error: 'Ese correo ya está registrado.' },
      { status: 409 }
    );
  }

  const passwordHash = hashPassword(password);

  const { data: usuario, error } = await supabase
    .from('usuarios_cuenta')
    .insert({
      email,
      password_hash: passwordHash,
      nombre,
      rol,
    })
    .select('id, email, nombre, rol')
    .single();

  if (error || !usuario) {
    return NextResponse.json(
      { ok: false, error: error?.message || 'No se pudo crear la cuenta.' },
      { status: 500 }
    );
  }

  const res = NextResponse.json(
    {
      ok: true,
      usuario: {
        id: usuario.id,
        email: usuario.email,
        nombre: usuario.nombre,
        rol: usuario.rol,
      },
    },
    { status: 201 }
  );

  setSessionCookie(res, {
    userId: String(usuario.id),
    email: String(usuario.email),
    nombre: usuario.nombre ? String(usuario.nombre) : null,
    rol: (usuario.rol as RolUsuario) || 'turista',
  });

  return res;
}