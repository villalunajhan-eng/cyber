import { timingSafeEqual } from 'node:crypto';

const INTERNAL_TTS_PATH = '/api/v1/internal/tts/tagalog';

export function isValidTtsServiceAuthorization(authorization, expectedToken) {
  if (typeof expectedToken !== 'string' || expectedToken.length < 32
    || typeof authorization !== 'string') return false;
  const match = /^Bearer ([A-Za-z0-9_-]+)$/.exec(authorization);
  if (!match) return false;
  const supplied = Buffer.from(match[1]);
  const expected = Buffer.from(expectedToken);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function requestTagalogTtsClip(serviceUrl, serviceToken, text, fetchImpl = fetch) {
  let baseUrl;
  try {
    baseUrl = new URL(serviceUrl);
  } catch {
    throw new Error('Tagalog speech service URL is invalid.');
  }
  const localHttp = baseUrl.protocol === 'http:'
    && ['localhost', '127.0.0.1', '[::1]'].includes(baseUrl.hostname);
  if ((baseUrl.protocol !== 'https:' && !localHttp) || baseUrl.username || baseUrl.password) {
    throw new Error('Tagalog speech service URL must use HTTPS.');
  }
  if (typeof serviceToken !== 'string' || serviceToken.length < 32) {
    throw new Error('Tagalog speech service token must be at least 32 characters.');
  }
  const endpoint = new URL(INTERNAL_TTS_PATH, baseUrl);
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!response.ok) throw new Error(`Tagalog speech service returned HTTP ${response.status}.`);
  let clip;
  try {
    clip = await response.json();
  } catch {
    throw new Error('Tagalog speech service returned invalid JSON.');
  }
  if (typeof clip?.audio_base64 !== 'string' || !Array.isArray(clip.mouth_cues)) {
    throw new Error('Tagalog speech service returned incomplete audio data.');
  }
  return clip;
}
