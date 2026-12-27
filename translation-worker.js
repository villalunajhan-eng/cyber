import { spawn } from 'node:child_process';
import { join } from 'node:path';

const WORKER_TIMEOUT_MS = 120_000;
const MAX_PENDING_REQUESTS = 64;

export class ArgosTranslationWorker {
  constructor({
    pythonExecutable = process.env.ARGOS_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
    workerScriptPath = join(process.cwd(), 'scripts', 'argos_translation_worker.py'),
  } = {}) {
    this.pythonExecutable = pythonExecutable;
    this.workerScriptPath = workerScriptPath;
    this.session = null;
  }

  async translate(text) {
    const session = this.session || this.start();
    await session.ready;
    if (session.pending.size >= MAX_PENDING_REQUESTS) throw new Error('Tagalog translation queue is full.');

    const id = String(session.nextId++);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        session.pending.delete(id);
        reject(new Error('Local Tagalog translation timed out.'));
      }, WORKER_TIMEOUT_MS);
      session.pending.set(id, { resolve, reject, timer });
      session.child.stdin.write(`${JSON.stringify({ id, text })}\n`, (error) => {
        if (!error) return;
        const pending = session.pending.get(id);
        if (!pending) return;
        clearTimeout(pending.timer);
        session.pending.delete(id);
        pending.reject(error);
      });
    });
  }

  stop() {
    const session = this.session;
    this.session = null;
    if (!session || session.child.exitCode !== null) return Promise.resolve();
    return new Promise((resolve) => {
      session.child.once('exit', resolve);
      session.child.kill();
    });
  }

  start() {
    const child = spawn(this.pythonExecutable, [this.workerScriptPath], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      env: {
        ...process.env,
        ARGOS_MODEL_PROVIDER: 'OPENNMT',
        ARGOS_CHUNK_TYPE: 'MINISBD',
        ARGOS_DEVICE_TYPE: process.env.ARGOS_DEVICE_TYPE || 'cpu',
      },
    });
    const session = { child, nextId: 1, pending: new Map(), buffer: '' };
    session.ready = new Promise((resolve, reject) => {
      session.resolveReady = resolve;
      session.rejectReady = reject;
    });
    session.startupTimer = setTimeout(() => this.fail(session, new Error('Local translation worker startup timed out.')), WORKER_TIMEOUT_MS);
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
    child.stderr.on('data', (chunk) => process.stderr.write(`[Argos worker] ${chunk}`));
    child.stdin.on('error', (error) => this.fail(session, error));
    child.on('error', (error) => this.fail(session, error));
    child.on('exit', (code, signal) => this.fail(session, new Error(`Argos worker exited (${signal || code}).`)));
    return session;
  }

  handleMessage(session, line) {
    if (!line.trim()) return;
    let message;
    try { message = JSON.parse(line); } catch {
      process.stderr.write(`[Argos worker] ignored non-protocol output: ${line.slice(0, 500)}\n`);
      return;
    }
    if (message.ready === true) {
      clearTimeout(session.startupTimer);
      session.resolveReady();
      session.resolveReady = null;
      return;
    }
    if (message.ready === false) {
      this.fail(session, new Error(message.error || 'Argos translation worker failed to initialize.'));
      return;
    }
    const request = session.pending.get(String(message.id));
    if (!request) return;
    clearTimeout(request.timer);
    session.pending.delete(String(message.id));
    if (message.error) request.reject(new Error(message.error));
    else request.resolve(message.translation);
  }

  fail(session, error) {
    if (session.failed) return;
    session.failed = true;
    clearTimeout(session.startupTimer);
    if (this.session === session) this.session = null;
    session.rejectReady?.(error);
    session.rejectReady = null;
    for (const request of session.pending.values()) {
      clearTimeout(request.timer);
      request.reject(error);
    }
    session.pending.clear();
    if (session.child.exitCode === null) session.child.kill();
  }
}
