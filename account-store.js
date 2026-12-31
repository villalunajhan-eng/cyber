import { MongoClient } from 'mongodb';
import { createHash } from 'node:crypto';
import { translateGoogleTexts } from './google-translate.js';

let client;
let users;
let counters;
let translations;
let quizResults;
let courseCompletions;
let achievements;
let activities;
let pvpResults;

export async function connectAccountStore(uri, databaseName) {
  if (!uri) throw new Error('MONGODB_URI is required for account storage.');
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const database = databaseName ? client.db(databaseName) : client.db();
  users = database.collection('users');
  counters = database.collection('_counters');
  translations = database.collection('translations');
  quizResults = database.collection('quiz_results');
  courseCompletions = database.collection('course_completions');
  achievements = database.collection('learner_achievements');
  activities = database.collection('learner_activities');
  pvpResults = database.collection('pvp_results');
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ username: 1 }, { unique: true }),
    users.createIndex({ localId: 1 }, { unique: true }),
    translations.createIndex({ key: 1 }, { unique: true }),
    quizResults.createIndex({ clientAttemptId: 1 }, { unique: true, sparse: true }),
    quizResults.createIndex({ userId: 1, completedAt: -1 }),
    quizResults.createIndex({ userId: 1, quizId: 1 }),
    quizResults.createIndex({ legacyResultId: 1 }, { unique: true, sparse: true }),
    courseCompletions.createIndex({ userId: 1, courseLevel: 1 }, { unique: true }),
    achievements.createIndex({ userId: 1, achievementKey: 1 }, { unique: true }),
    activities.createIndex({ createdAt: -1 }),
    pvpResults.createIndex({ legacyMatchId: 1 }, { unique: true, sparse: true }),
    pvpResults.createIndex({ localMatchId: 1 }, { unique: true, sparse: true }),
    pvpResults.createIndex({ status: 1, completedAt: -1 }),
    pvpResults.createIndex({ status: 1, 'players.userId': 1 }),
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

function requireProgressStore() {
  if (!quizResults) throw new Error('MongoDB progress store is not connected.');
}

export async function findQuizResultByAttempt(clientAttemptId) {
  requireProgressStore();
  return quizResults.findOne({ clientAttemptId });
}

export async function createQuizResult(result) {
  requireProgressStore();
  try {
    const inserted = await quizResults.insertOne({ ...result, completedAt: result.completedAt || new Date() });
    return { ...result, _id: inserted.insertedId };
  } catch (error) {
    if (error?.code === 11000 && result.clientAttemptId) return null;
    throw error;
  }
}

export async function listQuizResults(userId, { limit, quizId, clientAttemptId } = {}) {
  requireProgressStore();
  const filter = { userId };
  if (quizId !== undefined) filter.quizId = quizId;
  if (clientAttemptId !== undefined) filter.clientAttemptId = clientAttemptId;
  let cursor = quizResults.find(filter).sort({ completedAt: -1, _id: -1 });
  if (limit !== undefined) cursor = cursor.limit(limit);
  return cursor.toArray();
}

export async function countQuizResults(userId) {
  requireProgressStore();
  return quizResults.countDocuments({ userId });
}

export async function listRecentQuizResults(limit = 50) {
  requireProgressStore();
  return quizResults.find({}).sort({ completedAt: -1, _id: -1 }).limit(limit).toArray();
}

export async function quizResultSummary() {
  requireProgressStore();
  const [summary] = await quizResults.aggregate([
    { $facet: {
      totals: [{ $group: { _id: null, attempts: { $sum: 1 }, average: { $avg: '$percentage' } } }],
      byQuiz: [{ $group: { _id: '$quizId', attempts: { $sum: 1 }, average: { $avg: '$percentage' } } }, { $sort: { _id: 1 } }],
    } },
  ]).toArray();
  const totals = summary?.totals[0] || { attempts: 0, average: 0 };
  return { attempts: totals.attempts, average: Math.round(totals.average || 0), byQuiz: summary?.byQuiz || [] };
}

export async function listRecentLearnerActivity(limit = 20) {
  requireProgressStore();
  return activities.find({}).sort({ createdAt: -1, _id: -1 }).limit(limit).toArray();
}

export async function saveCourseCompletion(userId, courseLevel, xpAwarded) {
  requireProgressStore();
  const result = await courseCompletions.updateOne(
    { userId, courseLevel },
    { $setOnInsert: { userId, courseLevel, xpAwarded, completedAt: new Date() } },
    { upsert: true },
  );
  return result.upsertedCount === 1;
}

