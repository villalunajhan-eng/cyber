# CyberWise

A cybersecurity awareness platform built with Node.js, MongoDB, and SQLite. Node 22.5 or newer is required because the app uses the built in `node:sqlite` module.

## Run locally

1. Open a terminal in this folder.
2. Set up an administrator on the first run (PowerShell example):

   ```powershell
   $env:CYBERWISE_ADMIN_EMAIL = "admin@example.com"
   $env:CYBERWISE_ADMIN_PASSWORD = "choose-a-long-password"
   $env:CYBERWISE_ADMIN_NAME = "CyberWise Admin"
   $env:SESSION_SECRET = "replace-with-a-long-random-secret"
   $env:MONGODB_URI = "mongodb+srv://username:password@cluster.example.mongodb.net/cyberwise"
   npm.cmd start
   ```

3. Visit http://localhost:3000.

The administrator is created only when that email does not already exist. Set `MONGODB_URI` to the MongoDB connection string; learner and administrator accounts are stored in MongoDB and shared by the website and Android API. The connection string stays on the server. Existing SQLite users and learner progress are copied into MongoDB at startup without replacing records already there. `SESSION_SECRET` should be a persistent random value or website sessions will be invalidated whenever the server restarts. MongoDB stores registered learners' quiz attempts, course completions, achievements, activity, and PvP results. SQLite remains the local store for quiz/resource content and the account/session mirror used by the app.

## Android app

The Android APK bundles the website's public resources from `public` and displays its learner screens in a local WebView. Account registration and sign-in use the CyberWise API, which stores accounts in MongoDB; the APK never receives the MongoDB connection string. Rebuild the APK only when Android client code or bundled resources change. A no-account guest option is available offline; guest sessions are temporary, start at the first course level, and do not save quiz answers or progress. Registered learners need an internet connection to sign in and submit scored quizzes. PvP and the leaderboard require internet access; administrators continue to manage content and users on the website.

The app's API endpoint is configured in `android/app/src/main/java/com/cyberwise/app/ApiClient.java`. The APK does not load website pages from Render.

## Language and translation

Learners can choose English or Tagalog in Profile. Tagalog mode translates visible web and Android UI text with Google Cloud Translation and uses Filipino device speech for the mascot, with approximate mouth timing. Configure `GOOGLE_TRANSLATE_API_KEY` on the server and enable/bill the Cloud Translation API in Google Cloud. Requests are cached in MongoDB. Profile identifiers and personal account areas are excluded from translation requests; other submitted UI text is sent to Google. Translation quality can vary, so review legal and cybersecurity wording before relying on it.

On Windows, build a debug APK with:

```powershell
cd android
.\gradlew.bat assembleDebug
```

The APK is written to `android\app\build\outputs\apk\debug\app-debug.apk`.

### Quiz mascot speech and lip sync

The quiz mascot uses the Rive animation in `public/untitled.riv`. To generate speech on the server with [Kokoro](https://github.com/hexgrad/kokoro) and align mouth shapes with [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync), install Python 3, Kokoro's dependencies, eSpeak NG, and the Rhubarb command-line binary.

Quiz speech uses Kokoro for English and Meta's `facebook/mms-tts-tgl` Tagalog MMS-TTS model for Tagalog. Set `MMS_ENABLED=1` and `MMS_PYTHON` to a Python environment with `requirements-mms.txt` installed. The Docker deployment installs both models. MMS-TTS generates Tagalog speech from Tagalog text; it is not a text translator. On low-memory instances, the local speech models stay unloaded and the quiz falls back to browser or device speech.

To host Tagalog speech on a separate Render service, deploy the same app to both services. On the speech service, set `TAGALOG_TTS_SERVICE_ENABLED=1` and a strong `TAGALOG_TTS_SERVICE_TOKEN` (at least 32 characters); leave `TAGALOG_TTS_SERVICE_URL` empty so it generates audio locally. On the main website, set `TAGALOG_TTS_SERVICE_URL` to the speech service URL and set the same token. The main server sends Tagalog speech requests to the speech service over HTTPS; the token is not sent to browsers. Keep `MMS_ENABLED=1` on the speech service.

To avoid model inference on Render, generate the course feedback clips on a computer with at least 768 MiB available to the container. Install `torch==2.15.0+cpu` from the PyTorch CPU wheel index and the packages in `requirements-mms.txt`, set `MMS_PYTHON` to that Python executable and `RHUBARB_PATH` to Rhubarb, then run `npm run generate:tagalog-voiceovers`. The script creates 110 reusable audio clips under `public/audio/tagalog` (correct and incorrect feedback for each of the 55 course questions); it skips clips already present. Commit the generated clips with the code and deploy the main website. Add `-- --force` to regenerate existing clips. Review the MMS-TTS model's license before publishing generated audio.

On Windows, install eSpeak NG and Rhubarb for Windows, then run:

```powershell
python -m pip install -r requirements-kokoro.txt
$env:KOKORO_ENABLED = "1"
$env:KOKORO_PYTHON = "python"
$env:RHUBARB_PATH = "C:\tools\rhubarb\rhubarb.exe"
npm.cmd start
```

For Render, deploy the included `Dockerfile` so the service installs Python, eSpeak NG, Kokoro, and the Linux Rhubarb binary together. Render's Docker runtime uses the repository Dockerfile; keep `KOKORO_ENABLED=1`, `KOKORO_PYTHON=/opt/kokoro/bin/python`, and `RHUBARB_PATH=/usr/local/bin/rhubarb` set on the service if overriding the image defaults. Kokoro downloads model weights when speech is first requested, so the first response can take longer than later responses. The worker checks for at least 1536 MiB of container memory before loading Kokoro; below that it returns an error for the browser or device speech fallback instead of risking a service restart.

Kokoro is loaded when speech is first requested and then stays warm in a worker process. When Kokoro is disabled, the existing server-side ElevenLabs provider can still be used by setting `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID`; if neither provider is configured, the quiz coach falls back to browser speech when available. Wrong-answer reactions use short, playful phrases followed by the explanation, and the coach reads missed answers in question order.

## Included workflows

- Registration with field validation and salted scrypt password hashes; login accepts email or username.
- Signed, HttpOnly login cookies, CSRF tokens on state-changing forms, role checks, and account suspension.
- Admin CRUD for scam guides, cybercrime news, quizzes, and multiple-choice questions.
- Learner views only published guides, articles, and quizzes. Correct answers are not sent to the quiz page.
- Server-side score calculation and saved quiz results, with database-backed reports and activity history.
- An 11-level cybercrime learning path seeded from the supplied study material. Each level has five questions, grows more applied, and requires an 80% score to unlock the next level. The first pass awards 100 XP; replaying a cleared level does not award XP again.
- Learner profile levels unlock avatars, starting with Regular Civilian at Level 1. The PvP mode remains locked, with its future question bank drawn from the same course levels.
- Quizzes start in full-screen landscape mode with an 80/20 split between questions and the mascot. The full-screen view shows one question at a time. Each selected answer is checked server-side; the mascot speaks the English explanation or its prepared Tagalog version based on the learner’s language, and gives the correct answer when a response is incorrect. When Kokoro and Rhubarb are configured, generated speech drives synchronized Rive mouth cues. Browser speech remains the fallback. Learners can exit to the course list; leaving after answering asks for confirmation because answers are discarded.
- The quiz coach uses the supplied Rive mascot without quiz-specific sprite images. When configured, Kokoro generates spoken feedback and Rhubarb provides synchronized mouth cues for incorrect answers.

The course levels are seeded automatically when the app starts. Administrators can also publish their own guides and news and add extra practice quizzes from the admin navigation.
