import type { NextRequest } from 'next/server';
import { getServerSession } from '@/lib/auth';

export type AdminAuthResult =
  | {
      ok: true;
      mode: 'session' | 'token';
      session: { userId?: string; email?: string | null; rol?: string | null } | null;
    }
  | {
      ok: false;
      status: 401 | 403 | 500;
      error: string;
    };

export async function requireAdmin(): Promise<AdminAuthResult> {
  const session = await getServerSession().catch(() => null);
  if (!session?.userId) {
    return {
      ok: false,
      status: 401,
      error: 'Inicia sesión como administrador.',
    };
  }

  const emailsPermitidos = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const rol = String(session.rol ?? '').toLowerCase();
  const email = String(session.email ?? '').toLowerCase();

  const esAdmin =
    rol === 'admin' ||
    (emailsPermitidos.length > 0 && emailsPermitidos.includes(email));

  if (!esAdmin) {
    return {
      ok: false,
      status: 403,
      error: 'No tienes permisos de administrador.',
    };
  }

  return { ok: true, mode: 'session', session };
}

export async function verificarAdmin(req?: NextRequest): Promise<AdminAuthResult> {
  const sessionAuth = await requireAdmin();
  if (sessionAuth.ok) {
    return sessionAuth;
  }

  if (req) {
    const esperado = (
      process.env.ADMIN_API_TOKEN ||
      process.env.ADMIN_SECRET ||
      ''
    ).trim();

    if (esperado) {
      const headerToken = req.headers.get('x-admin-token')?.trim() || '';
      const authHeader = req.headers.get('authorization')?.trim() || '';
      const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
        ? authHeader.slice(7).trim()
        : '';

      const tokenRecibido = headerToken || bearerToken;
      if (tokenRecibido && tokenRecibido === esperado) {
        return { ok: true, mode: 'token', session: null };
      }
    }
  }

  return sessionAuth;
}