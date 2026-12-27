import { MongoClient } from 'mongodb';
import { createHash } from 'node:crypto';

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

async function translateChunk(text) {
  const key = createHash('sha256').update(`eng_Latn\0tgl_Latn\0${text}`).digest('hex');
  const cached = await translations.findOne({ key }, { projection: { translated: 1 } });
  if (cached?.translated) return cached.translated;
  const token = process.env.HF_TOKEN;
  if (!token) throw new Error('Tagalog translation needs HF_TOKEN with access to the private Inference Endpoint.');
  const endpoint = process.env.NLLB_ENDPOINT_URL?.trim();
  if (!endpoint) throw new Error('NLLB-200 is not currently available through Hugging Face serverless inference. Deploy a dedicated NLLB endpoint and set NLLB_ENDPOINT_URL.');
  let endpointUrl;
  try { endpointUrl = new URL(endpoint); } catch { throw new Error('NLLB_ENDPOINT_URL must be a valid HTTPS endpoint URL.'); }
  if (endpointUrl.protocol !== 'https:') throw new Error('NLLB_ENDPOINT_URL must use HTTPS.');
  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs: text, parameters: { src_lang: 'eng_Latn', tgt_lang: 'tgl_Latn', truncation: 'longest_first' } }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`NLLB translation returned HTTP ${response.status}.`);
  const result = await response.json();
  const translated = Array.isArray(result) ? result[0]?.translation_text : result?.translation_text;
  if (typeof translated !== 'string' || !translated.trim()) throw new Error('NLLB returned no translated text.');
  try {
    await translations.updateOne({ key }, { $set: { source: text, translated: translated.trim(), target: 'tl', updated_at: new Date() } }, { upsert: true });
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  return translated.trim();
}

function splitForNllb(text, maxChars = 950) {
  const sentences = String(text).split(/(?<=[.!?])\s+/);
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && current.length + sentence.length + 1 > maxChars) { chunks.push(current); current = ''; }
    if (sentence.length > maxChars) {
      for (let offset = 0; offset < sentence.length; offset += maxChars) chunks.push(sentence.slice(offset, offset + maxChars));
    } else current += `${current ? ' ' : ''}${sentence}`;
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function translateToTagalog(text) {
  if (!translations) throw new Error('MongoDB translation cache is not connected.');
  const chunks = splitForNllb(text);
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
  await client?.close();
}
