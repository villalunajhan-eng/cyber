import { MongoClient } from 'mongodb';
import { createHash } from 'node:crypto';
import { ArgosTranslationWorker } from './translation-worker.js';

let client;
let users;
let counters;
let translations;
const argosTranslationWorker = new ArgosTranslationWorker();

export async function connectAccountStore(uri) {
  if (!uri) throw new Error('MONGODB_URI is required for account storage.');
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const database = client.db();
  users = database.collection('users');
  counters = database.collection('_counters');
  translations = database.collection('translations');
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ username: 1 }, { unique: true }),
    users.createIndex({ localId: 1 }, { unique: true }),
    translations.createIndex({ key: 1 }, { unique: true }),
  ]);
  return { users, counters };
}

export async function importLocalAccounts(localUsers) {
  if (!users) throw new Error('MongoDB account store is not connected.');
  for (const user of localUsers) {
    await users.updateOne(
      { $or: [{ localId: user.localId }, { email: user.email.toLowerCase() }, { username: user.username.toLowerCase() }] },
      { $setOnInsert: { ...user, email: user.email.toLowerCase(), username: user.username.toLowerCase() } },
      { upsert: true },
    );
    await counters.updateOne({ _id: 'users' }, { $max: { seq: user.localId } }, { upsert: true });
  }
}

export async function findAccount(identity) {
  if (!users) throw new Error('MongoDB account store is not connected.');
  const normalized = identity.trim().toLowerCase();
  return users.findOne({ $or: [{ email: normalized }, { username: normalized }] });
}

export async function findAccountByEmail(email) {
  if (!users) throw new Error('MongoDB account store is not connected.');
  return users.findOne({ email: email.trim().toLowerCase() });
}

export async function createAccount(account) {
  if (!users) throw new Error('MongoDB account store is not connected.');
  const existing = await users.findOne({ $or: [
    { email: account.email.toLowerCase() },
    { username: account.username.toLowerCase() },
  ] });
  if (existing) return { conflict: true };
  const counter = await counters.findOneAndUpdate(
    { _id: 'users' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  const localId = counter?.seq ?? counter?.value?.seq;
  if (!Number.isSafeInteger(localId)) throw new Error('Could not allocate a local account ID.');
  const document = { ...account, localId, email: account.email.toLowerCase(), username: account.username.toLowerCase() };
  try {
    await users.insertOne(document);
    return { account: document };
  } catch (error) {
    if (error?.code === 11000) return { conflict: true };
    throw error;
  }
}

export async function saveAccount(account) {
  if (!users || !account?.localId) return;
  const { _id, ...fields } = account;
  fields.email = String(fields.email || '').toLowerCase();
  fields.username = String(fields.username || '').toLowerCase();
  await users.updateOne({ localId: account.localId }, { $set: fields }, { upsert: true });
}

async function translateChunk(text) {
  const key = createHash('sha256').update(`argos-en-tl-v1\0${text}`).digest('hex');
  const cached = await translations.findOne({ key }, { projection: { translated: 1 } });
  if (cached?.translated) return cached.translated;
  const translated = await argosTranslationWorker.translate(text);
  if (typeof translated !== 'string' || !translated.trim()) throw new Error('Argos returned no translated text.');
  try {
    await translations.updateOne({ key }, { $set: { source: text, translated: translated.trim(), target: 'tl', updated_at: new Date() } }, { upsert: true });
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  return translated.trim();
}

function splitForTranslation(text, maxChars = 500) {
  const sentences = String(text).split(/(?<=[.!?])\s+/);
  const chunks = [];
  for (const sentence of sentences) {
    if (sentence.length <= maxChars) {
      if (sentence.trim()) chunks.push(sentence.trim());
      continue;
    }
    const words = sentence.split(/\s+/);
    let segment = '';
    for (const word of words) {
      if (segment && segment.length + word.length + 1 > maxChars) {
        chunks.push(segment);
        segment = '';
      }
      segment += `${segment ? ' ' : ''}${word}`;
    }
    if (segment) chunks.push(segment);
  }
  return chunks;
}

export async function translateToTagalog(text) {
  if (!translations) throw new Error('MongoDB translation cache is not connected.');
  const chunks = splitForTranslation(text);
  const translated = [];
  for (const chunk of chunks) translated.push(await translateChunk(chunk));
  return translated.join(' ');
}

export async function translateBatchToTagalog(texts) {
  const unique = [...new Set(texts.map((text) => String(text || '').trim()).filter(Boolean))];
  const output = new Map();
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, unique.length) }, async () => {
    while (cursor < unique.length) {
      const text = unique[cursor++];
      output.set(text, await translateToTagalog(text));
    }
  }));
  return texts.map((text) => output.get(String(text || '').trim()) || text);
}

export async function closeAccountStore() {
  await argosTranslationWorker.stop();
  await client?.close();
}
