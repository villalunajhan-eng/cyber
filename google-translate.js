const GOOGLE_TRANSLATE_URL = 'https://translation.googleapis.com/language/translate/v2';

export async function translateGoogleTexts(
  texts,
  { apiKey = process.env.GOOGLE_TRANSLATE_API_KEY, fetchImpl = fetch } = {},
) {
  if (!apiKey) throw new Error('GOOGLE_TRANSLATE_API_KEY is not configured.');
  if (!Array.isArray(texts) || !texts.length || texts.some((text) => typeof text !== 'string' || !text.trim())) {
    throw new TypeError('Google translation requires non-empty text strings.');
  }

  const response = await fetchImpl(GOOGLE_TRANSLATE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-goog-api-key': apiKey,
    },
    body: JSON.stringify({ q: texts, source: 'en', target: 'tl', format: 'text' }),
    signal: AbortSignal.timeout(20_000),
  });
  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error(`Google Translation returned invalid JSON (${response.status}).`, { cause: error });
  }
  if (!response.ok) {
    const detail = result?.error?.message || `HTTP ${response.status}`;
    throw new Error(`Google Translation request failed: ${detail}`);
  }
  const translations = result?.data?.translations;
  if (!Array.isArray(translations) || translations.length !== texts.length) {
    throw new Error('Google Translation returned an incomplete response.');
  }
  return translations.map((item) => {
    if (typeof item?.translatedText !== 'string' || !item.translatedText.trim()) {
      throw new Error('Google Translation returned empty translated text.');
    }
    return item.translatedText;
  });
}
