import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { KokoroSpeechWorker } from '../quiz-speech.js';

test('Kokoro worker returns generated audio and Rhubarb cues', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'cyberwise-speech-'));
  const workerPath = join(directory, 'fake-worker.js');
  await writeFile(workerPath, `
    const readline = require('node:readline');
    const input = readline.createInterface({ input: process.stdin });
    process.stdout.write(JSON.stringify({ ready: true }) + '\\n');
    input.on('line', (line) => {
      const request = JSON.parse(line);
      process.stdout.write(JSON.stringify({
        id: request.id,
        audio_base64: 'd2F2',
        audio_mime_type: 'audio/wav',
        mouth_cues: [{ start: 0, end: 0.2, value: 'A' }]
      }) + '\\n');
    });
  `);
  const worker = new KokoroSpeechWorker({
    pythonExecutable: process.execPath,
    workerScriptPath: workerPath,
  });

  try {
    const clip = await worker.generate('Oof. Let us review this answer.');
    assert.equal(clip.audio_base64, 'd2F2');
    assert.deepEqual(clip.mouth_cues, [{ start: 0, end: 0.2, value: 'A' }]);
  } finally {
    await worker.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
