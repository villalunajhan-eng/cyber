# CyberWise

A dependency free cybersecurity awareness platform built with Node.js and SQLite. Node 22.5 or newer is required because the app uses the built in `node:sqlite` module.

## Run locally

1. Open a terminal in this folder.
2. Set up an administrator on the first run (PowerShell example):

   ```powershell
   $env:CYBERWISE_ADMIN_EMAIL = "admin@example.com"
   $env:CYBERWISE_ADMIN_PASSWORD = "choose-a-long-password"
   $env:CYBERWISE_ADMIN_NAME = "CyberWise Admin"
   $env:SESSION_SECRET = "replace-with-a-long-random-secret"
   npm.cmd start
   ```

3. Visit http://localhost:3000.

The administrator is created only when that email does not already exist. Change `SESSION_SECRET` to a persistent random value before deploying, or sessions will be invalidated whenever the server restarts. `CYBERWISE_DB` can point to a persistent SQLite file; by default `cyberwise.sqlite` is created in the current directory. Register learner accounts from the public registration page.

## Android app

The Android APK is a native learner app that connects to the same hosted CyberWise backend and learner database as the admin website. Learners use the Android app for accounts, courses, quizzes, guides, news, progress, and profiles; admins continue to manage content and users on the website.

Learners can create or sign in to a saved on-device account and take the bundled course quizzes offline. Credentials are verified locally with a salted PBKDF2 hash; passwords and the server session token are encrypted with an Android Keystore key. Selected answers are stored in app-private SQLite without calculating a score. When connectivity returns, the app verifies or creates the matching server account, submits attempts only for the active signed-in account, and the server checks the current question versions, calculates scores, and records validated progress in the shared database. A matching existing email or username requires successful sign-in before local progress is associated with it. Unvalidated attempts do not unlock later levels. Guides and news are available offline after they have been loaded once for that account. PvP and its leaderboard require an internet connection.

Deploy the latest server code before using this APK; it depends on the `/api/v1` JSON endpoints, including offline-attempt synchronization at `/api/v1/sync/attempts`.

On Windows, build a debug APK with:

```powershell
cd android
.\gradlew.bat assembleDebug
```

The APK is written to `android\app\build\outputs\apk\debug\app-debug.apk`.

### Optional ElevenLabs mascot speech

Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in the server environment before starting the app. `ELEVENLABS_MODEL_ID` is optional and defaults to `eleven_multilingual_v2`. Keep the API key server-side; quiz narration and explanations are sent to ElevenLabs only when spoken. Without these settings, the coach uses browser speech when available.

## Included workflows

- Registration with field validation and salted scrypt password hashes; login accepts email or username.
- Signed, HttpOnly login cookies, CSRF tokens on state-changing forms, role checks, and account suspension.
- Admin CRUD for scam guides, cybercrime news, quizzes, and multiple-choice questions.
- Learner views only published guides, articles, and quizzes. Correct answers are not sent to the quiz page.
- Server-side score calculation and saved quiz results, with database-backed reports and activity history.
- An 11-level cybercrime learning path seeded from the supplied study material. Each level has five questions, grows more applied, and requires an 80% score to unlock the next level. The first pass awards 100 XP; replaying a cleared level does not award XP again.
- Learner profile levels unlock avatars, starting with Regular Civilian at Level 1. The PvP mode remains locked, with its future question bank drawn from the same course levels.
- Quizzes start in full-screen landscape mode with an 80/20 split between questions and the mascot. The full-screen view hides introductory course text, shows one question at a time, and expands answer choices to use the available height. The mascot sits at the bottom of its panel, with the voice toggle below it. Each selected answer is checked server-side; the mascot uses the supplied emotion poses, reacts, and explains the correct answer immediately. When configured, ElevenLabs speech includes character timing that drives mouth frames from the audio playback clock; browser speech remains the fallback. Short landscape screens use a compact layout to keep controls visible, with scrolling inside the question as a fallback. Learners can exit to the course list; leaving after answering asks for confirmation because answers are discarded.
- Level 1, Question 1 shows supportive Filipino feedback when answered incorrectly and plays the supplied Sean squeaky-voice MP3. The Rive `mouthShape` input follows the recording's live audio amplitude; this is audio-synchronized mouth movement, not phoneme-aligned lip sync.

The course levels are seeded automatically when the app starts. Administrators can also publish their own guides and news and add extra practice quizzes from the admin navigation.
