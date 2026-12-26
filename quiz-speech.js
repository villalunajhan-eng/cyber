import { spawn } from 'node:child_process';
import { join } from 'node:path';

const WORKER_TIMEOUT_MS = 120_000;
const MAX_PENDING_REQUESTS = 8;

export class KokoroSpeechWorker {
  constructor({
    pythonExecutable = process.env.KOKORO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
    workerScriptPath = join(process.cwd(), 'scripts', 'kokoro_speech_worker.py'),
    rhubarbPath = process.env.RHUBARB_PATH || 'rhubarb',
  } = {}) {
    this.pythonExecutable = pythonExecutable;
    this.workerScriptPath = workerScriptPath;
    this.rhubarbPath = rhubarbPath;
    this.session = null;
  }

  async generate(text) {
    const session = this.session || this.start();
    await session.ready;

    if (session.pending.size >= MAX_PENDING_REQUESTS) {
      throw new Error('Kokoro speech queue is full.');
    }

    const id = String(session.nextId++);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        session.pending.delete(id);
        reject(new Error('Kokoro speech generation timed out.'));
      }, WORKER_TIMEOUT_MS);
      session.pending.set(id, { resolve, reject, timer });
      session.child.stdin.write(`${JSON.stringify({ id, text })}\n`, (error) => {
        if (!error) return;
        const request = session.pending.get(id);
        if (!request) return;
        clearTimeout(request.timer);
        session.pending.delete(id);
        request.reject(error);
      });
    });
  }

  stop() {
    const session = this.session;
    this.session = null;
    if (!session) return Promise.resolve();
    if (session.child.exitCode !== null) return Promise.resolve();
    return new Promise((resolve) => {
      session.child.once('exit', resolve);
      session.child.kill();
    });
  }

  start() {
    const child = spawn(this.pythonExecutable, [
      this.workerScriptPath,
      '--rhubarb',
      this.rhubarbPath,
    ], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const session = {
      child,
      nextId: 1,
      pending: new Map(),
      buffer: '',
    };
    session.ready = new Promise((resolve, reject) => {
      session.resolveReady = resolve;
      session.rejectReady = reject;
    });
    session.startupTimer = setTimeout(() => {
      this.fail(session, new Error('Kokoro worker startup timed out.'));
    }, WORKER_TIMEOUT_MS);
    this.session = session;
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      session.buffer += chunk;
      let newline;
      while ((newline = session.buffer.indexOf('\n')) !== -1) {
        const line = session.buffer.slice(0, newline);
        session.buffer = session.buffer.slice(newline + 1);
        this.handleMessage(session, line);
      }
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(`[Kokoro worker] ${chunk}`);
    });
    child.stdin.on('error', (error) => this.fail(session, error));
    child.on('error', (error) => this.fail(session, error));
    child.on('exit', (code, signal) => {
      this.fail(session, new Error(`Kokoro worker exited (${signal || code}).`));
    });
    return session;
  }

  handleMessage(session, line) {
    if (!line.trim()) return;
    let message;
    try {
      message = JSON.parse(line);
    } catch (error) {
      process.stderr.write(`[Kokoro worker] ignored non-protocol stdout: ${line.slice(0, 500)}\n`);
      return;
    }

    if (!message || typeof message !== 'object' || Array.isArray(message)) {
      process.stderr.write('[Kokoro worker] ignored a non-object protocol message.\n');
      return;
    }

    if (message.ready === true) {
      clearTimeout(session.startupTimer);
      session.resolveReady();
      session.resolveReady = null;
      return;
    }
    if (message.ready === false) {
      this.fail(session, new Error(message.error || 'Kokoro worker failed to initialize.'));
      return;
    }

    const request = session.pending.get(String(message.id));
    if (!request) return;
    clearTimeout(request.timer);
    session.pending.delete(String(message.id));
    if (message.error) request.reject(new Error(message.error));
    else request.resolve(message);
  }

  fail(session, error) {
    clearTimeout(session.startupTimer);
    if (session.rejectReady) {
      session.rejectReady(error);
      session.rejectReady = null;
    }
    for (const [id, request] of session.pending) {
      clearTimeout(request.timer);
      request.reject(error);
      session.pending.delete(id);
    }
    if (this.session === session) {
      this.session = null;
      session.child.kill();
    }
  }
}
