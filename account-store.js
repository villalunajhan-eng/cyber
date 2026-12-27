import { MongoClient } from 'mongodb';

let client;
let users;
let counters;

export async function connectAccountStore(uri) {
  if (!uri) throw new Error('MONGODB_URI is required for account storage.');
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const database = client.db();
  users = database.collection('users');
  counters = database.collection('_counters');
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ username: 1 }, { unique: true }),
    users.createIndex({ localId: 1 }, { unique: true }),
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

export async function closeAccountStore() {
  await client?.close();
}
