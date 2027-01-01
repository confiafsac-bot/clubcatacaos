import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  setSessionCookie,
  type RolUsuario,
} from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: 'Ingresa correo y contraseña.' },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
    if (!url || !anonKey) {
      return NextResponse.json(
        { ok: false, error: 'Supabase no está configurado en el servidor.' },
        { status: 500 }
      );
    }

    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { ok: false, error: 'Credenciales inválidas.' },
        { status: 401 }
      );
    }

    const emailsAdmin = (process.env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const rolMeta = String(
      data.user.user_metadata?.rol ?? data.user.app_metadata?.rol ?? ''
    ).toLowerCase();

    const rol: RolUsuario =
      rolMeta === 'admin' || emailsAdmin.includes(email)
        ? 'admin'
        : rolMeta === 'comercio'
          ? 'comercio'
          : 'turista';

    const nombre =
      typeof data.user.user_metadata?.nombre === 'string' &&
      data.user.user_metadata.nombre.trim()
        ? data.user.user_metadata.nombre.trim()
        : null;

    const userEmail = data.user.email ?? email;

    const res = NextResponse.json({
      ok: true,
      user: {
        id: data.user.id,
        email: userEmail,
        nombre,
        rol,
      },
    });

    setSessionCookie(res, {
      userId: data.user.id,
      email: userEmail,
      nombre,
      rol,
    });

    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'No se pudo iniciar sesión.' },
      { status: 500 }
    );
  }
}