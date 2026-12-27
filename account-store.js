import { MongoClient } from 'mongodb';
import { createHash } from 'node:crypto';
import { translateGoogleTexts } from './google-translate.js';

let client;
let users;
let counters;
let translations;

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

const translationKey = text => createHash('sha256').update(`google-en-tl-v1\0${text}`).digest('hex');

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
      if (word.length > maxChars) {
        if (segment) chunks.push(segment);
        segment = '';
        for (let offset = 0; offset < word.length; offset += maxChars) {
          chunks.push(word.slice(offset, offset + maxChars));
        }
        continue;
      }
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

async function translateChunks(chunks) {
  if (!translations) throw new Error('MongoDB translation cache is not connected.');
  const unique = [...new Set(chunks)];
  if (!unique.length) return new Map();
  const keys = unique.map(translationKey);
  const cached = await translations.find({ key: { $in: keys } })
    .project({ key: 1, translated: 1 })
    .toArray();
  const translated = new Map(cached.map(item => [item.key, item.translated]));
  const missing = unique.filter((text, index) => !translated.has(keys[index]));
  for (let offset = 0; offset < missing.length; offset += 50) {
    const batch = missing.slice(offset, offset + 50);
    const results = await translateGoogleTexts(batch);
    await Promise.all(batch.map(async (source, index) => {
      const value = results[index].trim();
      translated.set(translationKey(source), value);
      try {
        await translations.updateOne(
          { key: translationKey(source) },
          { $set: { source, translated: value, target: 'tl', provider: 'google', updated_at: new Date() } },
          { upsert: true },
        );
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }));
  }
  return translated;
}

export async function translateBatchToTagalog(texts, { excludedValues = [] } = {}) {
  const exclusions = excludedValues
    .map(value => String(value || '').trim().toLocaleLowerCase())
    .filter(value => value.length >= 3);
  const originals = texts.map(text => String(text || '').trim());
  const eligible = originals.filter(text => (
    text
    && !/@/.test(text)
    && !exclusions.some(value => {
      const normalized = text.toLocaleLowerCase();
      return normalized === value || (/\s/.test(value) && normalized.includes(value));
    })
  ));
  const textChunks = new Map([...new Set(eligible)].map(text => [text, splitForTranslation(text)]));
  const allChunks = [...textChunks.values()].flat();
  const translated = await translateChunks(allChunks);
  return originals.map((text, index) => {
    if (!text || !eligible.includes(text)) return texts[index];
    return textChunks.get(text).map(chunk => translated.get(translationKey(chunk)) || chunk).join(' ');
  });
}

export async function closeAccountStore() {
  await client?.close();
}
