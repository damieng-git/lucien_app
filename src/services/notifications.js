/* Telegram notification service */

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';

async function sendTelegram(chatId, message) {
  if (!TELEGRAM_TOKEN || !chatId) return false;

  try {
    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('Telegram send error:', err.message);
    return false;
  }
}

module.exports = { sendTelegram };
