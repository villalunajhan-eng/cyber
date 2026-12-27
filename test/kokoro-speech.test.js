import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { KokoroSpeechWorker, MmsSpeechWorker } from '../quiz-speech.js';

async function testWorker(Worker, testName, text) {
  const directory = await mkdtemp(join(tmpdir(), testName));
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
  const worker = new Worker({
    pythonExecutable: process.execPath,
    workerScriptPath: workerPath,
  });

  try {
    const clip = await worker.generate(text);
    assert.equal(clip.audio_base64, 'd2F2');
    assert.deepEqual(clip.mouth_cues, [{ start: 0, end: 0.2, value: 'A' }]);
  } finally {
    await worker.stop();
    await rm(directory, { recursive: true, force: true });
  }
}

test('Kokoro worker returns generated audio and Rhubarb cues', async () => {
  await testWorker(KokoroSpeechWorker, 'cyberwise-speech-', 'Oof. Let us review this answer.');
});

test('Meta MMS-TTS Filipino worker returns generated audio and Rhubarb cues', async () => {
  await testWorker(MmsSpeechWorker, 'cyberwise-mms-', 'Pakinggan natin ang sagot.');
});
