import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const COOKIE_NAME = 'cc_negocio_session';

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getSessionSecret(): string {
  return (
    process.env.NEGOCIO_SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'dev-fallback-secret-change-me'
  );
}

function signSession(comercioId: string, expUnix: number): string {
  const payload = `${comercioId}.${expUnix}`;
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionCookie(cookieHeader: string | null): {
  comercioId: string;
  expUnix: number;
} | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';').map((p) => p.trim());
  const rawCookie = parts.find((p) => p.startsWith(`${COOKIE_NAME}=`));
  if (!rawCookie) return null;

  const value = decodeURIComponent(rawCookie.slice(COOKIE_NAME.length + 1));
  const segments = value.split('.');
  if (segments.length !== 3) return null;

  const [comercioId, expStr, sig] = segments;
  const expUnix = Number(expStr);
  if (!comercioId || !Number.isFinite(expUnix) || expUnix <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  const expected = signSession(comercioId, expUnix);
  const sigBuf = Buffer.from(value);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  return { comercioId, expUnix };
}

function setSessionCookie(res: NextResponse, comercioId: string) {
  const expUnix = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30; // 30 días
  const token = signSession(comercioId, expUnix);
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

function clearSessionCookie(res: NextResponse) {
  res.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function GET(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const session = verifySessionCookie(req.headers.get('cookie'));
  const id = (searchParams.get('id') || session?.comercioId || '').trim();

  if (!id) {
    return NextResponse.json(
      { error: 'Falta el id del comercio.', sesion_activa: false },
      { status: 400 }
    );
  }

  const { data: comercio, error } = await supabase
    .from('comercios')
    .select(
      'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!comercio) {
    return NextResponse.json(
      { error: 'Comercio no encontrado.' },
      { status: 404 }
    );
  }

  const sesionActiva = Boolean(session && session.comercioId === comercio.id);
  return NextResponse.json({ comercio, sesion_activa: sesionActiva });
}

export async function POST(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const action = String(body.action ?? 'login').trim();

    if (action === 'logout') {
      const res = NextResponse.json({ ok: true, sesion_activa: false });
      clearSessionCookie(res);
      return res;
    }

    const id = String(body.id ?? '').trim();
    if (!id) {
      return NextResponse.json(
        { error: 'Falta el id del comercio.' },
        { status: 400 }
      );
    }

    const { data: comercio, error } = await supabase
      .from('comercios')
      .select('id, nombre, verificado, estado_pago')
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!comercio) {
      return NextResponse.json(
        { error: 'Comercio no encontrado.' },
        { status: 404 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      sesion_activa: true,
      comercio_id: comercio.id,
    });
    setSessionCookie(res, comercio.id);
    return res;
  } catch {
    return NextResponse.json(
      { error: 'No se pudo procesar la sesión.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar Supabase en el servidor.' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const session = verifySessionCookie(req.headers.get('cookie'));
    const id = String(body.id ?? session?.comercioId ?? '').trim();

    if (!id) {
      return NextResponse.json(
        { error: 'Falta el id del comercio.' },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (typeof body.nombre === 'string' && body.nombre.trim()) {
      updates.nombre = body.nombre.trim();
    }
    if (typeof body.direccion === 'string') {
      updates.direccion = body.direccion.trim() || null;
    }
    if (typeof body.whatsapp === 'string') {
      updates.whatsapp = body.whatsapp.trim() || null;
    }
    if (typeof body.descripcion === 'string') {
      updates.descripcion = body.descripcion.trim() || null;
    }
    if (typeof body.precio_referencia === 'string') {
      updates.precio_referencia = body.precio_referencia.trim() || null;
    }
    if (typeof body.logo_url === 'string' || body.logo_url === null) {
      updates.logo_url = body.logo_url ? body.logo_url.trim() : null;
    }
    if (Array.isArray(body.fotos_urls)) {
      updates.fotos_urls = body.fotos_urls
        .filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        .map((u: string) => u.trim());
    }

    const { data: comercio, error } = await supabase
      .from('comercios')
      .update(updates)
      .eq('id', id)
      .select(
        'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago'
      )
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const res = NextResponse.json({ ok: true, comercio });
    setSessionCookie(res, comercio.id);
    return res;
  } catch {
    return NextResponse.json(
      { error: 'No se pudieron guardar los cambios.' },
      { status: 400 }
    );
  }
}