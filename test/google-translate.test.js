import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translateGoogleTexts } from '../google-translate.js';

test('Google translator requests Tagalog translations in one batch', async () => {
  let request;
  const translations = await translateGoogleTexts(
    ['Hello.', 'Stay safe.'],
    {
      apiKey: 'test-key',
      fetchImpl: async (url, options) => {
        request = { url, options };
        return new Response(JSON.stringify({
          data: { translations: [{ translatedText: 'Kumusta.' }, { translatedText: 'Manatiling ligtas.' }] },
        }), { status: 200 });
      },
    },
  );

  assert.equal(request.url, 'https://translation.googleapis.com/language/translate/v2');
  assert.equal(request.options.headers['X-goog-api-key'], 'test-key');
  assert.deepEqual(JSON.parse(request.options.body), {
    q: ['Hello.', 'Stay safe.'],
    source: 'en',
    target: 'tl',
    format: 'text',
  });
  assert.deepEqual(translations, ['Kumusta.', 'Manatiling ligtas.']);
});

test('Google translator surfaces missing credentials and provider errors', async () => {
  await assert.rejects(
    translateGoogleTexts(['Hello.'], { apiKey: '', fetchImpl: async () => assert.fail('must not request without a key') }),
    /GOOGLE_TRANSLATE_API_KEY is not configured/,
  );
  await assert.rejects(
    translateGoogleTexts(['Hello.'], {
      apiKey: 'test-key',
      fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'API key not valid.' } }), { status: 403 }),
    }),
    /Google Translation request failed: API key not valid/,
  );
});
