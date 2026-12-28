import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { COURSE_LEVELS } from '../course-content.js';
import { MmsSpeechWorker } from '../quiz-speech.js';
import { buildTagalogVoiceoverEntries } from '../tagalog-voiceovers.js';

const destination = join(process.cwd(), 'public', 'audio', 'tagalog');
const worker = new MmsSpeechWorker();
const entries = buildTagalogVoiceoverEntries(COURSE_LEVELS);
const overwrite = process.argv.includes('--force');

async function main() {
  await mkdir(destination, { recursive: true });
  try {
    for (const [index, entry] of entries.entries()) {
      const outputPath = join(destination, `${entry.key}.json`);
      if (!overwrite && existsSync(outputPath)) {
        console.log(`Skipping existing clip ${index + 1}/${entries.length}: ${entry.key}`);
        continue;
      }
      const clip = await worker.generate(entry.text);
      if (typeof clip.audio_base64 !== 'string' || !Array.isArray(clip.mouth_cues)) {
        throw new Error(`MMS-TTS returned an incomplete clip for ${entry.key}.`);
      }
      await writeFile(
        outputPath,
        `${JSON.stringify({ audio_base64: clip.audio_base64, audio_mime_type: clip.audio_mime_type, mouth_cues: clip.mouth_cues })}\n`,
      );
      console.log(`Generated ${index + 1}/${entries.length}: ${entry.key}`);
    }
  } finally {
    await worker.stop();
  }
}

main().catch((error) => {
  console.error('Tagalog voiceover generation failed:', error);
  process.exitCode = 1;
});
