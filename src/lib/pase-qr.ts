const CODIGO_REGEX = /\bCC-[A-Z0-9]{4,12}\b/i;

export function normalizarCodigoPase(raw: string): string {
  const texto = (raw || '').trim();
  if (!texto) return '';

  // Si el QR contiene una URL con ?codigo=... o ?pass=...
  if (texto.startsWith('http://') || texto.startsWith('https://')) {
    try {
      const url = new URL(texto);
      const param =
        url.searchParams.get('codigo') ||
        url.searchParams.get('pass') ||
        url.searchParams.get('qr') ||
        '';
      if (param) {
        return param.trim().toUpperCase();
      }
    } catch {
      // Si no es URL válida, continuar con extracción por regex
    }
  }

  const upper = texto.toUpperCase();
  const match = upper.match(CODIGO_REGEX);
  if (match) {
    return match[0];
  }

  return upper.replace(/\s+/g, '');
}

export function esCodigoPaseValido(codigo: string): boolean {
  return /^CC-[A-Z0-9]{4,12}$/.test(codigo);
}