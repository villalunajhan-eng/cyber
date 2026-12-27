import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isValidTtsServiceAuthorization,
  requestTagalogTtsClip,
} from '../tagalog-tts-service.js';

const token = 'a'.repeat(43);

test('Tagalog speech service authorization requires the configured bearer token', () => {
  assert.equal(isValidTtsServiceAuthorization(`Bearer ${token}`, token), true);
  assert.equal(isValidTtsServiceAuthorization(`Bearer ${'b'.repeat(43)}`, token), false);
  assert.equal(isValidTtsServiceAuthorization(`Bearer ${token}`, 'short'), false);
});

test('remote Tagalog speech requests return validated audio clips', async () => {
  const clip = { audio_base64: 'd2F2', mouth_cues: [{ start: 0, end: 0.2, value: 'A' }] };
  let requestedUrl;
  let requestedOptions;
  const result = await requestTagalogTtsClip(
    'https://cyber2-tb4b.onrender.com',
    token,
    'Pakinggan natin ang paliwanag.',
    async (url, options) => {
      requestedUrl = String(url);
      requestedOptions = options;
      return new Response(JSON.stringify(clip), { status: 200 });
    },
  );

  assert.equal(requestedUrl, 'https://cyber2-tb4b.onrender.com/api/v1/internal/tts/tagalog');
  assert.equal(requestedOptions.headers.Authorization, `Bearer ${token}`);
  assert.deepEqual(JSON.parse(requestedOptions.body), { text: 'Pakinggan natin ang paliwanag.' });
  assert.deepEqual(result, clip);
});

test('remote Tagalog speech rejects insecure URLs and invalid audio responses', async () => {
  await assert.rejects(
    requestTagalogTtsClip('http://example.com', token, 'Tagalog text'),
    /must use HTTPS/,
  );
  await assert.rejects(
    requestTagalogTtsClip('https://tts.example.com', token, 'Tagalog text', async () => (
      new Response(JSON.stringify({ audio_base64: 'd2F2' }), { status: 200 })
    )),
    /incomplete audio data/,
  );
});