export async function listCourseCompletions(userId) {
  requireProgressStore();
  return courseCompletions.find({ userId }).sort({ courseLevel: 1 }).toArray();
}

export async function listAchievements(userId) {
  requireProgressStore();
  return achievements.find({ userId }).toArray();
}

export async function saveAchievements(userId, keys) {
  requireProgressStore();
  if (!keys.length) return;
  await achievements.bulkWrite(keys.map(achievementKey => ({
    updateOne: {
      filter: { userId, achievementKey },
      update: { $setOnInsert: { userId, achievementKey, earnedAt: new Date() } },
      upsert: true,
    },
  })), { ordered: false });
}

export async function saveLearnerActivity(userId, type, description) {
  requireProgressStore();
  await activities.insertOne({ userId: userId || null, type, description, createdAt: new Date() });
}

export async function importLocalProgress({ results = [], completions = [], earnedAchievements = [], pvpMatches = [], learnerActivities = [] }) {
  requireProgressStore();
  for (const result of results) {
    const { id, user_id, quiz_id, total, correct, percentage, completed_at, client_attempt_id } = result;
    const document = {
      userId: user_id,
      quizId: quiz_id,
      total,
      correct,
      percentage,
      completedAt: new Date(completed_at),
      legacyResultId: id,
      ...(client_attempt_id ? { clientAttemptId: client_attempt_id } : {}),
    };
    try {
      await quizResults.updateOne({ legacyResultId: id }, { $setOnInsert: document }, { upsert: true });
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  }
  for (const completion of completions) {
    await courseCompletions.updateOne(
      { userId: completion.user_id, courseLevel: completion.course_level },
      { $setOnInsert: { userId: completion.user_id, courseLevel: completion.course_level, xpAwarded: completion.xp_awarded, completedAt: new Date(completion.completed_at) } },
      { upsert: true },
    );
  }
  await Promise.all(earnedAchievements.map(item => achievements.updateOne(
    { userId: item.user_id, achievementKey: item.achievement_key },
    { $setOnInsert: { userId: item.user_id, achievementKey: item.achievement_key, earnedAt: new Date(item.earned_at) } },
    { upsert: true },
  )));
  for (const match of pvpMatches) {
    await pvpResults.updateOne(
      { legacyMatchId: match.id },
      { $setOnInsert: match },
      { upsert: true },
    );
  }
  for (const item of learnerActivities) {
    await activities.updateOne(
      { legacyActivityId: item.legacyActivityId },
      { $setOnInsert: item },
      { upsert: true },
    );
  }
}

export async function savePvpMatchResult(match) {
  requireProgressStore();
  await pvpResults.updateOne(
    { localMatchId: match.localMatchId },
    { $setOnInsert: { ...match, completedAt: match.completedAt || new Date() } },
    { upsert: true },
  );
}

export async function pvpLeaderboard() {
  requireProgressStore();
  const standings = await users.aggregate([
    { $match: { role: 'user', status: 'active', localId: { $type: 'number' } } },
    { $lookup: {
      from: pvpResults.collectionName,
      let: { learnerId: '$localId' },
      pipeline: [
        { $match: { status: { $in: ['completed', 'draw'] } } },
        { $unwind: '$players' },
        { $match: { $expr: { $eq: ['$players.userId', '$$learnerId'] } } },
        { $group: {
          _id: null,
          xp: { $sum: { $ifNull: ['$players.xp', 0] } },
          wins: { $sum: { $cond: [{ $eq: ['$players.won', true] }, 1, 0] } },
        } },
      ],
      as: 'pvpStats',
    } },
    { $project: {
      _id: 0,
      id: '$localId',
      username: 1,
      avatar_id: 1,
      xp: { $ifNull: [{ $arrayElemAt: ['$pvpStats.xp', 0] }, 0] },
      wins: { $ifNull: [{ $arrayElemAt: ['$pvpStats.wins', 0] }, 0] },
    } },
    { $sort: { xp: -1, wins: -1, username: 1 } },
  ]).toArray();
  return standings.map((player, index) => {
    return { ...player, rank: index + 1 };
  });
}

export async function pvpExperience(userId) {
  requireProgressStore();
  const [total] = await pvpResults.aggregate([
    { $match: { status: { $in: ['completed', 'draw'] }, 'players.userId': userId } },
    { $unwind: '$players' },
    { $match: { 'players.userId': userId } },
    { $group: { _id: null, xp: { $sum: '$players.xp' } } },
  ]).toArray();
  return total?.xp || 0;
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
