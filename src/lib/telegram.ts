const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN?.trim();
const ADMIN_CHAT_ID = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();

export function telegramConfigured(): boolean {
  return Boolean(BOT_TOKEN && ADMIN_CHAT_ID);
}

export async function sendTelegramMessage(
  text: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>
) {
  if (!BOT_TOKEN || !ADMIN_CHAT_ID) return null;

  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: ADMIN_CHAT_ID,
      text,
      parse_mode: 'HTML',
      reply_markup: inlineKeyboard ? { inline_keyboard: inlineKeyboard } : undefined,
    }),
  });

  return res.json().catch(() => null);
}

export async function sendTelegramPhoto(
  photoUrl: string,
  caption: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data: string }>>
) {
  if (!BOT_TOKEN || !ADMIN_CHAT_ID) return null;

  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: ADMIN_CHAT_ID,
      photo: photoUrl,
      caption,
      parse_mode: 'HTML',
      reply_markup: inlineKeyboard ? { inline_keyboard: inlineKeyboard } : undefined,
    }),
  });

  return res.json().catch(() => null);
}

export async function answerCallbackQuery(callbackQueryId: string, text: string) {
  if (!BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
  }).catch(() => {});
}

export async function editTelegramText(
  chatId: number | string,
  messageId: number,
  text: string
) {
  if (!BOT_TOKEN) return;
  await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: 'HTML',
    }),
  }).catch(() => {});
}