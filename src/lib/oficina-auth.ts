import crypto from 'crypto';

const COOKIE_PREFIX = 'cc_oficina_';

export function getCookieNameOficina(comercioId: string): string {
  return `${COOKIE_PREFIX}${comercioId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function getSecret(): string {
  return (
    process.env.OFICINA_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-only-secret-cambiar-en-produccion'
  );
}

export function hashPin(pin: string): string {
  return crypto
    .createHmac('sha256', getSecret())
    .update(`pin:${pin.trim()}`)
    .digest('hex');
}

export function crearTokenOficina(comercioId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 horas
  const payload = Buffer.from(JSON.stringify({ comercioId, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verificarTokenOficina(token: string | undefined, comercioId: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      comercioId?: string;
      exp?: number;
    };
    if (parsed.comercioId !== comercioId) return false;
    if (!parsed.exp || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}