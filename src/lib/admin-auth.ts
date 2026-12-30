// src/lib/admin-auth.ts
import { getServerSession } from '@/lib/auth';

export async function requireAdmin() {
  const session = await getServerSession().catch(() => null);
  if (!session?.userId) {
    return { ok: false as const, status: 401, error: 'Inicia sesión como administrador.' };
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
    return { ok: false as const, status: 403, error: 'No tienes permisos de administrador.' };
  }

  return { ok: true as const, session };
}