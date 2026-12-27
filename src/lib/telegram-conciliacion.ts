export type AlertaPagoInput = {
  pagoId: string;
  tipo: 'socio_pase' | 'comercio_mensualidad';
  titulo: string;
  monto: number;
  medioPago: string;
  numeroOperacion?: string | null;
  voucherUrl?: string | null;
  plan?: string | null;
  vigenciaDias?: number | null;
  nombre?: string | null;
  whatsapp?: string | null;
};

function escaparMarkdown(texto: string): string {
  return texto.replace(/([_*`\[])/g, '\\$1');
}

export async function enviarAlertaTelegramPago(input: AlertaPagoInput): Promise<{
  ok: boolean;
  messageId?: number;
  error?: string;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();

  if (!token || !chatId) {
    return {
      ok: false,
      error: 'Falta TELEGRAM_BOT_TOKEN o TELEGRAM_ADMIN_CHAT_ID.',
    };
  }

  const etiqueta =
    input.tipo === 'socio_pase'
      ? 'Nuevo pase (Club Catacaos)'
      : 'Comercio (mensualidad)';

  const vigenciaTexto = input.vigenciaDias
    ? `${input.vigenciaDias} días`
    : input.plan || null;

  const lineas = [
    `🔔 *Club Catacaos · ${escaparMarkdown(etiqueta)}*`,
    `• Ref: *${escaparMarkdown(input.titulo)}*`,
    `• Monto: *S/ ${input.monto.toFixed(2)}* (${escaparMarkdown(input.medioPago)})`,
    vigenciaTexto ? `• Vigencia: ${escaparMarkdown(vigenciaTexto)}` : null,
    input.nombre ? `• Socio: ${escaparMarkdown(input.nombre)}` : null,
    input.whatsapp ? `• WhatsApp: \`${input.whatsapp}\`` : null,
    input.numeroOperacion ? `• Operación: \`${input.numeroOperacion}\`` : null,
    input.voucherUrl ? `• Voucher: ${input.voucherUrl}` : null,
    `• ID Pago: \`${input.pagoId}\``,
  ]
    .filter(Boolean)
    .join('\n');

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '✅ Aprobar', callback_data: `pago:aprobar:${input.pagoId}` },
        { text: '❌ Rechazar', callback_data: `pago:rechazar:${input.pagoId}` },
      ],
    ],
  };

  // Si hay voucherUrl pública, intentamos sendPhoto para ver la captura directo
  if (input.voucherUrl && /^https?:\/\//i.test(input.voucherUrl)) {
    const photoRes = await fetch(
      `https://api.telegram.org/bot${token}/sendPhoto`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          photo: input.voucherUrl,
          caption: lineas.slice(0, 1024),
          parse_mode: 'Markdown',
          reply_markup: replyMarkup,
        }),
      }
    );

    const photoData = (await photoRes.json().catch(() => ({}))) as {
      ok?: boolean;
      result?: { message_id?: number };
    };

    if (photoRes.ok && photoData.ok) {
      return { ok: true, messageId: photoData.result?.message_id };
    }
  }

  // Fallback a sendMessage si no hay foto o Telegram no pudo descargarla
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: lineas,
      parse_mode: 'Markdown',
      disable_web_page_preview: false,
      reply_markup: replyMarkup,
    }),
  });

  const data = (await res.json()) as {
    ok?: boolean;
    description?: string;
    result?: { message_id?: number };
  };

  if (!res.ok || !data.ok) {
    return { ok: false, error: data.description || 'Error enviando a Telegram.' };
  }

  return { ok: true, messageId: data.result?.message_id };
}