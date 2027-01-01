import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { connectAccountStore, importLocalAccounts, importLocalProgress, findQuizResultByAttempt, createQuizResult, listQuizResults, listRecentQuizResults, quizResultSummary, listRecentLearnerActivity, saveCourseCompletion, listCourseCompletions, listAchievements, saveAchievements, saveLearnerActivity, savePvpMatchResult, pvpLeaderboard, pvpExperience, findAccount, createAccount, saveAccount, translateBatchToTagalog } from './account-store.js';
import { randomBytes, scryptSync, timingSafeEqual, createHmac, createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COURSE_LEVELS, COURSE_PASS_PERCENTAGE, COURSE_LEVEL_XP } from './course-content.js';
import { NEWS_BRIEFINGS } from './news-briefings.js';
import { fetchLatestCyberNews } from './news-feed.js';
import { relatedNewsVideoForTopic } from './news-video.js';
import { KokoroSpeechWorker, MmsSpeechWorker } from './quiz-speech.js';
import { isValidTtsServiceAuthorization, requestTagalogTtsClip } from './tagalog-tts-service.js';
import { isValidTagalogVoiceoverKey, readTagalogVoiceoverClip, TAGALOG_CORRECT_VOICEOVERS } from './tagalog-voiceovers.js';
import './public/website-views.js';

const courseQuestionByKey = new Map(COURSE_LEVELS.flatMap(level =>
  level.questions.map((question, index) => [`course-${level.level}-${index + 1}`, question])));

// Load local development settings without requiring an extra dependency.
try{for(const line of readFileSync(join(process.cwd(),'.env'),'utf8').split(/\r?\n/)){const match=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);if(match&&!Object.hasOwn(process.env,match[1]))process.env[match[1]]=match[2].replace(/^(['"])(.*)\1$/,'$2');}}catch(error){if(error.code!=='ENOENT')throw error;}

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.CYBERWISE_DB || join(process.cwd(), 'cyberwise.sqlite');
const SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');
const db = new DatabaseSync(DB_PATH);
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')), status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS scams(id INTEGER PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL, warning_signs TEXT NOT NULL, prevention_tips TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('published','draft')), created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, content TEXT NOT NULL, source_name TEXT NOT NULL, source_url TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', publication_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('published','draft')));
CREATE TABLE IF NOT EXISTS quizzes(id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('published','draft')), created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS questions(id INTEGER PRIMARY KEY, quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, question TEXT NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL, c TEXT NOT NULL, d TEXT NOT NULL, correct TEXT NOT NULL CHECK(correct IN ('A','B','C','D')), explanation TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'General', api_key TEXT, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), quiz_id INTEGER NOT NULL REFERENCES quizzes(id), total INTEGER NOT NULL, correct INTEGER NOT NULL, percentage REAL NOT NULL, completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, client_attempt_id TEXT);
CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, type TEXT NOT NULL, description TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS user_achievements(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, achievement_key TEXT NOT NULL, earned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,achievement_key));
CREATE TABLE IF NOT EXISTS pvp_matches(id INTEGER PRIMARY KEY, player_one_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, player_two_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, winner_id INTEGER REFERENCES users(id) ON DELETE SET NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','completed','draw','cancelled')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, completed_at TEXT, CHECK(player_one_id<>player_two_id), CHECK(winner_id IS NULL OR winner_id=player_one_id OR winner_id=player_two_id));
CREATE TABLE IF NOT EXISTS pvp_queue(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, joined_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS pvp_match_questions(match_id INTEGER NOT NULL REFERENCES pvp_matches(id) ON DELETE CASCADE, question_number INTEGER NOT NULL, question_key TEXT NOT NULL, question TEXT NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL, c TEXT NOT NULL, d TEXT NOT NULL, correct TEXT NOT NULL CHECK(correct IN ('A','B','C','D')), category TEXT NOT NULL, PRIMARY KEY(match_id,question_number));
CREATE TABLE IF NOT EXISTS pvp_match_answers(match_id INTEGER NOT NULL, question_number INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, answer TEXT NOT NULL CHECK(answer IN ('A','B','C','D')), is_correct INTEGER NOT NULL CHECK(is_correct IN (0,1)), PRIMARY KEY(match_id,question_number,user_id), FOREIGN KEY(match_id,question_number) REFERENCES pvp_match_questions(match_id,question_number) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS pvp_matches_leaderboard ON pvp_matches(status,winner_id);`);
if(!db.prepare('PRAGMA table_info(users)').all().some(column=>column.name==='avatar_id'))db.exec("ALTER TABLE users ADD COLUMN avatar_id TEXT NOT NULL DEFAULT 'civilian'");
if(!db.prepare('PRAGMA table_info(users)').all().some(column=>column.name==='language'))db.exec("ALTER TABLE users ADD COLUMN language TEXT NOT NULL DEFAULT 'en'");
if(!db.prepare('PRAGMA table_info(quizzes)').all().some(column=>column.name==='course_level'))db.exec('ALTER TABLE quizzes ADD COLUMN course_level INTEGER');
if(!db.prepare('PRAGMA table_info(questions)').all().some(column=>column.name==='api_key'))db.exec('ALTER TABLE questions ADD COLUMN api_key TEXT');
if(!db.prepare('PRAGMA table_info(questions)').all().some(column=>column.name==='version'))db.exec('ALTER TABLE questions ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
if(!db.prepare('PRAGMA table_info(questions)').all().some(column=>column.name==='explanation_tl'))db.exec("ALTER TABLE questions ADD COLUMN explanation_tl TEXT NOT NULL DEFAULT ''");
if(!db.prepare('PRAGMA table_info(results)').all().some(column=>column.name==='client_attempt_id'))db.exec('ALTER TABLE results ADD COLUMN client_attempt_id TEXT');
if(!db.prepare('PRAGMA table_info(news)').all().some(column=>column.name==='topic'))db.exec("ALTER TABLE news ADD COLUMN topic TEXT NOT NULL DEFAULT 'General'");
if(!db.prepare('PRAGMA table_info(news)').all().some(column=>column.name==='video_url'))db.exec("ALTER TABLE news ADD COLUMN video_url TEXT NOT NULL DEFAULT ''");
if(!db.prepare('PRAGMA table_info(news)').all().some(column=>column.name==='slug'))db.exec('ALTER TABLE news ADD COLUMN slug TEXT');
if(!db.prepare('PRAGMA table_info(news)').all().some(column=>column.name==='published_at'))db.exec('ALTER TABLE news ADD COLUMN published_at TEXT');
for(const [name,definition] of [['player_one_score','INTEGER NOT NULL DEFAULT 0'],['player_two_score','INTEGER NOT NULL DEFAULT 0'],['player_one_xp','INTEGER NOT NULL DEFAULT 0'],['player_two_xp','INTEGER NOT NULL DEFAULT 0'],['current_round','INTEGER NOT NULL DEFAULT 1'],['round_started_at','INTEGER'],['round_ends_at','INTEGER']]){
 if(!db.prepare('PRAGMA table_info(pvp_matches)').all().some(column=>column.name===name))db.exec(`ALTER TABLE pvp_matches ADD COLUMN ${name} ${definition}`);
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS news_slug ON news(slug) WHERE slug IS NOT NULL');
db.exec('CREATE INDEX IF NOT EXISTS news_latest ON news(status,published_at,publication_date,id)');
db.exec('CREATE INDEX IF NOT EXISTS pvp_queue_joined ON pvp_queue(joined_at)');
function seedNewsBriefings(){for(const item of NEWS_BRIEFINGS){const existing=one('SELECT id FROM news WHERE slug=?',item.slug);if(existing){if(item.slug==='ransomware-lockouts')run('UPDATE news SET video_url=? WHERE id=? AND video_url=?',item.video_url,existing.id,'https://www.youtube.com/watch?v=x56I1ac2xuo');continue;}run('INSERT INTO news(title,description,content,source_name,source_url,image,publication_date,status,topic,video_url,slug) VALUES(?,?,?,?,?,?,?,?,?,?,?)',item.title,item.description,item.content,item.source_name,item.source_url,item.image||'',item.publication_date,'published',item.topic,item.video_url||'',item.slug);}}
function sqliteAccount(account){
 const user={id:account.localId,full_name:account.full_name,email:account.email,username:account.username,password_hash:account.password_hash,role:account.role||'user',status:account.status||'active',avatar_id:account.avatar_id||'civilian',language:account.language==='tl'?'tl':'en',created_at:account.created_at||new Date().toISOString()};
 run(`INSERT INTO users(id,full_name,email,username,password_hash,role,status,avatar_id,language,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET full_name=excluded.full_name,email=excluded.email,username=excluded.username,password_hash=excluded.password_hash,role=excluded.role,status=excluded.status,avatar_id=excluded.avatar_id,language=excluded.language`,user.id,user.full_name,user.email,user.username,user.password_hash,user.role,user.status,user.avatar_id,user.language,user.created_at);
 return user;
}
const mongoAccountFields=user=>({localId:user.id,full_name:user.full_name,email:user.email,username:user.username,password_hash:user.password_hash,role:user.role,status:user.status,avatar_id:user.avatar_id,language:user.language==='tl'?'tl':'en',created_at:user.created_at});
async function persistMongoAccount(userId){const user=one('SELECT id,full_name,email,username,password_hash,role,status,avatar_id,language,created_at FROM users WHERE id=?',userId);if(user)await saveAccount(mongoAccountFields(user));}
db.exec(`UPDATE questions SET api_key='db-'||id WHERE api_key IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS questions_api_key ON questions(api_key) WHERE api_key IS NOT NULL;
CREATE TRIGGER IF NOT EXISTS questions_api_key_insert AFTER INSERT ON questions WHEN NEW.api_key IS NULL BEGIN UPDATE questions SET api_key='db-'||NEW.id WHERE id=NEW.id; END;
CREATE TRIGGER IF NOT EXISTS questions_version_bump AFTER UPDATE OF question,a,b,c,d,correct,explanation ON questions BEGIN UPDATE questions SET version=OLD.version+1 WHERE id=NEW.id; END;
CREATE UNIQUE INDEX IF NOT EXISTS results_client_attempt_id ON results(client_attempt_id) WHERE client_attempt_id IS NOT NULL;`);
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS quizzes_course_level ON quizzes(course_level) WHERE course_level IS NOT NULL;
CREATE TABLE IF NOT EXISTS user_course_levels(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, course_level INTEGER NOT NULL, xp_awarded INTEGER NOT NULL, completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,course_level));`);
db.exec(`CREATE TABLE IF NOT EXISTS api_sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS api_sessions_expiry ON api_sessions(expires_at);
CREATE TRIGGER IF NOT EXISTS revoke_api_sessions_on_password_change AFTER UPDATE OF password_hash ON users BEGIN DELETE FROM api_sessions WHERE user_id=NEW.id; END;`);

const q = (sql, ...args) => db.prepare(sql).all(...args);
const one = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const XP_PER_CORRECT_ANSWER=10,XP_PER_LEVEL=COURSE_LEVEL_XP;
const speechRequestTimes=new Map();
const kokoroSpeechWorker=new KokoroSpeechWorker();
const mmsSpeechWorker=new MmsSpeechWorker();
process.once('exit',()=>kokoroSpeechWorker.stop());
process.once('exit',()=>mmsSpeechWorker.stop());
const newsFeedState={updatedAt:null,sources:[]};
function seedCourseLevels(){
 db.exec('BEGIN');
 try{
  for(const stage of COURSE_LEVELS){
   let quiz=one('SELECT id FROM quizzes WHERE course_level=?',stage.level);
   if(!quiz){
    run('INSERT INTO quizzes(title,description,status,course_level) VALUES(?,?,?,?)',`Level ${stage.level}: ${stage.title}`,stage.description,'published',stage.level);
    quiz=one('SELECT id FROM quizzes WHERE course_level=?',stage.level);
   }
   if(!one('SELECT id FROM questions WHERE quiz_id=? LIMIT 1',quiz.id)){
    for(const item of stage.questions)run('INSERT INTO questions(quiz_id,question,a,b,c,d,correct,explanation,category) VALUES(?,?,?,?,?,?,?,?,?)',quiz.id,item.question,item.a,item.b,item.c,item.d,item.correct,item.explanation,item.category);
   }
   q('SELECT id FROM questions WHERE quiz_id=? ORDER BY id LIMIT ?',quiz.id,stage.questions.length)
    .forEach((row,index)=>{
     const apiKey=`course-${stage.level}-${index+1}`;
     run('UPDATE questions SET api_key=? WHERE id=?',apiKey,row.id);
     const explanation=stage.questions[index]?.explanation;
     if(explanation)run('UPDATE questions SET explanation=? WHERE id=? AND version=1 AND explanation<>?',explanation,row.id,explanation);
     const explanationTl=stage.questions[index]?.explanation_tl;
     if(explanation&&explanationTl)run('UPDATE questions SET explanation_tl=? WHERE id=? AND explanation=? AND explanation_tl<>?',explanationTl,row.id,explanation,explanationTl);
    });
  }
  db.exec('COMMIT');
 }catch(error){
  db.exec('ROLLBACK');
  throw error;
 }
}
seedCourseLevels();
seedNewsBriefings();
async function refreshLatestCyberNews(){
 const result=await fetchLatestCyberNews();
 for(const failure of result.errors)console.warn(`News feed refresh failed for ${failure.source}:`,failure.error);
 if(!result.items.length){if(result.errors.length===0)console.warn('News feed refresh returned no stories.');return;}
 db.exec('BEGIN');
 try{
  for(const item of result.items){
   const existing=one('SELECT id FROM news WHERE slug=?',item.slug);
   if(existing)run('UPDATE news SET title=?,description=?,content=?,source_name=?,source_url=?,publication_date=?,published_at=?,topic=? WHERE id=?',item.title,item.description,item.content,item.source_name,item.source_url,item.publication_date,item.published_at,item.topic,existing.id);
   else run('INSERT INTO news(title,description,content,source_name,source_url,image,publication_date,status,topic,video_url,slug,published_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',item.title,item.description,item.content,item.source_name,item.source_url,item.image,item.publication_date,'published',item.topic,item.video_url,item.slug,item.published_at);
  }
  for(const source of result.sources){
   const urls=result.items.filter(item=>item.source_name===source).map(item=>item.source_url);
   if(urls.length)run(`DELETE FROM news WHERE source_name=? AND slug LIKE 'feed-%' AND source_url NOT IN (${urls.map(()=>'?').join(',')})`,source,...urls);
  }
  run("DELETE FROM news WHERE slug LIKE 'feed-%' AND publication_date < date('now','-90 days')");
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error;}
 newsFeedState.updatedAt=new Date().toISOString();
 newsFeedState.sources=result.sources;
 console.log(`Refreshed ${result.items.length} cybercrime headlines from ${result.sources.join(', ')}.`);
}
const ACHIEVEMENTS=[['first_quiz','First Steps','Complete your first quiz.','/achievement-first-steps.png'],['sharp_eye','Sharp Eye','Score 80% or higher on a quiz.','/achievement-sharp-eye.png'],['perfect_score','Perfect Signal','Get every answer right in a quiz.','/achievement-perfect-signal.png'],['five_quizzes','Practice Pro','Complete five quizzes.','/achievement-practice-pro.jpeg'],['three_topics','Knowledge Collector','Complete quizzes on three different topics.','/achievement-knowledge-collector.jpeg'],['level_five','Rising Star','Reach Level 5.','/achievement-rising-star.svg'],['ten_quizzes','Quiz Marathon','Complete ten quizzes.','/achievement-quiz-marathon.svg'],['five_topics','Topic Explorer','Complete quizzes in five different topics.','/achievement-topic-explorer.svg'],['steady_signal','Steady Signal','Average 80% or higher across five quizzes.','/achievement-steady-signal.svg'],['cyberwise_champion','CyberWise Champion','Earn 500 XP.','/achievement-cyberwise-champion.svg']];
async function learnerProgress(userId){
 const [results,completions,pvpXp,earnedRows]=await Promise.all([listQuizResults(userId),listCourseCompletions(userId),pvpExperience(userId),listAchievements(userId)]);
 const quizIds=[...new Set(results.map(result=>result.quizId))],quizzes=quizIds.length?q(`SELECT id,course_level FROM quizzes WHERE id IN (${quizIds.map(()=>'?').join(',')})`,...quizIds):[],quizLevels=new Map(quizzes.map(quiz=>[quiz.id,quiz.course_level]));
 const totals={attempts:results.length,correct:results.reduce((sum,result)=>sum+result.correct,0),questions:results.reduce((sum,result)=>sum+result.total,0),average:results.length?Math.round(results.reduce((sum,result)=>sum+result.percentage,0)/results.length):0,xp_correct:results.reduce((sum,result)=>sum+(quizLevels.get(result.quizId)==null?result.correct:0),0)};
 const courseXp=completions.reduce((sum,completion)=>sum+completion.xpAwarded,0),xp=totals.xp_correct*XP_PER_CORRECT_ANSWER+courseXp+pvpXp,level=Math.floor(xp/XP_PER_LEVEL)+1;
 return {...totals,pvpXp,xp,level,levelXp:xp%XP_PER_LEVEL,nextLevelXp:XP_PER_LEVEL-(xp%XP_PER_LEVEL),uniqueQuizzes:quizIds.length,earned:new Set(earnedRows.map(item=>item.achievementKey))};
}
async function courseProgress(userId){const completed=new Set((await listCourseCompletions(userId)).map(row=>row.courseLevel));let unlockedLevel=1;while(completed.has(unlockedLevel))unlockedLevel++;return {completed,unlockedLevel};}
async function awardAchievements(userId){
 const [p,results]=await Promise.all([learnerProgress(userId),listQuizResults(userId)]);
 const quizIds=[...new Set(results.map(result=>result.quizId))],categories=quizIds.length?q(`SELECT DISTINCT category FROM questions WHERE quiz_id IN (${quizIds.map(()=>'?').join(',')})`,...quizIds):[];
 const perfect=results.some(result=>result.total>0&&result.correct===result.total),sharp=results.some(result=>result.percentage>=80),checks=[['first_quiz',p.attempts>0],['sharp_eye',sharp],['perfect_score',perfect],['five_quizzes',p.attempts>=5],['three_topics',categories.length>=3],['level_five',p.level>=5],['ten_quizzes',p.attempts>=10],['five_topics',categories.length>=5],['steady_signal',p.attempts>=5&&(p.average||0)>=80],['cyberwise_champion',p.xp>=500]];
 await saveAchievements(userId,checks.filter(([,unlocked])=>unlocked).map(([key])=>key));
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hash = p => { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(p,salt,64).toString('hex')}`; };
if(process.env.CYBERWISE_ADMIN_EMAIL&&process.env.CYBERWISE_ADMIN_PASSWORD){const email=process.env.CYBERWISE_ADMIN_EMAIL.toLowerCase();if(!one('SELECT id FROM users WHERE email=?',email))run('INSERT INTO users(full_name,email,username,password_hash,role) VALUES(?,?,?,?,?)',process.env.CYBERWISE_ADMIN_NAME||'CyberWise Administrator',email,process.env.CYBERWISE_ADMIN_USERNAME||'admin',hash(process.env.CYBERWISE_ADMIN_PASSWORD),'admin');}
const verify = (p,h) => { try { const [s,v]=h.split(':'); const a=scryptSync(p,s,64), b=Buffer.from(v,'hex'); return a.length===b.length && timingSafeEqual(a,b); } catch { return false; } };
const sign = (id,lifetime=86400) => {const payload=`${id}.${Math.floor(Date.now()/1000)+lifetime}`;return `${payload}.${createHmac('sha256',SECRET).update(payload).digest('hex')}`;};
function currentUser(req){ const m=(req.headers.cookie||'').match(/(?:^|; )cw_session=([^;]+)/); if(!m)return null; try{const parts=decodeURIComponent(m[1]).split('.'),id=parts[0],exp=Number(parts[1]),mac=parts[2],payload=`${id}.${exp}`,expected=createHmac('sha256',SECRET).update(payload).digest('hex');if(!Number.isFinite(exp)||exp<Date.now()/1000||!timingSafeEqual(Buffer.from(mac||''),Buffer.from(expected)))return null;return one("SELECT id,full_name,email,username,role,status,avatar_id,language FROM users WHERE id=? AND status='active'",Number(id))||null;}catch{return null;} }
function sessionToken(req){ const m=(req.headers.cookie||'').match(/(?:^|; )cw_session=([^;]+)/);try{return m?decodeURIComponent(m[1]):''}catch{return ''} }
function page(title,body,user=null,flash=''){const nav=user?`<nav><a class="brand" href="${user.role==='admin'?'/admin':'/dashboard'}">CyberWise<span>.</span></a><div class="navlinks">${user.role==='admin'?'<a href="/admin">Overview</a><a href="/admin/scams">Scam library</a><a href="/admin/news">Cyber news</a><a href="/admin/quizzes">Quizzes</a><a href="/admin/users">Users</a><a href="/admin/reports">Reports</a>':'<a href="/scams">Scam awareness</a><a href="/news">Cyber news</a><a href="/quiz">Knowledge quiz</a>'}</div><span class="navuser">${esc(user.full_name)}</span><form method="post" action="/logout"><input type="hidden" name="csrf" value="${esc(user.csrf)}"><button class="linkbtn">Log out</button></form></nav>`:`<nav><a class="brand" href="/">CyberWise<span>.</span></a><div class="navlinks"><a href="/scams">Learn</a><a href="/news">News</a></div><a class="button small" href="/login">Sign in</a></nav>`;return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#081522"><title>${esc(title)} · CyberWise</title><link rel="stylesheet" href="/style.css"></head><body>${nav}<main>${flash?`<div class="flash">${esc(flash)}</div>`:''}${body}</main></body></html>`;}
function pageV2(title,body,user=null,flash=''){
 const authMode=['Sign in','Create account','Administrator setup','Registered','Administrator ready','Setup complete'].includes(title)&&body.includes('class="auth"');
 if(authMode){const isLogin=title==='Sign in',isRegister=title==='Create account',setup=title==='Administrator setup';const activeTab=isLogin?'login':'register';const icon=`<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M24 3 43 10v16c0 12-8 20-19 27C13 46 5 38 5 26V10L24 3Z" fill="none" stroke="currentColor" stroke-width="3"/><rect x="16" y="23" width="16" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M19 23v-5a5 5 0 0 1 10 0v5M24 29v3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`;const tabs=setup?'':`<div class="auth-tabs"><a class="${activeTab==='login'?'active':''}" href="/login">Sign in</a><a class="${activeTab==='register'?'active':''}" href="/register">Create account</a></div>`;const visual=`<section class="auth-story"><div class="auth-story-brand">${icon}<span><b>Cyber<span>Wise</span></b><small>LEARN · STAY ALERT · STAY SAFE</small></span></div><div class="auth-story-copy"><p class="eyebrow">CYBER SAFETY, BUILT FOR EVERY DAY</p><h1>Think before<br>you <em>click.</em></h1><p>Build the confidence to spot suspicious messages, protect your accounts, and make safer choices online.</p><div class="story-points"><span><i>01</i> Learn to spot common scams</span><span><i>02</i> Practice with quick challenges</span><span><i>03</i> Track your learning progress</span></div></div><div class="auth-illustration" aria-hidden="true"><div class="neon-orbit orbit-a"></div><div class="neon-orbit orbit-b"></div><div class="cyber-tower tower-a"></div><div class="cyber-tower tower-b"></div><div class="cyber-tower tower-c"></div><div class="glow-shield">${icon}</div><span class="spark spark-a"></span><span class="spark spark-b"></span><span class="spark spark-c"></span><div class="illustration-caption">PAUSE · CHECK · PROTECT</div></div><div class="auth-story-footer">CYBERWISE AWARENESS PLATFORM <span>●</span> BUILT FOR LEARNING</div></section>`; const panel=`<section class="auth-main"><div class="auth-mobile-brand">${icon}<b>Cyber<span>Wise</span></b></div><div class="auth-panel"><div class="auth-panel-brand">${icon}<div><b>Cyber<span>Wise</span></b><small>Cybersecurity awareness platform</small></div></div>${tabs}${flash?`<div class="flash">${esc(flash)}</div>`:''}${body}<aside class="auth-tip"><span class="tip-lock">◈</span><p><b>Stay alert, stay in control.</b><br>Always verify links and protect your personal information.</p></aside></div></section>`;return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f5f8ef"><title>${esc(title)} · CyberWise</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/cyberwise.css?v=challenge-menu-gamified-v1"></head><body class="auth-body"><div class="auth-shell">${visual}${panel}</div><script src="/auth.js?v=dashboard-refresh-v1" defer></script><script type="module" src="/language.js?v=language-v2"></script></body></html>`;}
 const logo=`<a class="brand" href="${user?(user.role==='admin'?'/admin':'/dashboard'):'/'}"><span class="brand-mark">C</span><span>CyberWise</span></a>`;
 const logout=`<form method="post" action="/logout"><input type="hidden" name="csrf" value="${esc(user?.csrf)}"><button class="linkbtn">Log out</button></form>`;
 const learnerHome=title==='Learning dashboard'&&user?.role==='user',pvpMatchMode=title==='PvP Match';
 const bottomNavPage=user?.role!=='admin'&&title!=='Start learning',activeSection=learnerHome?'home':title==='Challenge'?'pvp':title==='Profile & Settings'?'profile':title==='Learning Progress'?'progress':['Cybercrime news','News article','News'].includes(title)?'news':'';
const learnerBottomNav=`<nav class="dashboard-home-nav" aria-label="Dashboard navigation"><a href="/pvp" aria-label="Challenge" class="${activeSection==='pvp'?'is-active':''}" ${activeSection==='pvp'?'aria-current="page"':''}><img src="/menu-icon-challenge.webp" alt="" width="44" height="44"></a><a href="/news" aria-label="News" class="${activeSection==='news'?'is-active':''}" ${activeSection==='news'?'aria-current="page"':''}><img src="/menu-icon-news.webp" alt="" width="44" height="44"></a><a href="/dashboard" aria-label="Home" class="${activeSection==='home'?'is-active':''}" ${activeSection==='home'?'aria-current="page"':''}><img src="/menu-icon-home.webp" alt="" width="44" height="44"></a><a href="/progress" aria-label="Progress" class="${activeSection==='progress'?'is-active':''}" ${activeSection==='progress'?'aria-current="page"':''}><img src="/menu-icon-progress.webp" alt="" width="44" height="44"></a><a href="/profile" aria-label="Profile" class="${activeSection==='profile'?'is-active':''}" ${activeSection==='profile'?'aria-current="page"':''}><img src="/menu-icon-profile.webp" alt="" width="44" height="44"></a></nav>`;
 const nav=user?.role==='admin'?`<aside class="admin-sidebar">${logo}<p class="sidebar-label">WORKSPACE</p><a class="side-link" href="/admin">▦ <span>Overview</span></a><a class="side-link" href="/admin/scams">◈ <span>Scam library</span></a><a class="side-link" href="/admin/news">◷ <span>Cyber news</span></a><a class="side-link" href="/admin/quizzes">◇ <span>Quizzes</span></a><a class="side-link" href="/admin/users">♙ <span>Users</span></a><a class="side-link" href="/admin/reports">▤ <span>Reports</span></a><div class="sidebar-bottom"><span class="avatar">${esc(user.full_name.slice(0,1).toUpperCase())}</span><div class="sidebar-user"><b>${esc(user.full_name)}</b><small>Administrator</small></div>${logout}</div></aside>`:user?`<nav class="user-nav learner-nav ${title==='Learning dashboard'?'dashboard-nav':''}">${logo}<div class="navlinks"><a href="/pvp"><span aria-hidden="true">&#x2694;</span><small>Challenge</small></a><a class="home-center ${title==='Learning dashboard'?'is-active':''}" href="/dashboard"><span aria-hidden="true">&#x2302;</span><small>Home</small></a><a href="/news"><span aria-hidden="true">&#x25F7;</span><small>Cyber news</small></a></div><a class="nav-quiz" href="/pvp">Challenges </a><span class="navuser">${esc(user.full_name)}</span>${logout}</nav>`:`<nav class="public-nav">${logo}<div class="navlinks"><a href="/scams">Scam guides</a><a href="/news">Cyber news</a></div><a class="button small" href="/login">Sign in</a></nav>`;
 const admin=user?.role==='admin',userMember=user?.role==='user',bodyClass=admin?'admin-body':userMember?(pvpMatchMode?'member-body pvp-match-body':learnerHome?'member-body learner-body':'member-body'):'';
 const dashboardTopbar=`<header class="dashboard-topbar">${logo}<div class="dashboard-account-actions"><a class="nav-quiz" href="/pvp">Challenges </a><span class="navuser">${esc(user?.full_name||'')}</span>${logout}</div></header>`;
 const pageNav=pvpMatchMode||title==='Start learning'?'':bottomNavPage?learnerBottomNav:nav,appFrameClass=pvpMatchMode?'pvp-match-app':title==='Start learning'?'start-learning-page':admin?'admin-app':learnerHome?'learner-app':'';
 return `<!doctype html><html lang="${user?.language==='tl'?'tl-PH':'en'}" data-language="${user?(user.language==='tl'?'tl':'en'):''}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f5f8ef"><title>${esc(title)} · CyberWise</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/cyberwise.css?v=challenge-menu-v2"></head><body class="${bodyClass}">${pageNav}${title==='Start learning'?'<section class="start-learning-overlay"><p class="start-overlay-kicker">WELCOME TO CYBERWISE</p><h1>Learn about cybercrime</h1><p>Spot scams, understand online threats, and learn safer habits.</p><a href="/register">Start learning</a><a class="start-learning-account-login" href="/login">Already have an account? Log In</a></section>':''}<div class="app-frame ${appFrameClass}"><main>${flash?`<div class="flash">${esc(flash)}</div>`:''}${body}${body.includes('data-pvp-match')?'<script src="/pvp.js?v=challenge-menu-v3" defer></script>':''}${body.includes('class="quiz-form"')||body.includes('class="result"')?'<script src="/rive.js?v=rive-2.59" defer></script><script src="/quiz-coach.js?v=quiz-flow-v2" defer></script>':''}${body.includes('class="login-arrival"')||body.includes('class="dash-guardian"')?'<script src="/welcome.js?v=dashboard-refresh-v1" defer></script>':''}</main></div><script type="module" src="/language.js?v=language-v2"></script></body></html>`;
}
function layout(req,title,body,flash=''){let u=currentUser(req);if(u)u.csrf=tokenFor(req);return pageV2(title,body,u,flash)}
function tokenFor(req){return req._csrf ||= randomBytes(20).toString('hex');}
function form(req,action,fields,submit='Save',extra=''){return `<form method="post" action="${action}" class="form-card"><input type="hidden" name="csrf" value="${tokenFor(req)}">${fields}${extra}<button class="button" type="submit">${submit}</button></form>`}
const input=(name,label,value='',type='text',required=true)=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${required?'required':''}></label>`;
function authInput(name,label,type='text',value='',icon='•',autocomplete='',toggle=false){return `<label class="auth-field"><span class="field-label">${label}</span><span class="auth-control"><span class="field-icon" aria-hidden="true">${icon}</span><input name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(label)}" ${autocomplete?`autocomplete="${autocomplete}"`:''} required>${toggle?'<button type="button" class="toggle-password" data-toggle-password aria-label="Show password"><span aria-hidden="true">◉</span></button>':''}</span></label>`;}
function authForm(req,action,fields,submit='Continue securely'){return `<form method="post" action="${action}" class="auth-form"><input type="hidden" name="csrf" value="${tokenFor(req)}">${fields}<button class="auth-submit" type="submit">${submit}</button></form>`;}
function loginWelcome(){return `<div class="login-arrival" role="status" aria-live="polite"><div class="arrival-halo"></div><svg class="guardian-flight" viewBox="0 0 180 150" aria-hidden="true"><defs><linearGradient id="cape" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#43e4ff"/><stop offset="1" stop-color="#4168ff"/></linearGradient><linearGradient id="armor" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#a8d9ff"/></linearGradient></defs><path d="M71 82C44 92 30 115 8 119c18 8 42 6 60-4l18-16Z" fill="url(#cape)" stroke="#69e6ff" stroke-width="3"/><path d="M59 113 39 131l31-8 16-18M46 106 19 109l20-15" fill="none" stroke="#31d5ff" stroke-width="4" stroke-linecap="round"/><path d="M31 115 9 120m30-5-16 9" stroke="#7af3ff" stroke-width="3" stroke-linecap="round"/><path d="M68 88 53 74l10-19 16 18M113 84l19-12-4-19-19 18" fill="url(#armor)" stroke="#5cbfff" stroke-width="3" stroke-linejoin="round"/><path d="M76 87 68 112l17 13 22-6 11-28-14-13Z" fill="url(#armor)" stroke="#4dbdff" stroke-width="3"/><path d="m78 104 8 8 11-10" fill="none" stroke="#168aff" stroke-width="3" stroke-linecap="round"/><path d="m77 119-5 17 12-2 5-13m14-1 8 14 9-6-9-14" fill="url(#armor)" stroke="#55baff" stroke-width="3" stroke-linejoin="round"/><path d="M67 47c0-21 14-34 34-34s34 13 34 34v21c0 21-14 34-34 34S67 89 67 68Z" fill="url(#armor)" stroke="#57dfff" stroke-width="4"/><rect x="75" y="43" width="52" height="37" rx="15" fill="#091b49" stroke="#43bdff" stroke-width="3"/><circle cx="91" cy="59" r="4" fill="#33e5ff"/><circle cx="111" cy="59" r="4" fill="#33e5ff"/><path d="M94 69q7 7 14 0" fill="none" stroke="#43eaff" stroke-width="3" stroke-linecap="round"/><path d="M99 13V5m-6 3h12" stroke="#43eaff" stroke-width="3" stroke-linecap="round"/><circle cx="135" cy="82" r="3" fill="#a8f4ff"/><circle cx="60" cy="63" r="3" fill="#a8f4ff"/></svg><div class="arrival-message"><span class="arrival-kicker"><i></i> SECURE SESSION ACTIVE</span><b>Welcome to CyberWise</b><small>Getting your learning space ready…</small><div class="arrival-track"><i></i></div><button type="button" data-dismiss-arrival>Continue now</button></div></div>`;}
const area=(name,label,value='')=>`<label>${label}<textarea name="${name}" rows="5" required>${esc(value)}</textarea></label>`;
const select=(name,label,value,opts)=>`<label>${label}<select name="${name}">${opts.map(([v,t])=>`<option value="${v}" ${v===value?'selected':''}>${t}</option>`).join('')}</select></label>`;
function redirect(res,path){res.writeHead(303,{Location:path});res.end();}
function activity(uid,type,description){return saveLearnerActivity(uid,type,description);}
function guard(req,res,role){const u=currentUser(req);if(!u){redirect(res,'/login');return null}if(role&&u.role!==role){redirect(res,u.role==='admin'?'/admin':'/dashboard');return null}return u;}
function sendJson(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(JSON.stringify(data))}
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
async function makeQuizSpeechClip(userId,rawText,language,voiceoverKey){
 const text=typeof rawText==='string'?rawText.trim():'';
 if(!text||text.length>3000)throw new ApiError(400,'Speech text must be between 1 and 3000 characters.');
 if(voiceoverKey!==undefined&&!isValidTagalogVoiceoverKey(voiceoverKey))throw new ApiError(400,'Invalid Tagalog voiceover key.');
 if(voiceoverKey&&language!=='tl')throw new ApiError(400,'Saved Tagalog voiceovers require Tagalog as the selected language.');
 const now=Date.now(),recent=(speechRequestTimes.get(userId)||[]).filter(time=>now-time<60000);
 if(recent.length>=30)throw new ApiError(429,'Speech is temporarily rate-limited. Please wait a minute and try again.');
 recent.push(now);speechRequestTimes.set(userId,recent);
 if(language==='tl'){
  if(voiceoverKey){
   const recordedClip=readTagalogVoiceoverClip(voiceoverKey);
   if(!recordedClip)throw new ApiError(404,'The saved Tagalog voiceover is unavailable.');
   return recordedClip;
  }
  const serviceUrl=process.env.TAGALOG_TTS_SERVICE_URL?.trim();
  if(serviceUrl){
   const serviceToken=process.env.TAGALOG_TTS_SERVICE_TOKEN;
   if(!serviceToken)throw new ApiError(503,'The Filipino speech service is not configured.');
   try{return await requestTagalogTtsClip(serviceUrl,serviceToken,text);}
   catch(error){console.error('Remote Filipino speech generation failed:',error);throw new ApiError(502,'Filipino speech could not be generated. Use device speech or try again.');}
  }
  if(process.env.MMS_ENABLED!=='1')throw new ApiError(503,'Filipino speech is not configured. Use device speech or try again later.');
  try{
   const clip=await mmsSpeechWorker.generate(text);
   if(typeof clip.audio_base64!=='string'||!Array.isArray(clip.mouth_cues))throw new Error('MMS or Rhubarb returned incomplete speech data.');
   return clip;
  }catch(error){
   console.error('Meta MMS-TTS Filipino and Rhubarb speech generation failed:',error);
   throw new ApiError(502,'Filipino speech could not be generated. Use device speech or try again.');
  }
 }
 if(process.env.KOKORO_ENABLED==='1'){
  try{
   const clip=await kokoroSpeechWorker.generate(text);
   if(typeof clip.audio_base64!=='string'||!Array.isArray(clip.mouth_cues))throw new Error('Kokoro or Rhubarb returned incomplete speech data.');
   return clip;
  }catch(error){
   console.error('Kokoro and Rhubarb speech generation failed:',error);
   throw new ApiError(502,'Kokoro speech could not be generated. Try again or use browser speech.');
  }
 }
 if(!process.env.ELEVENLABS_API_KEY||!process.env.ELEVENLABS_VOICE_ID)throw new ApiError(503,'Speech is not configured. Enable Kokoro or configure ElevenLabs.');
 try{
  const providerResponse=await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(process.env.ELEVENLABS_VOICE_ID)}/with-timestamps?output_format=mp3_44100_128`,{method:'POST',headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({text,model_id:process.env.ELEVENLABS_MODEL_ID||'eleven_multilingual_v2'}),signal:AbortSignal.timeout(20000)});
  if(!providerResponse.ok)throw new ApiError(502,`ElevenLabs speech request failed with HTTP ${providerResponse.status}.`);
  const clip=await providerResponse.json();
  if(typeof clip.audio_base64!=='string'||!clip.alignment)throw new ApiError(502,'ElevenLabs returned audio without timing data.');
  return clip;
 }catch(error){
  if(error instanceof ApiError)throw error;
  console.error('ElevenLabs API speech request failed:',error);
  throw new ApiError(502,error.name==='TimeoutError'?'ElevenLabs speech timed out. Please try again.':'ElevenLabs speech is temporarily unavailable.');
 }
}
const API_SESSION_SECONDS=30*24*60*60;
const apiTokenHash=token=>createHash('sha256').update(token).digest('hex');
function createApiSession(userId,lifetime=API_SESSION_SECONDS){const token=randomBytes(32).toString('base64url'),expiresAt=Math.floor(Date.now()/1000)+lifetime;run('DELETE FROM api_sessions WHERE expires_at<=?',Math.floor(Date.now()/1000));run('INSERT INTO api_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)',apiTokenHash(token),userId,expiresAt);return {token,expiresAt};}
function apiUser(req){const match=/^Bearer\s+([A-Za-z0-9_-]+)$/.exec(req.headers.authorization||'');if(!match)return null;return one("SELECT u.id,u.full_name,u.email,u.username,u.role,u.status,u.avatar_id,u.language FROM api_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.status='active'",apiTokenHash(match[1]),Math.floor(Date.now()/1000))||null;}
function requireApiLearner(req){const user=apiUser(req);if(!user)throw new ApiError(401,'Sign in to continue.');if(user.role!=='user')throw new ApiError(403,'Administrator accounts use the admin website.');return user;}
function avatarImageFor(avatarId){const index=PROFILE_AVATARS.findIndex(([id])=>id===avatarId),civilianIndex=PROFILE_AVATARS.findIndex(([id])=>id==='civilian');return `/avatar-${String((index<0?civilianIndex:index)+1).padStart(2,'0')}.png`;}
function apiPublicUser(user){return {id:user.id,full_name:user.full_name,email:user.email,username:user.username,avatar_id:user.avatar_id,language:user.language==='tl'?'tl':'en',avatar_image:avatarImageFor(user.avatar_id)};}
async function apiProgress(userId){
 await awardAchievements(userId);
 const [p,course,recentResults]=await Promise.all([learnerProgress(userId),courseProgress(userId),listQuizResults(userId,{limit:20})]),quizIds=[...new Set(recentResults.map(result=>result.quizId))],quizzes=quizIds.length?q(`SELECT id,title,course_level FROM quizzes WHERE id IN (${quizIds.map(()=>'?').join(',')})`,...quizIds):[],quizById=new Map(quizzes.map(quiz=>[quiz.id,quiz]));
 const rank=['Digital Rookie','Signal Scout','Scam Spotter','Cyber Sleuth','Cyber Guardian','CyberWise Champion'][Math.min(5,Math.floor((p.level-1)/2))],nextRank=['Signal Scout','Scam Spotter','Cyber Sleuth','Cyber Guardian','CyberWise Champion'][Math.min(4,Math.floor((p.level-1)/2))];
 const recent=recentResults.map(result=>({id:result._id,quiz_id:result.quizId,title:quizById.get(result.quizId)?.title||'Quiz',total:result.total,correct:result.correct,percentage:result.percentage,completed_at:result.completedAt}));
 const achievements=ACHIEVEMENTS.map(([key,title,description,icon])=>({key,title,description,icon,earned:p.earned.has(key)}));
 return {summary:{xp:p.xp,level:p.level,levelXp:p.levelXp,nextLevelXp:p.nextLevelXp,rank,nextRank,attempts:p.attempts,correct:p.correct,questions:p.questions,average:p.average||0,uniqueQuizzes:p.uniqueQuizzes},course:{completedLevels:[...course.completed].sort((a,b)=>a-b),unlockedLevel:course.unlockedLevel,totalLevels:COURSE_LEVELS.length,passPercentage:COURSE_PASS_PERCENTAGE,xpPerLevel:COURSE_LEVEL_XP,xpPerCorrectAnswer:XP_PER_CORRECT_ANSWER,xpPerProfileLevel:XP_PER_LEVEL},recent,achievements};
}
async function apiJsonBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw new ApiError(415,'Send JSON data.');
 let raw='',size=0;for await(const chunk of req){size+=chunk.length;if(size>1e6)throw new ApiError(413,'Request is too large.');raw+=chunk.toString('utf8');}
 try{const value=JSON.parse(raw||'{}');if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value;}catch{throw new ApiError(400,'Request body must be a JSON object.');}
}
async function apiQuiz(id,userId,includeAnswers=false){
 const quiz=one("SELECT id,title,description,course_level FROM quizzes WHERE id=? AND status='published'",id);if(!quiz)throw new ApiError(404,'Quiz not found.');
 if(quiz.course_level&&userId&&(await courseProgress(userId)).unlockedLevel<quiz.course_level)throw new ApiError(403,'Complete the previous course level first.');
 const questions=q(`SELECT id,api_key,version,question,a,b,c,d${includeAnswers?',correct,explanation,explanation_tl':''},category FROM questions WHERE quiz_id=? ORDER BY id`,id);if(!questions.length)throw new ApiError(404,'Quiz has no available questions.');
 return {quiz,questions};
}
const PVP_QUESTION_COUNT=5,PVP_ROUND_SECONDS=15,PVP_CORRECT_XP=10,PVP_WIN_XP=20,PVP_QUEUE_TTL_MS=120000;
run("UPDATE pvp_matches SET status='cancelled',completed_at=CURRENT_TIMESTAMP WHERE status='pending' AND (SELECT count(*) FROM pvp_match_questions WHERE match_id=pvp_matches.id)<>?",PVP_QUESTION_COUNT);
function activePvpMatch(userId){return one("SELECT * FROM pvp_matches WHERE status='pending' AND (player_one_id=? OR player_two_id=?) ORDER BY id DESC LIMIT 1",userId,userId);}
function pvpQuestionCount(){return one("SELECT count(*) n FROM questions q JOIN quizzes z ON z.id=q.quiz_id WHERE z.status='published' AND z.course_level IS NOT NULL").n;}
async function persistPvpMatchResult(match){
 const playerOne=one('SELECT username FROM users WHERE id=?',match.player_one_id),playerTwo=one('SELECT username FROM users WHERE id=?',match.player_two_id);
 const playerIds=[match.player_one_id,match.player_two_id].sort((a,b)=>a-b);
 await savePvpMatchResult({localMatchId:`${match.id}:${playerIds.join(':')}`,status:match.status,winnerId:match.winner_id||null,completedAt:new Date(match.completed_at||Date.now()),players:[
  {userId:match.player_one_id,username:playerOne?.username||'Learner',score:match.player_one_score,xp:match.player_one_xp,won:match.winner_id===match.player_one_id},
  {userId:match.player_two_id,username:playerTwo?.username||'Learner',score:match.player_two_score,xp:match.player_two_xp,won:match.winner_id===match.player_two_id},
 ]});
}
async function advancePvpMatch(matchId,now=Date.now()){
 let match=one('SELECT * FROM pvp_matches WHERE id=?',matchId);
 while(match?.status==='pending'){
  if(now<match.round_ends_at)break;
  const nextStartedAt=match.round_ends_at;
  if(match.current_round>=PVP_QUESTION_COUNT){
   const winnerId=match.player_one_score===match.player_two_score?null:match.player_one_score>match.player_two_score?match.player_one_id:match.player_two_id;
   const playerOneXp=match.player_one_score*PVP_CORRECT_XP+(winnerId===match.player_one_id?PVP_WIN_XP:0),playerTwoXp=match.player_two_score*PVP_CORRECT_XP+(winnerId===match.player_two_id?PVP_WIN_XP:0);
   db.exec('BEGIN');
   try{run("UPDATE pvp_matches SET status=?,winner_id=?,player_one_xp=?,player_two_xp=?,completed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",winnerId?'completed':'draw',winnerId,playerOneXp,playerTwoXp,matchId);db.exec('COMMIT');}
   catch(error){db.exec('ROLLBACK');throw error;}
   match=one('SELECT * FROM pvp_matches WHERE id=?',matchId);
   await persistPvpMatchResult(match);
   await Promise.all([
    activity(match.player_one_id,'pvp',winnerId===match.player_one_id?'Won a PvP match':winnerId?'Completed a PvP match':'Drew a PvP match'),
    activity(match.player_two_id,'pvp',winnerId===match.player_two_id?'Won a PvP match':winnerId?'Completed a PvP match':'Drew a PvP match'),
    awardAchievements(match.player_one_id),awardAchievements(match.player_two_id),
   ]);
   break;
  }
  const nextRound=match.current_round+1;
  run('UPDATE pvp_matches SET current_round=?,round_started_at=?,round_ends_at=? WHERE id=? AND status=?',nextRound,nextStartedAt,nextStartedAt+PVP_ROUND_SECONDS*1000,matchId,'pending');
  match=one('SELECT * FROM pvp_matches WHERE id=?',matchId);
 }
 return match;
}
async function matchPvpPlayers(userId){
 const active=activePvpMatch(userId);
 return active?await advancePvpMatch(active.id):null;
}
async function settleExpiredPvpMatches(){
 const expired=q("SELECT id FROM pvp_matches WHERE status='pending' AND round_ends_at<=?",Date.now());
 for(const match of expired)await advancePvpMatch(match.id);
}
async function publicPvpMatch(matchId,user){
 const existing=one('SELECT * FROM pvp_matches WHERE id=? AND (player_one_id=? OR player_two_id=?)',matchId,user.id,user.id);
 if(!existing)throw new ApiError(404,'PvP match not found.');
 const match=await advancePvpMatch(matchId),playerOne=match.player_one_id===user.id,opponentId=playerOne?match.player_two_id:match.player_one_id,opponent=one('SELECT username FROM users WHERE id=?',opponentId),score=playerOne?match.player_one_score:match.player_two_score,opponentScore=playerOne?match.player_two_score:match.player_one_score,playerXp=playerOne?match.player_one_xp:match.player_two_xp,opponentXp=playerOne?match.player_two_xp:match.player_one_xp;
 let question=null,myAnswer=null,opponentAnswer=null,roundResult=null;
 if(match.status==='pending'){
  const stored=one('SELECT question_key,question,a,b,c,d,category FROM pvp_match_questions WHERE match_id=? AND question_number=?',match.id,match.current_round);
  if(stored){
   const translated=courseQuestionByKey.get(stored.question_key),useTagalog=user.language==='tl'&&translated?.question_tl;
   question={number:match.current_round,total:PVP_QUESTION_COUNT,text:useTagalog?translated.question_tl:stored.question,choices:useTagalog?translated.choices_tl:{A:stored.a,B:stored.b,C:stored.c,D:stored.d},category:stored.category};
   myAnswer=one('SELECT answer,is_correct FROM pvp_match_answers WHERE match_id=? AND question_number=? AND user_id=?',match.id,match.current_round,user.id);
   opponentAnswer=one('SELECT answer,is_correct FROM pvp_match_answers WHERE match_id=? AND question_number=? AND user_id=?',match.id,match.current_round,opponentId);
  }
 }
 const visibleScore=score-(myAnswer?.is_correct?1:0),visibleOpponentScore=opponentScore-(opponentAnswer?.is_correct?1:0);
 const closedRound=match.status==='completed'||match.status==='draw'?match.current_round:match.current_round-1;
 if(closedRound>0){
  const stored=one('SELECT question_key,question,a,b,c,d,correct,category FROM pvp_match_questions WHERE match_id=? AND question_number=?',match.id,closedRound);
  if(stored){
   const translated=courseQuestionByKey.get(stored.question_key),choices=user.language==='tl'&&translated?.question_tl?translated.choices_tl:{A:stored.a,B:stored.b,C:stored.c,D:stored.d};
   const playerAnswer=one('SELECT answer,is_correct FROM pvp_match_answers WHERE match_id=? AND question_number=? AND user_id=?',match.id,closedRound,user.id);
   const opponentAnswer=one('SELECT answer,is_correct FROM pvp_match_answers WHERE match_id=? AND question_number=? AND user_id=?',match.id,closedRound,opponentId);
   roundResult={number:closedRound,question:user.language==='tl'&&translated?.question_tl?translated.question_tl:stored.question,choices,correct_answer:stored.correct,correct_text:choices[stored.correct],player:{answer:playerAnswer?.answer||null,correct:Boolean(playerAnswer?.is_correct)},opponent:{answer:opponentAnswer?.answer||null,correct:Boolean(opponentAnswer?.is_correct)}};
  }
 }
 return {match_id:match.id,status:match.status,round:match.current_round,total_rounds:PVP_QUESTION_COUNT,round_started_at:match.round_started_at,round_ends_at:match.round_ends_at,player:{username:user.username,score:visibleScore,xp_earned:match.status==='pending'?visibleScore*PVP_CORRECT_XP:playerXp||score*PVP_CORRECT_XP,answered:Boolean(myAnswer),answer:myAnswer?.answer||null},opponent:{username:opponent.username,score:visibleOpponentScore,xp_earned:match.status==='pending'?visibleOpponentScore*PVP_CORRECT_XP:opponentXp||opponentScore*PVP_CORRECT_XP,answered:Boolean(opponentAnswer)},winner_id:match.winner_id,won:match.winner_id===user.id,question,round_result:roundResult};
}
function beginPvpMatch(playerOneId,playerTwoId){
 const questions=q("SELECT questions.api_key,questions.question,questions.a,questions.b,questions.c,questions.d,questions.correct,questions.category FROM questions JOIN quizzes ON quizzes.id=questions.quiz_id WHERE quizzes.status='published' AND quizzes.course_level IS NOT NULL ORDER BY random() LIMIT ?",PVP_QUESTION_COUNT);
 if(questions.length<PVP_QUESTION_COUNT)throw new ApiError(503,'PvP needs at least five published course questions.');
 const now=Date.now();
 db.exec('BEGIN');
 try{
  const inserted=run("INSERT INTO pvp_matches(player_one_id,player_two_id,status,current_round,round_started_at,round_ends_at) VALUES(?,?,'pending',1,?,?)",playerOneId,playerTwoId,now,now+PVP_ROUND_SECONDS*1000);
  const matchId=Number(inserted.lastInsertRowid);
  for(const [index,question] of questions.entries())run('INSERT INTO pvp_match_questions(match_id,question_number,question_key,question,a,b,c,d,correct,category) VALUES(?,?,?,?,?,?,?,?,?,?)',matchId,index+1,question.api_key,question.question,question.a,question.b,question.c,question.d,question.correct,question.category);
  run('DELETE FROM pvp_queue WHERE user_id IN (?,?)',playerOneId,playerTwoId);
  db.exec('COMMIT');
  return matchId;
 }catch(error){db.exec('ROLLBACK');throw error;}
}
async function pvpQueueState(user){
 const match=await matchPvpPlayers(user.id);
 if(match)return {state:'matched',match:await publicPvpMatch(match.id,user)};
 const queued=one('SELECT joined_at FROM pvp_queue WHERE user_id=?',user.id);
 if(!queued)return {state:'idle'};
 if(Date.now()-queued.joined_at>PVP_QUEUE_TTL_MS){run('DELETE FROM pvp_queue WHERE user_id=?',user.id);return {state:'idle'};}
 return {state:'waiting',joined_at:queued.joined_at};
}
async function joinPvpQueue(user){
 run('DELETE FROM pvp_queue WHERE joined_at<?',Date.now()-PVP_QUEUE_TTL_MS);
 const active=await matchPvpPlayers(user.id);
 if(active)return {state:'matched',match:await publicPvpMatch(active.id,user)};
 if(pvpQuestionCount()<PVP_QUESTION_COUNT)throw new ApiError(503,'PvP needs at least five published course questions.');
 const queued=one('SELECT joined_at FROM pvp_queue WHERE user_id=?',user.id);
 if(queued)return {state:'waiting',joined_at:queued.joined_at};
 const opponent=one("SELECT queue.user_id FROM pvp_queue queue JOIN users u ON u.id=queue.user_id WHERE queue.user_id<>? AND queue.joined_at>=? AND u.role='user' AND u.status='active' AND NOT EXISTS(SELECT 1 FROM pvp_matches m WHERE m.status='pending' AND (m.player_one_id=queue.user_id OR m.player_two_id=queue.user_id)) ORDER BY random() LIMIT 1",user.id,Date.now()-PVP_QUEUE_TTL_MS);
 if(!opponent){const joinedAt=Date.now();run('INSERT INTO pvp_queue(user_id,joined_at) VALUES(?,?)',user.id,joinedAt);return {state:'waiting',joined_at:joinedAt};}
 const matchId=beginPvpMatch(opponent.user_id,user.id);
 return {state:'matched',match:await publicPvpMatch(matchId,user)};
}
async function recordApiQuizResult(user,quiz,questions,answers,clientAttemptId=null){
 if(clientAttemptId){const existing=await findQuizResultByAttempt(clientAttemptId);if(existing){if(existing.userId!==user.id||existing.quizId!==quiz.id)throw new ApiError(409,'Attempt ID is already associated with another submission.');const progress=await apiProgress(user.id);return {quiz:{id:quiz.id,title:quiz.title,course_level:quiz.course_level},total:existing.total,correct:existing.correct,percentage:existing.percentage,xp_earned:0,level_cleared:Boolean(quiz.course_level&&existing.percentage>=COURSE_PASS_PERCENTAGE),newly_completed:false,unlocked_level:progress.course.unlockedLevel,total_levels:COURSE_LEVELS.length,pass_percentage:COURSE_PASS_PERCENTAGE,avatar_unlocks:[],review:[]};}}
 const previousLevel=(await learnerProgress(user.id)).level;
 const correct=questions.filter(question=>answers[question.api_key]===question.correct).length,percentage=Math.round(correct/questions.length*100);let xpEarned=quiz.course_level?0:correct*XP_PER_CORRECT_ANSWER,newlyCompleted=false;
 const saved=await createQuizResult({userId:user.id,quizId:quiz.id,total:questions.length,correct,percentage,...(clientAttemptId?{clientAttemptId}:{})});
 if(!saved&&clientAttemptId)return recordApiQuizResult(user,quiz,questions,answers,clientAttemptId);
 if(quiz.course_level&&percentage>=COURSE_PASS_PERCENTAGE){newlyCompleted=await saveCourseCompletion(user.id,quiz.course_level,COURSE_LEVEL_XP);xpEarned=newlyCompleted?COURSE_LEVEL_XP:0;}
 await activity(user.id,'quiz',`Completed ${quiz.title}: ${correct}/${questions.length}`);await awardAchievements(user.id);const progress=await apiProgress(user.id),avatarUnlocks=PROFILE_AVATARS.filter(([, ,requiredLevel])=>requiredLevel>previousLevel&&requiredLevel<=progress.summary.level).map(([,name])=>name);
 const review=questions.map(question=>{const selected=answers[question.api_key],answer=question[selected?.toLowerCase()],localized=courseQuestionByKey.get(question.api_key),useTagalog=user.language==='tl'&&localized?.question_tl,choices=useTagalog?localized.choices_tl:null;return {question_id:question.id,question_key:question.api_key,question:useTagalog?localized.question_tl:question.question,selected,selected_text:useTagalog&&selected?choices[selected]:answer,correct_answer:question.correct,correct_text:useTagalog?choices[question.correct]:question[question.correct.toLowerCase()],is_correct:selected===question.correct,explanation:user.language==='tl'&&question.explanation_tl?question.explanation_tl:question.explanation||'Review the question and look for the evidence that supports the best answer.'};});
 return {quiz:{id:quiz.id,title:quiz.title,course_level:quiz.course_level},total:questions.length,correct,percentage,xp_earned:xpEarned,level_cleared:Boolean(quiz.course_level&&percentage>=COURSE_PASS_PERCENTAGE),newly_completed:newlyCompleted,unlocked_level:progress.course.unlockedLevel,total_levels:COURSE_LEVELS.length,pass_percentage:COURSE_PASS_PERCENTAGE,avatar_unlocks:avatarUnlocks,review};
}
async function handleApiRequest(req,res,url){
 const {pathname:path}=url,method=req.method;
 let data={};if(['POST','PUT','PATCH'].includes(method))data=await apiJsonBody(req);
 if(path==='/api/v1/internal/tts/tagalog'&&method==='POST'){
  if(process.env.TAGALOG_TTS_SERVICE_ENABLED!=='1')throw new ApiError(404,'API route not found.');
  const serviceToken=process.env.TAGALOG_TTS_SERVICE_TOKEN;
  if(!serviceToken||serviceToken.length<32)throw new ApiError(503,'The Filipino speech service is not configured.');
  if(!isValidTtsServiceAuthorization(req.headers.authorization,serviceToken))throw new ApiError(401,'Invalid service authorization.');
  const text=typeof data.text==='string'?data.text.trim():'';
  if(!text||text.length>3000)throw new ApiError(400,'Speech text must be between 1 and 3000 characters.');
  const now=Date.now(),recent=(speechRequestTimes.get('tagalog-tts-service')||[]).filter(time=>now-time<60000);
  if(recent.length>=120)throw new ApiError(429,'Filipino speech service is temporarily rate-limited.');
  recent.push(now);speechRequestTimes.set('tagalog-tts-service',recent);
  if(process.env.MMS_ENABLED!=='1')throw new ApiError(503,'Filipino speech is not configured.');
  try{
   const clip=await mmsSpeechWorker.generate(text);
   if(typeof clip.audio_base64!=='string'||!Array.isArray(clip.mouth_cues))throw new Error('MMS or Rhubarb returned incomplete speech data.');
   sendJson(res,200,clip);
  }catch(error){console.error('Remote MMS-TTS Filipino speech generation failed:',error);throw new ApiError(502,'Filipino speech could not be generated.');}
  return;
 }
 if(path==='/api/v1/auth/register'&&method==='POST'){
  const fullName=typeof data.full_name==='string'?data.full_name.trim():'',email=typeof data.email==='string'?data.email.trim().toLowerCase():'',username=typeof data.username==='string'?data.username.trim():'',password=typeof data.password==='string'?data.password:'',confirm=typeof data.confirm==='string'?data.confirm:'';
  if(fullName.length<2||fullName.length>80||!/^\S+@\S+\.\S+$/.test(email)||!/^[A-Za-z0-9_.-]{3,24}$/.test(username)||password.length<10||password!==confirm)throw new ApiError(400,'Enter a valid name, email, and username, and use matching passwords of at least 10 characters.');

const created=await createAccount({full_name:fullName,email,username,password_hash:hash(password),role:'user',status:'active',avatar_id:'civilian',created_at:new Date().toISOString()});if(created.conflict)throw new ApiError(409,'That email or username is already registered.');const user=sqliteAccount(created.account);
  await activity(user.id,'register','Created a learner account');const session=createApiSession(user.id);sendJson(res,201,{token:session.token,expires_at:session.expiresAt,user:apiPublicUser(user)});return;
 }
 if(path==='/api/v1/auth/login'&&method==='POST'){
  const identity=typeof data.identity==='string'?data.identity.trim():'',password=typeof data.password==='string'?data.password:'',account=await findAccount(identity),user=account?sqliteAccount(account):null;
  if(!user||user.status!=='active'||!verify(password,user.password_hash))throw new ApiError(401,'Invalid email, username, or password.');
  if(user.role!=='user')throw new ApiError(403,'Administrator accounts use the admin website.');
  const session=createApiSession(user.id);await activity(user.id,'login','Signed in from the Android app');sendJson(res,200,{token:session.token,expires_at:session.expiresAt,user:apiPublicUser(user)});return;
 }
 if(path==='/api/v1/auth/web-session'&&method==='GET'){
  const user=apiUser(req),secure=process.env.NODE_ENV==='production'?'; Secure':'',returnTo=url.searchParams.get('return_to')==='/pvp'?'/pvp':'/dashboard';
  if(!user||user.role!=='user'){
   res.writeHead(303,{'Location':'/login?app-auth=expired','Cache-Control':'no-store','Set-Cookie':['cw_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'+secure,'cw_csrf=; SameSite=Lax; Path=/; Max-Age=0'+secure]});res.end();return;
  }
  const csrf=randomBytes(20).toString('hex'),maxAge=API_SESSION_SECONDS;
  res.writeHead(303,{'Location':returnTo,'Cache-Control':'no-store','Set-Cookie':[`cw_csrf=${csrf}; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`,`cw_session=${encodeURIComponent(sign(user.id,maxAge))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`]});res.end();return;
 }
 if(path==='/api/v1/auth/demo'&&method==='POST'){
  let user=one("SELECT * FROM users WHERE email='demo-learner@cyberwise.local'");if(!user){run("INSERT INTO users(full_name,email,username,password_hash,role,status) VALUES('Demo Learner','demo-learner@cyberwise.local','demo_learner',?,'user','active')",hash(randomBytes(32).toString('hex')));user=one("SELECT * FROM users WHERE email='demo-learner@cyberwise.local'");}
  if(!user||user.role!=='user'||user.status!=='active')throw new ApiError(403,'Demo access is currently unavailable.');
  const session=createApiSession(user.id);await activity(user.id,'login','Started demo learner session from the Android app');sendJson(res,200,{token:session.token,expires_at:session.expiresAt,user:apiPublicUser(user)});return;
 }
 if(path==='/api/v1/auth/logout'&&method==='POST'){const user=requireApiLearner(req),token=/^Bearer\s+([A-Za-z0-9_-]+)$/.exec(req.headers.authorization||'')[1];run('DELETE FROM api_sessions WHERE token_hash=?',apiTokenHash(token));await activity(user.id,'logout','Signed out from the Android app');sendJson(res,200,{ok:true});return;}
 if(path.startsWith('/api/v1/auth/'))throw new ApiError(404,'API route not found.');
 if(path==='/api/v1/scams'&&method==='GET'){const selected=url.searchParams.get('category')||'',categories=q("SELECT category,count(*) count FROM scams WHERE status='published' GROUP BY category ORDER BY category"),total=one("SELECT count(*) n FROM scams WHERE status='published'").n,items=selected?q("SELECT id,title,category,description,warning_signs,prevention_tips FROM scams WHERE status='published' AND category=? ORDER BY title",selected):q("SELECT id,title,category,description,warning_signs,prevention_tips FROM scams WHERE status='published' ORDER BY category,title");sendJson(res,200,{items,categories,total,selected});return;}
 let match=path.match(/^\/api\/v1\/scams\/(\d+)$/);if(match&&method==='GET'){const item=one("SELECT id,title,category,description,warning_signs,prevention_tips FROM scams WHERE id=? AND status='published'",Number(match[1]));if(!item)throw new ApiError(404,'Scam guide not found.');sendJson(res,200,{item});return;}
 if(path==='/api/v1/news/topics'&&method==='GET'){sendJson(res,200,{topics:q("SELECT topic,count(*) count FROM news WHERE status='published' GROUP BY topic ORDER BY topic")});return;}
 if(path==='/api/v1/news'&&method==='GET'){const topic=url.searchParams.get('topic')||'';const items=topic?q("SELECT id,slug,title,description,content,topic,source_name,source_url,image,video_url,publication_date,published_at FROM news WHERE status='published' AND topic=? ORDER BY coalesce(published_at,publication_date) DESC,id DESC",topic):q("SELECT id,slug,title,description,content,topic,source_name,source_url,image,video_url,publication_date,published_at FROM news WHERE status='published' ORDER BY coalesce(published_at,publication_date) DESC,id DESC");sendJson(res,200,{items:items.map(newsApiItem),topics:q("SELECT topic,count(*) count FROM news WHERE status='published' GROUP BY topic ORDER BY topic"),news_feed:{updated_at:newsFeedState.updatedAt,sources:newsFeedState.sources},offline_ready:true});return;}
 match=path.match(/^\/api\/v1\/news\/(\d+)$/);if(match&&method==='GET'){const item=one("SELECT id,slug,title,description,content,topic,source_name,source_url,image,video_url,publication_date FROM news WHERE id=? AND status='published'",Number(match[1]));if(!item)throw new ApiError(404,'News article not found.');sendJson(res,200,{item:newsApiItem(item)});return;}

 const user=requireApiLearner(req);
 if(path==='/api/v1/translations'&&method==='POST'){
  if(user.language!=='tl'){sendJson(res,200,{translations:data.texts||[]});return;}
 if(!Array.isArray(data.texts)||data.texts.length>250||data.texts.some(text=>typeof text!=='string'||text.length>12000)||data.texts.reduce((total,text)=>total+text.length,0)>25000)throw new ApiError(400,'Provide up to 250 text strings and 25,000 total characters for translation.');
 try{sendJson(res,200,{translations:await translateBatchToTagalog(data.texts,{excludedValues:[user.full_name,user.email,user.username]})});}catch(error){console.error('Google Tagalog translation failed:',error.message);throw new ApiError(503,'Tagalog translation is unavailable. Check the translation API configuration and try again.');}
  return;
 }
 if(path==='/api/v1/me'&&method==='GET'){sendJson(res,200,{user:apiPublicUser(user)});return;}
 if(path==='/api/v1/dashboard'&&method==='GET'){
  const progress=await apiProgress(user.id),last=progress.recent[0]||null,counts={guides:one("SELECT count(*) n FROM scams WHERE status='published'").n,news:one("SELECT count(*) n FROM news WHERE status='published'").n,quizzes:one("SELECT count(*) n FROM quizzes z WHERE z.status='published' AND EXISTS(SELECT 1 FROM questions q WHERE q.quiz_id=z.id)").n};
  sendJson(res,200,{user:apiPublicUser(user),progress:progress.summary,course:progress.course,lastResult:last,counts});return;
 }
 if(path==='/api/v1/courses'&&method==='GET'){
  const progress=await courseProgress(user.id),levels=q("SELECT z.id,z.title,z.description,z.course_level,count(questions.id) question_count FROM quizzes z LEFT JOIN questions ON questions.quiz_id=z.id WHERE z.status='published' AND z.course_level IS NOT NULL GROUP BY z.id ORDER BY z.course_level").map(item=>({...item,completed:progress.completed.has(item.course_level),unlocked:item.course_level<=progress.unlockedLevel}));
  const practice=q("SELECT z.id,z.title,z.description,count(questions.id) question_count FROM quizzes z JOIN questions ON questions.quiz_id=z.id WHERE z.status='published' AND z.course_level IS NULL GROUP BY z.id ORDER BY z.id");
  sendJson(res,200,{levels,practice,completedLevels:[...progress.completed],unlockedLevel:progress.unlockedLevel,totalLevels:COURSE_LEVELS.length,passPercentage:COURSE_PASS_PERCENTAGE,xpPerLevel:COURSE_LEVEL_XP});return;
 }
 match=path.match(/^\/api\/v1\/quizzes\/(\d+)$/);if(match&&method==='GET'){const {quiz,questions}=await apiQuiz(Number(match[1]),user.id);sendJson(res,200,{quiz,passPercentage:COURSE_PASS_PERCENTAGE,questions:questions.map(({id,api_key,version,question,a,b,c,d,category})=>{const courseQuestion=courseQuestionByKey.get(api_key);const useTagalog=user.language==='tl'&&courseQuestion?.question_tl;return {id,question_key:api_key,question_version:version,question:useTagalog?courseQuestion.question_tl:question,choices:useTagalog?courseQuestion.choices_tl:{A:a,B:b,C:c,D:d},category};})});return;}
 match=path.match(/^\/api\/v1\/quizzes\/(\d+)\/answer-check$/);if(match&&method==='POST'){
  const questionId=Number(data.question_id),answer=data.answer;
  if(!Number.isSafeInteger(questionId)||!['A','B','C','D'].includes(answer))throw new ApiError(400,'Choose a valid answer before continuing.');
  const {questions}=await apiQuiz(Number(match[1]),user.id,true),question=questions.find(item=>item.id===questionId);
  if(!question)throw new ApiError(404,'That quiz question is no longer available.');
  sendJson(res,200,{isCorrect:answer===question.correct,correctAnswer:`${question.correct}. ${question[question.correct.toLowerCase()]}`,explanation:question.explanation||'Review the question and look for the evidence that supports the best answer.',explanation_tl:question.explanation_tl||'',tagalog_voiceover_key:question.api_key,tagalog_correct_voiceovers:answer===question.correct&&user.language==='tl'&&/^course-\d+-\d+$/.test(question.api_key||'')?TAGALOG_CORRECT_VOICEOVERS:[]});return;
 }
 if(path==='/api/v1/quiz/speech'&&method==='POST'){
  sendJson(res,200,await makeQuizSpeechClip(user.id,data.text,user.language,data.voiceover_key));
  return;
 }
 match=path.match(/^\/api\/v1\/quizzes\/(\d+)\/submit$/);if(match&&method==='POST'){
  const id=Number(match[1]),{quiz,questions}=await apiQuiz(id,user.id,true),answers=data.answers;
  if(!answers||typeof answers!=='object'||Array.isArray(answers)||questions.some(question=>!['A','B','C','D'].includes(answers[String(question.id)])))throw new ApiError(400,'Answer every question before submitting.');
  const clientAttemptId=data.client_attempt_id===undefined?null:data.client_attempt_id;
  if(clientAttemptId!==null&&(typeof clientAttemptId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientAttemptId)))throw new ApiError(400,'Attempt ID must be a UUID.');
  const keyedAnswers=Object.fromEntries(questions.map(question=>[question.api_key,answers[String(question.id)]]));sendJson(res,200,await recordApiQuizResult(user,quiz,questions,keyedAnswers,clientAttemptId));return;
 }
 if(path==='/api/v1/sync/attempts'&&method==='POST'){
  if(!Array.isArray(data.attempts)||data.attempts.length>50)throw new ApiError(400,'Provide up to 50 quiz attempts to sync.');
  const outcomes=await Promise.all(data.attempts.map(async attempt=>{
   const attemptId=attempt&&typeof attempt.client_attempt_id==='string'?attempt.client_attempt_id:'';
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId))return {client_attempt_id:attemptId,status:'rejected',message:'Attempt ID must be a UUID.'};
   const existing=await findQuizResultByAttempt(attemptId);
   if(existing){const quiz=one('SELECT title,course_level FROM quizzes WHERE id=?',existing.quizId);const saved={id:existing._id,quiz_id:existing.quizId,total:existing.total,correct:existing.correct,percentage:existing.percentage,completed_at:existing.completedAt,title:quiz?.title||'Quiz',course_level:quiz?.course_level};return existing.userId===user.id?{client_attempt_id:attemptId,status:'synced',already_synced:true,result:saved}:{client_attempt_id:attemptId,status:'rejected',message:'Attempt ID is already associated with another account.'};}
   try{
    const level=Number(attempt.course_level);
    if(!Number.isSafeInteger(level)||level<1)throw new ApiError(400,'Course level is invalid.');
    const quiz=one("SELECT id FROM quizzes WHERE course_level=? AND status='published'",level);
    if(!quiz)throw new ApiError(404,'Course level is no longer available.');
    const {quiz:publishedQuiz,questions}=await apiQuiz(quiz.id,user.id,true);
    if(!Array.isArray(attempt.answers)||attempt.answers.length!==questions.length)throw new ApiError(400,'Attempt does not contain every current question.');
    const keyedAnswers={};
    for(const answer of attempt.answers){
     if(!answer||typeof answer.question_key!=='string'||!['A','B','C','D'].includes(answer.answer)||!Number.isSafeInteger(answer.question_version))throw new ApiError(400,'Attempt contains an invalid answer.');
     const question=questions.find(item=>item.api_key===answer.question_key);
     if(!question||question.version!==answer.question_version||Object.prototype.hasOwnProperty.call(keyedAnswers,answer.question_key))throw new ApiError(409,'Quiz content changed or the attempt contains duplicate questions.');
     keyedAnswers[answer.question_key]=answer.answer;
    }
    if(questions.some(question=>!Object.prototype.hasOwnProperty.call(keyedAnswers,question.api_key)))throw new ApiError(400,'Attempt does not match the current question set.');
    const result=await recordApiQuizResult(user,publishedQuiz,questions,keyedAnswers,attemptId);
    return {client_attempt_id:attemptId,status:'synced',already_synced:false,result};
   }catch(error){
    if(!(error instanceof ApiError))throw error;
    if(error.status===409){
     const saved=await findQuizResultByAttempt(attemptId);
     if(saved&&saved.userId===user.id)return {client_attempt_id:attemptId,status:'synced',already_synced:true,result:saved};
    }
    return {client_attempt_id:attemptId,status:'rejected',message:error.message};
   }
  }));
  sendJson(res,200,{attempts:outcomes});return;
 }
 if(path==='/api/v1/progress'&&method==='GET'){sendJson(res,200,await apiProgress(user.id));return;}
 if(path==='/api/v1/profile'&&method==='GET'){
  const progress=await learnerProgress(user.id),avatars=PROFILE_AVATARS.map(([id,name,requiredLevel])=>({id,name,required_level:requiredLevel,unlocked:requiredLevel<=progress.level,image:`/avatar-${String(PROFILE_AVATARS.findIndex(([key])=>key===id)+1).padStart(2,'0')}.png`}));
  sendJson(res,200,{user:apiPublicUser(user),avatars,level:progress.level});return;
 }
 if(path==='/api/v1/profile/language'&&method==='PATCH'){
  if(!['en','tl'].includes(data.language))throw new ApiError(400,'Choose English or Tagalog.');
  run('UPDATE users SET language=? WHERE id=?',data.language,user.id);await persistMongoAccount(user.id);
  await activity(user.id,'profile',`Changed app language to ${data.language==='tl'?'Tagalog':'English'}`);
  sendJson(res,200,{user:apiPublicUser(one('SELECT id,full_name,email,username,role,status,avatar_id,language FROM users WHERE id=?',user.id))});return;
 }
 if(path==='/api/v1/profile'&&method==='PATCH'){
  const fullName=data.full_name===undefined?user.full_name:(typeof data.full_name==='string'?data.full_name.trim():''),username=data.username===undefined?user.username:(typeof data.username==='string'?data.username.trim():'');
  if(fullName.length<2||fullName.length>80)throw new ApiError(400,'Name must be between 2 and 80 characters.');
  if(!/^[A-Za-z0-9_.-]{3,24}$/.test(username))throw new ApiError(400,'Username must be 3–24 letters, numbers, dots, dashes, or underscores.');
  if(one('SELECT id FROM users WHERE lower(username)=lower(?) AND id<>?',username,user.id))throw new ApiError(409,'That username is already taken.');
  run('UPDATE users SET full_name=?,username=? WHERE id=?',fullName,username,user.id);await persistMongoAccount(user.id);await activity(user.id,'profile','Updated learner profile');sendJson(res,200,{user:apiPublicUser(one('SELECT id,full_name,email,username,role,status,avatar_id,language FROM users WHERE id=?',user.id))});return;
 }
 if(path==='/api/v1/profile/avatar'&&method==='POST'){
  const avatar=PROFILE_AVATARS.find(([id])=>id===data.avatar_id),progress=await learnerProgress(user.id);
  if(!avatar)throw new ApiError(400,'Choose an available avatar.');
  if(avatar[2]>progress.level)throw new ApiError(403,`Reach Level ${avatar[2]} to unlock ${avatar[1]}.`);
  run('UPDATE users SET avatar_id=? WHERE id=?',avatar[0],user.id);await persistMongoAccount(user.id);await activity(user.id,'profile','Changed profile avatar');sendJson(res,200,{user:apiPublicUser(one('SELECT id,full_name,email,username,role,status,avatar_id,language FROM users WHERE id=?',user.id))});return;
 }
 if(path==='/api/v1/profile/password'&&method==='POST'){
  const account=one('SELECT password_hash FROM users WHERE id=?',user.id),current=typeof data.current_password==='string'?data.current_password:'',next=typeof data.new_password==='string'?data.new_password:'',confirm=typeof data.confirm_password==='string'?data.confirm_password:'';
  if(!verify(current,account.password_hash))throw new ApiError(400,'Current password is incorrect.');
  if(next.length<10)throw new ApiError(400,'New password must be at least 10 characters.');
  if(next!==confirm)throw new ApiError(400,'New passwords do not match.');
  if(verify(next,account.password_hash))throw new ApiError(400,'Choose a password different from your current one.');
  run('UPDATE users SET password_hash=? WHERE id=?',hash(next),user.id);await persistMongoAccount(user.id);run('DELETE FROM api_sessions WHERE user_id=?',user.id);await activity(user.id,'profile','Changed account password');sendJson(res,200,{ok:true,signed_out:true});return;
 }
 if(path==='/api/v1/pvp/queue'&&method==='POST'){sendJson(res,200,await joinPvpQueue(user));return;}
 if(path==='/api/v1/pvp/queue'&&method==='GET'){sendJson(res,200,await pvpQueueState(user));return;}
 if(path==='/api/v1/pvp/queue'&&method==='DELETE'){
  if(await matchPvpPlayers(user.id))throw new ApiError(409,'You are already in a match.');
  run('DELETE FROM pvp_queue WHERE user_id=?',user.id);sendJson(res,200,{state:'idle'});return;
 }
 match=path.match(/^\/api\/v1\/pvp\/matches\/(\d+)$/);
 if(match&&method==='GET'){sendJson(res,200,await publicPvpMatch(Number(match[1]),user));return;}
 match=path.match(/^\/api\/v1\/pvp\/matches\/(\d+)\/answer$/);
 if(match&&method==='POST'){
  const matchId=Number(match[1]),current=one('SELECT * FROM pvp_matches WHERE id=? AND (player_one_id=? OR player_two_id=?)',matchId,user.id,user.id);
  if(!current)throw new ApiError(404,'PvP match not found.');
  let state=await advancePvpMatch(matchId);
  if(state.status!=='pending')throw new ApiError(409,'This PvP match has already ended.');
  if(!Number.isSafeInteger(data.question_number)||data.question_number!==state.current_round)throw new ApiError(409,'That question is no longer active.');
  if(!['A','B','C','D'].includes(data.answer))throw new ApiError(400,'Choose an answer from A to D.');
  if(Date.now()>=state.round_ends_at){await advancePvpMatch(matchId);throw new ApiError(409,'That question timed out.');}
  const question=one('SELECT correct FROM pvp_match_questions WHERE match_id=? AND question_number=?',matchId,state.current_round);
  const correct=question.correct===data.answer,playerOne=state.player_one_id===user.id,scoreColumn=playerOne?'player_one_score':'player_two_score';
  db.exec('BEGIN');
  try{
   const inserted=run('INSERT OR IGNORE INTO pvp_match_answers(match_id,question_number,user_id,answer,is_correct) VALUES(?,?,?,?,?)',matchId,state.current_round,user.id,data.answer,correct?1:0);
   if(!inserted.changes)throw new ApiError(409,'You already answered this question.');
   if(correct)run(`UPDATE pvp_matches SET ${scoreColumn}=${scoreColumn}+1 WHERE id=? AND status='pending' AND current_round=?`,matchId,state.current_round);
   db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
  await advancePvpMatch(matchId);sendJson(res,200,await publicPvpMatch(matchId,user));return;
 }
 match=path.match(/^\/api\/v1\/pvp\/matches\/(\d+)\/forfeit$/);
 if(match&&method==='POST'){
  const matchId=Number(match[1]),state=one('SELECT * FROM pvp_matches WHERE id=? AND (player_one_id=? OR player_two_id=?)',matchId,user.id,user.id);
  if(!state)throw new ApiError(404,'PvP match not found.');
  const current=await advancePvpMatch(matchId);
  if(current.status==='pending'){
   const winnerId=current.player_one_id===user.id?current.player_two_id:current.player_one_id,playerOneXp=current.player_one_score*PVP_CORRECT_XP+(winnerId===current.player_one_id?PVP_WIN_XP:0),playerTwoXp=current.player_two_score*PVP_CORRECT_XP+(winnerId===current.player_two_id?PVP_WIN_XP:0);
   db.exec('BEGIN');
   try{run("UPDATE pvp_matches SET status='completed',winner_id=?,player_one_xp=?,player_two_xp=?,completed_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'",winnerId,playerOneXp,playerTwoXp,matchId);db.exec('COMMIT');}
   catch(error){db.exec('ROLLBACK');throw error;}
   const completed=one('SELECT * FROM pvp_matches WHERE id=?',matchId);
   await persistPvpMatchResult(completed);
   await Promise.all([
    activity(current.player_one_id,'pvp',winnerId===current.player_one_id?'Won a PvP match by forfeit':'Completed a PvP match'),
    activity(current.player_two_id,'pvp',winnerId===current.player_two_id?'Won a PvP match by forfeit':'Completed a PvP match'),
    awardAchievements(current.player_one_id),awardAchievements(current.player_two_id),
   ]);
  }
  sendJson(res,200,await publicPvpMatch(matchId,user));return;
 }
 if(path==='/api/v1/pvp'&&method==='GET'){
  const standings=await pvpLeaderboard(),ownIndex=standings.findIndex(item=>item.id===user.id);
  const rows=standings.map(item=>({rank:item.rank,username:item.username,avatar_image:avatarImageFor(item.avatar_id),xp:item.xp,wins:item.wins,is_you:item.id===user.id}));
  const quizCount=one("SELECT count(*) n FROM quizzes z WHERE z.status='published' AND EXISTS(SELECT 1 FROM questions q WHERE q.quiz_id=z.id)").n,courseBank=one("SELECT count(DISTINCT z.course_level) levels,count(q.id) questions FROM quizzes z JOIN questions q ON q.quiz_id=z.id WHERE z.course_level IS NOT NULL AND z.status='published'");
  sendJson(res,200,{available:pvpQuestionCount()>=PVP_QUESTION_COUNT,questions_per_match:PVP_QUESTION_COUNT,seconds_per_question:PVP_ROUND_SECONDS,xp_per_correct:PVP_CORRECT_XP,winner_bonus:PVP_WIN_XP,leaderboard:rows,my_rank:ownIndex<0?null:standings[ownIndex].rank,my_xp:ownIndex<0?0:standings[ownIndex].xp,my_wins:ownIndex<0?0:standings[ownIndex].wins,quiz_count:quizCount,course_bank:courseBank});return;
 }
 throw new ApiError(404,'API route not found.');
}
async function body(req){let raw='';for await(const c of req)raw+=c;if(raw.length>1e6)throw Error('Request too large');return Object.fromEntries(new URLSearchParams(raw));}
function csrfOk(req,data){return Boolean(req._csrf && data.csrf && data.csrf===req._csrf)}
function send(res,status,html,req){const headers={'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: https: data:; media-src 'self' https:; frame-src https://www.youtube-nocookie.com https://www.youtube.com; connect-src 'self'; form-action 'self'; frame-ancestors 'none'"};if(req?._csrf)headers['Set-Cookie']=`cw_csrf=${req._csrf}; SameSite=Lax; Path=/; Max-Age=86400${process.env.NODE_ENV==='production'?'; Secure':''}`;res.writeHead(status,headers);res.end(html)}
function adminHome(){const users=one('SELECT count(*) n FROM users WHERE role=\'user\'').n, attempts=one('SELECT count(*) n FROM results').n, avg=one('SELECT round(avg(percentage),1) n FROM results').n||0, content=one("SELECT (SELECT count(*) FROM scams)+(SELECT count(*) FROM news) n").n;return `<section class="hero compact"><p class="eyebrow">ADMINISTRATION</p><h1>Platform overview</h1><p>Keep learning resources accurate and see how the community is progressing.</p></section><section class="stats"><div class="stat"><span>Registered learners</span><b>${users}</b></div><div class="stat"><span>Quiz attempts</span><b>${attempts}</b></div><div class="stat"><span>Average score</span><b>${avg}%</b></div><div class="stat"><span>Learning resources</span><b>${content}</b></div></section><section class="section"><div class="section-head"><div><p class="eyebrow">WORKSPACE</p><h2>Manage CyberWise</h2></div></div><div class="cards">${[['Scam information','Publish practical guidance about common scams.','/admin/scams'],['Cybercrime news','Review articles and keep original sources visible.','/admin/news'],['Quizzes','Build secure, server-scored knowledge checks.','/admin/quizzes'],['Users','Search accounts and manage access status.','/admin/users'],['Reports','Review quiz outcomes and recent activity.','/admin/reports']].map(x=>`<a class="card" href="${x[2]}"><span class="card-icon">◈</span><h3>${x[0]}</h3><p>${x[1]}</p><span class="arrow">Open module </span></a>`).join('')}</div></section>`}
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${headers.length}" class="empty">Nothing here yet.</td></tr>`}</tbody></table></div>`}
const actions=(base,id,csrf)=>`<div class="actions"><a href="${base}/${id}/edit">Edit</a><form method="post" action="${base}/${id}/delete" onsubmit="return confirm('Delete this item?')"><input type="hidden" name="csrf" value="${csrf}"><button class="text-danger">Delete</button></form></div>`;
function adminScams(req){const csrf=tokenFor(req),rows=q('SELECT * FROM scams ORDER BY id DESC').map(x=>`<tr><td><b>${esc(x.title)}</b></td><td>${esc(x.category)}</td><td><span class="badge ${x.status}">${x.status}</span></td><td>${actions('/admin/scams',x.id,csrf)}</td></tr>`).join('');return `<section class="section"><div class="section-head"><div><p class="eyebrow">CONTENT</p><h1>Scam information</h1><p>Write clear guidance and choose when it is visible to learners.</p></div><a class="button" href="/admin/scams/new">Add scam guide</a></div>${table(['Title','Category','Status','Actions'],rows)}</section>`}
function adminNews(req){const csrf=tokenFor(req),rows=q('SELECT * FROM news ORDER BY publication_date DESC').map(x=>`<tr><td><b>${esc(x.title)}</b></td><td>${esc(x.source_name)}</td><td>${esc(x.publication_date)}</td><td><span class="badge ${x.status}">${x.status}</span></td><td>${actions('/admin/news',x.id,csrf)}</td></tr>`).join('');return `<section class="section"><div class="section-head"><div><p class="eyebrow">CONTENT</p><h1>Cybercrime news</h1><p>Manage articles while preserving publisher and source links.</p></div><a class="button" href="/admin/news/new">Add news</a></div>${table(['Title','Source','Date','Status','Actions'],rows)}</section>`}
function scamFields(req,x={}){return form(req,'/admin/scams/save',`${x.id?`<input type="hidden" name="id" value="${x.id}">`:''}${input('title','Scam title',x.title)}${input('category','Category',x.category)}${area('description','Description',x.description)}${area('warning_signs','Warning signs',x.warning_signs)}${area('prevention_tips','Prevention tips',x.prevention_tips)}${select('status','Publication status',x.status||'draft',[['draft','Draft'],['published','Published']])}`,'Save scam guide')}
function newsFields(req,x={}){return form(req,'/admin/news/save',`${x.id?`<input type="hidden" name="id" value="${x.id}">`:''}${input('title','News title',x.title)}${input('topic','Cybercrime topic',x.topic||'General')}${input('description','Short description',x.description)}${area('content','Full article',x.content)}${input('source_name','Source name',x.source_name)}${input('source_url','Source URL',x.source_url,'url')}${input('video_url','Video URL (optional, https)',x.video_url||'','url',false)}${input('image','Image URL (optional)',x.image||'','url',false)}${input('publication_date','Publication date',x.publication_date||new Date().toISOString().slice(0,10),'date')}${select('status','Publication status',x.status||'draft',[['draft','Draft'],['published','Published']])}`,'Save news')}
function adminQuizzes(req){const csrf=tokenFor(req), quizzes=q('SELECT * FROM quizzes ORDER BY id DESC');const rows=quizzes.map(x=>`<tr><td><b>${esc(x.title)}</b><br><small>${esc(x.description)}</small></td><td>${one('SELECT count(*) n FROM questions WHERE quiz_id=?',x.id).n}</td><td><span class="badge ${x.status}">${x.status}</span></td><td><div class="actions"><a href="/admin/quizzes/${x.id}/questions">Questions</a><a href="/admin/quizzes/${x.id}/edit">Edit</a><form method="post" action="/admin/quizzes/${x.id}/delete" onsubmit="return confirm('Delete this quiz?')"><input type="hidden" name="csrf" value="${csrf}"><button class="text-danger">Delete</button></form></div></td></tr>`).join('');return `<section class="section"><div class="section-head"><div><p class="eyebrow">ASSESSMENT</p><h1>Quizzes</h1><p>Correct answers remain on the server and are only used after submission.</p></div><a class="button" href="/admin/quizzes/new">Create quiz</a></div>${table(['Quiz','Questions','Status','Actions'],rows)}</section>`}
function quizFields(req,x={}){return form(req,'/admin/quizzes/save',`${x.id?`<input type="hidden" name="id" value="${x.id}">`:''}${input('title','Quiz title',x.title)}${area('description','Description',x.description||'')}${select('status','Status',x.status||'draft',[['draft','Draft'],['published','Published']])}`,'Save quiz')}
function questionFields(req,quizId,x={}){return form(req,`/admin/quizzes/${quizId}/questions/save`,`${x.id?`<input type="hidden" name="id" value="${x.id}">`:''}${input('question','Question',x.question)}${input('a','Option A',x.a)}${input('b','Option B',x.b)}${input('c','Option C',x.c)}${input('d','Option D',x.d)}${select('correct','Correct answer',x.correct||'A',[['A','A'],['B','B'],['C','C'],['D','D']])}${area('explanation','Explanation',x.explanation||'')}${input('category','Category',x.category||'General')}`,'Save question')}
function dashboard(){return `<section class="hero"><div class="hero-copy"><p class="eyebrow">CYBERWISE LEARNING</p><h1>Make smarter moves<br>in a connected world.</h1><p>Understand online threats, follow trusted cybercrime reporting, and put your knowledge to the test.</p><a class="button" href="/scams">Explore learning hub </a></div><div class="hero-art"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="shield">✓</div><div class="float-tag tag-a">STAY ALERT</div><div class="float-tag tag-b">PROTECT YOUR DATA</div></div></section><section class="section"><div class="section-head"><div><p class="eyebrow">YOUR LEARNING PATH</p><h2>Choose where to begin</h2></div></div><div class="cards">${[['01','Scam awareness','Spot common tactics and learn practical ways to protect yourself.','/scams'],['02','Cybercrime news','Read the latest updates with links to their original sources.','/news'],['03','Knowledge quiz','Check your cyber safety instincts with a scored quiz.','/quiz']].map(c=>`<a class="card" href="${c[3]}"><span class="number">${c[0]}</span><h3>${c[1]}</h3><p>${c[2]}</p><span class="arrow">Explore module </span></a>`).join('')}</div></section>`}
function publicScams(){const list=q("SELECT * FROM scams WHERE status='published' ORDER BY category,title");return `<section class="section"><p class="eyebrow">SCAM AWARENESS</p><h1>Know the signs. Keep control.</h1><p class="lead">Explore practical guidance on the tricks criminals use and the steps that help protect you.</p><div class="cards">${list.map(x=>`<a class="card" href="/scams/${x.id}"><span class="badge published">${esc(x.category)}</span><h3>${esc(x.title)}</h3><p>${esc(x.description.slice(0,170))}</p><span class="arrow">Read guide </span></a>`).join('')||'<p class="empty">Guides are being prepared. Check back soon.</p>'}</div></section>`}
function publicNews(){const list=q("SELECT * FROM news WHERE status='published' ORDER BY publication_date DESC");return `<section class="section"><p class="eyebrow">CYBERCRIME NEWS</p><h1>Stay informed</h1><p class="lead">Updates and reporting from identified sources.</p><div class="article-list">${list.map(x=>`<article class="article-card">${x.image?`<img src="${esc(x.image)}" alt="" loading="lazy">`:''}<div><p class="eyebrow">${esc(x.source_name)} · ${esc(x.publication_date)}</p><h2><a href="/news/${x.id}">${esc(x.title)}</a></h2><p>${esc(x.description)}</p><a class="arrow" href="/news/${x.id}">Read article </a></div></article>`).join('')||'<p class="empty">No published news yet.</p>'}</div></section>`}
function dashboardV2(user){
 const stats=one('SELECT count(*) attempts,round(avg(percentage)) average FROM results WHERE user_id=?',user.id),last=one('SELECT r.*,z.title FROM results r JOIN quizzes z ON z.id=r.quiz_id WHERE r.user_id=? ORDER BY r.completed_at DESC LIMIT 1',user.id),guideCount=one("SELECT count(*) n FROM scams WHERE status='published'").n,newsCount=one("SELECT count(*) n FROM news WHERE status='published'").n,quizCount=one("SELECT count(*) n FROM quizzes z WHERE z.status='published' AND EXISTS(SELECT 1 FROM questions q WHERE q.quiz_id=z.id)").n;
 const first=esc(user.full_name.split(/\s+/)[0]);
 return `<section class="welcome-panel"><div><p class="eyebrow">YOUR CYBERWISE HOME</p><h1>Good to see you, ${first}.</h1><p>Small, practical lessons make safer habits easier to build. Pick up where you left off or explore something new.</p><a class="button" href="/scams">Explore a guide </a></div><div class="welcome-art"><div class="welcome-orbit"></div><div class="welcome-shield">✓</div><span class="orbit-label">LEARN · PRACTICE · PROTECT</span></div></section>
 <section class="learner-overview"><div class="overview-heading"><div><p class="eyebrow">YOUR PROGRESS</p><h2>Learning at a glance</h2></div><a href="/quiz">Practice a quiz </a></div><div class="progress-grid"><div class="progress-tile"><span class="tile-icon">◎</span><div><b>${stats.attempts||0}</b><small>Quiz attempts</small></div></div><div class="progress-tile"><span class="tile-icon">✓</span><div><b>${stats.average||0}%</b><small>Average score</small></div></div><div class="progress-tile"><span class="tile-icon">◈</span><div><b>${guideCount}</b><small>Scam guides</small></div></div><div class="progress-tile"><span class="tile-icon">◷</span><div><b>${newsCount}</b><small>News briefings</small></div></div></div></section>
 <section class="section learner-path"><div class="section-head"><div><p class="eyebrow">LEARNING PATH</p><h2>Choose your next step</h2></div><span class="path-meta">${quizCount} quiz${quizCount===1?'':'zes'} ready to try</span></div><div class="cards learner-cards">${[['01','Scam awareness','Browse categories, learn warning signs, and get simple prevention steps.','/scams','GUIDES'],['02','Cybercrime news','Follow recent stories and open the original source when you want more detail.','/news','BRIEFINGS'],['03','Knowledge quiz','Practice realistic online safety decisions and review what each answer teaches.','/quiz','PRACTICE']].map(c=>`<a class="learner-card" href="${c[3]}"><div class="learner-card-top"><span class="number">${c[0]}</span><span class="card-kicker">${c[4]}</span></div><h3>${c[1]}</h3><p>${c[2]}</p><span class="arrow">Open module </span></a>`).join('')}</div></section>
 ${last?`<section class="continue-panel"><div><p class="eyebrow">LATEST RESULT</p><h2>${esc(last.title)}</h2><p>Last completed ${esc(last.completed_at)}</p></div><div class="latest-score"><b>${Math.round(last.percentage)}%</b><span>${last.correct} of ${last.total} correct</span></div><a href="/quiz">Try another quiz </a></section>`:''}`;
}
async function dashboardNeon(user){
 const quizCount=one("SELECT count(*) n FROM quizzes z WHERE z.status='published' AND EXISTS(SELECT 1 FROM questions q WHERE q.quiz_id=z.id)").n,course=await courseProgress(user.id),featuredQuiz=q("SELECT z.title,z.description FROM quizzes z WHERE z.status='published' AND EXISTS(SELECT 1 FROM questions q WHERE q.quiz_id=z.id) ORDER BY CASE WHEN z.course_level=? THEN 0 WHEN z.course_level IS NULL THEN 1 ELSE 2 END,z.course_level,z.id LIMIT 1",course.unlockedLevel)[0];
 const progress=await learnerProgress(user.id),avatarIndex=PROFILE_AVATARS.findIndex(([id,,requiredLevel])=>id===user.avatar_id&&requiredLevel<=progress.level),avatarNumber=String(avatarIndex<0?PROFILE_AVATARS.length:avatarIndex+1).padStart(2,'0'),rank=['Digital Rookie','Signal Scout','Scam Spotter','Cyber Sleuth','Cyber Guardian','CyberWise Champion'][Math.min(5,Math.floor((progress.level-1)/2))];
 return globalThis.CyberWiseViews.dashboard({user:{...user,avatar_image:`/avatar-${avatarNumber}.png`},progress:{...progress,rank},featuredQuiz,quizCount});
}
async function progressPage(user){
 return globalThis.CyberWiseViews.progressPage(await apiProgress(user.id));
}
async function quizCatalogPage(user){
 const progress=await courseProgress(user.id),levels=q("SELECT z.*,count(q.id) question_count FROM quizzes z LEFT JOIN questions q ON q.quiz_id=z.id WHERE z.status='published' AND z.course_level IS NOT NULL GROUP BY z.id ORDER BY z.course_level"),regular=q("SELECT z.*,count(q.id) question_count FROM quizzes z JOIN questions q ON q.quiz_id=z.id WHERE z.status='published' AND z.course_level IS NULL GROUP BY z.id ORDER BY z.id");
 return globalThis.CyberWiseViews.courseCatalog({
  levels:levels.map(quiz=>({...quiz,completed:progress.completed.has(quiz.course_level),unlocked:quiz.course_level<=progress.unlockedLevel})),
  practice:regular,completedLevels:[...progress.completed],passPercentage:COURSE_PASS_PERCENTAGE,xpPerLevel:COURSE_LEVEL_XP
 });
}
async function pvpChallengeMenu(user){
 const standings=await pvpLeaderboard();
 const leaderboard=standings.map(player=>({rank:player.rank,username:player.username,avatar_image:avatarImageFor(player.avatar_id),xp:player.xp,wins:player.wins,is_you:player.id===user.id}));
 const quizCount=one("SELECT count(*) n FROM quizzes z WHERE z.status='published' AND EXISTS(SELECT 1 FROM questions q WHERE q.quiz_id=z.id)").n;
 const apiToken=createApiSession(user.id,60*60).token;
 return globalThis.CyberWiseViews.challenge({available:pvpQuestionCount()>=PVP_QUESTION_COUNT,apiToken,quizCount,leaderboard});
}
function pvpMatchPage(user,matchId){
 if(!one('SELECT id FROM pvp_matches WHERE id=? AND (player_one_id=? OR player_two_id=?)',matchId,user.id,user.id))return null;
 const apiToken=createApiSession(user.id,60*60).token;
 return globalThis.CyberWiseViews.pvpMatch({apiToken,matchId});
}
function startLearningV2(){return globalThis.CyberWiseViews.landing();}
function publicScamsV2(req){
 const selected=(new URL(req.url,`http://${req.headers.host||'localhost'}`)).searchParams.get('category')||'';
 const categories=q("SELECT category,count(*) count FROM scams WHERE status='published' GROUP BY category ORDER BY category"),total=one("SELECT count(*) n FROM scams WHERE status='published'").n,list=selected?q("SELECT id,title,category,description FROM scams WHERE status='published' AND category=? ORDER BY title",selected):q("SELECT id,title,category,description FROM scams WHERE status='published' ORDER BY category,title");
 return globalThis.CyberWiseViews.scamCatalog({selected,categories,total,items:list});
}
async function adminHomeV2(){
 const [progress,recent]=await Promise.all([quizResultSummary(),listRecentLearnerActivity(6)]),quizIds=progress.byQuiz.map(item=>item._id),quizzes=quizIds.length?q(`SELECT id,title FROM quizzes WHERE id IN (${quizIds.map(()=>'?').join(',')})`,...quizIds):[],quizById=new Map(quizzes.map(quiz=>[quiz.id,quiz.title])),userIds=[...new Set(recent.map(item=>item.userId).filter(Boolean))],users=userIds.length?q(`SELECT id,full_name FROM users WHERE id IN (${userIds.map(()=>'?').join(',')})`,...userIds):[],userById=new Map(users.map(user=>[user.id,user.full_name])),stats={users:one("SELECT count(*) n FROM users WHERE role='user'").n,attempts:progress.attempts,average:progress.average,resources:one("SELECT (SELECT count(*) FROM scams WHERE status='published')+(SELECT count(*) FROM news WHERE status='published') n").n},trends=progress.byQuiz.map(item=>({title:quizById.get(item._id)||'Unavailable quiz',average:Math.round(item.average||0),attempts:item.attempts})).sort((a,b)=>b.attempts-a.attempts).slice(0,4);
 return `<section class="admin-welcome"><div><p class="eyebrow">ADMIN WORKSPACE</p><h1>Good morning.</h1><p>Here’s the latest across your learning platform.</p></div><div class="admin-date">LIVE OVERVIEW<br><b>${new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</b></div></section><section class="admin-stat-grid"><div class="admin-stat"><span>Registered learners</span><b>${stats.users}</b><small>Active learner accounts</small></div><div class="admin-stat"><span>Quiz attempts</span><b>${stats.attempts}</b><small>All saved submissions</small></div><div class="admin-stat"><span>Average score</span><b>${stats.average}%</b><small>Across completed quizzes</small></div><div class="admin-stat"><span>Published resources</span><b>${stats.resources}</b><small>Guides and news items</small></div></section><section class="admin-columns"><div class="admin-panel"><div class="panel-heading"><div><p class="eyebrow">CONTENT PERFORMANCE</p><h2>Quiz averages</h2></div><a href="/admin/reports">View reports </a></div>${trends.map(x=>`<div class="metric-row"><div><b>${esc(x.title)}</b><span>${x.attempts} attempts</span></div><b class="metric-value">${x.average||0}%</b><div class="bar-track"><i style="width:${Math.max(0,Math.min(100,x.average||0))}%"></i></div></div>`).join('')||'<p class="empty">Quiz performance appears here after the first attempt.</p>'}</div><div class="admin-panel"><div class="panel-heading"><div><p class="eyebrow">RECENT EVENTS</p><h2>Activity</h2></div><a href="/admin/reports">All activity </a></div><div class="activity-feed">${recent.map(x=>`<div class="activity-item"><span class="activity-dot"></span><div><b>${esc(userById.get(x.userId)||'Former user')}</b><p>${esc(x.description)}</p><small>${esc(x.createdAt)}</small></div></div>`).join('')||'<p class="empty">Platform activity appears as people sign in and learn.</p>'}</div></div></section><section class="admin-quicklinks"><div class="panel-heading"><div><p class="eyebrow">QUICK ACTIONS</p><h2>Manage the platform</h2></div></div><div class="quick-action-grid">${[['Scam guides','Review and publish awareness content','/admin/scams','◈'],['Cyber news','Add or update trusted reporting','/admin/news','◷'],['Quiz library','Create quizzes and answer keys','/admin/quizzes','◇'],['User accounts','Search learners and manage access','/admin/users','♙']].map(a=>`<a class="quick-action" href="${a[2]}"><span>${a[3]}</span><div><b>${a[0]}</b><small>${a[1]}</small></div></a>`).join('')}</div></section>`;
}
async function adminReportsPage(req){
 const [stats,recentResults,recentActivity]=await Promise.all([quizResultSummary(),listRecentQuizResults(50),listRecentLearnerActivity(20)]),userIds=[...new Set([...recentResults.map(item=>item.userId),...recentActivity.map(item=>item.userId)].filter(Boolean))],quizIds=[...new Set([...recentResults.map(item=>item.quizId),...stats.byQuiz.map(item=>item._id)])],users=userIds.length?q(`SELECT id,full_name FROM users WHERE id IN (${userIds.map(()=>'?').join(',')})`,...userIds):[],quizzes=quizIds.length?q(`SELECT id,title FROM quizzes WHERE id IN (${quizIds.map(()=>'?').join(',')})`,...quizIds):[],userById=new Map(users.map(item=>[item.id,item.full_name])),quizById=new Map(quizzes.map(item=>[item.id,item.title])),results=recentResults.map(item=>`<tr><td>${esc(userById.get(item.userId)||'Former user')}</td><td>${esc(quizById.get(item.quizId)||'Unavailable quiz')}</td><td>${item.correct}/${item.total}</td><td>${Math.round(item.percentage)}%</td><td>${esc(item.completedAt)}</td></tr>`).join(''),activities=recentActivity.map(item=>`<tr><td>${esc(userById.get(item.userId)||'Former user')}</td><td>${esc(item.type)}</td><td>${esc(item.description)}</td><td>${esc(item.createdAt)}</td></tr>`).join(''),averages=stats.byQuiz.map(item=>({title:quizById.get(item._id)||'Unavailable quiz',average:Math.round(item.average||0),attempts:item.attempts})).sort((a,b)=>a.title.localeCompare(b.title));
 return `<section class="section"><p class="eyebrow">INSIGHTS</p><h1>Reports</h1><div class="stats"><div class="stat"><span>Registered users</span><b>${one("SELECT count(*) n FROM users WHERE role='user'").n}</b></div><div class="stat"><span>Quiz attempts</span><b>${stats.attempts}</b></div><div class="stat"><span>Average score</span><b>${stats.average}%</b></div></div><h2>Average score by quiz</h2><div class="report-bars">${averages.map(x=>`<div class="report-bar"><div><b>${esc(x.title)}</b><span>${x.average}% · ${x.attempts} attempts</span></div><div class="bar-track"><i style="width:${Math.max(0,Math.min(100,x.average))}%"></i></div></div>`).join('')||'<p class="empty">Quiz score trends will appear after learners complete a quiz.</p>'}</div><h2>Quiz results</h2>${table(['Learner','Quiz','Score','Percentage','Completed'],results)}<h2 class="topgap">Recent activity</h2>${table(['User','Type','Activity','Time'],activities)}</section>`;
}
function youtubeId(url){try{const parsed=new URL(String(url||'')),host=parsed.hostname.replace(/^www\./,'');let id='';if(host==='youtu.be')id=(parsed.pathname.split('/').filter(Boolean)[0]||'');else if(host==='youtube.com'||host==='youtube-nocookie.com'){if(parsed.pathname==='/watch')id=parsed.searchParams.get('v')||'';else{const embed=parsed.pathname.match(/^\/embed\/([\w-]{11})/);if(embed)id=embed[1];}}return /^[\w-]{11}$/.test(id)?id:'';}catch{return '';}}
function newsArticleVideo(item){
 const related=relatedNewsVideoForTopic(item.topic);
 if(youtubeId(item.video_url)||/^https:\/\/.+\.(mp4|webm)(?:\?.*)?$/i.test(String(item.video_url||'')))return {url:item.video_url,title:related?.url===item.video_url?related.title:item.title,source:related?.url===item.video_url?related.source:item.source_name};
 if(related)return related;
 return item.video_url?{url:item.video_url,title:item.title,source:item.source_name}:null;
}
function newsApiItem(item){
 const video=newsArticleVideo(item);
 return {...item,related_video_url:video?.url||'',related_video_title:video?.title||'',related_video_source:video?.source||''};
}
function publicNewsV2(req){
 const selected=new URL(req.url,`http://${req.headers.host||'localhost'}`).searchParams.get('topic')||'';
 const topics=q("SELECT topic,count(*) count FROM news WHERE status='published' GROUP BY topic ORDER BY topic");
 const topicCount=one("SELECT count(*) n FROM news WHERE status='published'").n;
 const items=selected?q("SELECT * FROM news WHERE status='published' AND topic=? ORDER BY coalesce(published_at,publication_date) DESC,id DESC LIMIT 100",selected):q("SELECT * FROM news WHERE status='published' ORDER BY coalesce(published_at,publication_date) DESC,id DESC LIMIT 100");
 return globalThis.CyberWiseViews.newsCatalog({selected,topicCount,topics,items:items.map(newsApiItem)});
}
async function main(){
 let startupReady=false;
 const server=http.createServer((req,res)=>{const path=new URL(req.url,`http://${req.headers.host||'localhost'}`).pathname;if(path==='/healthz'){res.writeHead(startupReady?200:503,{'Content-Type':'text/plain; charset=utf-8'});res.end(startupReady?'ok':'starting');return;}res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8','Retry-After':'5'});res.end('CyberWise is starting.');});
 server.listen(PORT,()=>console.log(`CyberWise is listening on port ${PORT}; connecting account storage.`));
 await connectAccountStore(process.env.MONGODB_URI,process.env.CYBERWISE_MONGODB_DATABASE);
 await importLocalAccounts(q('SELECT id,full_name,email,username,password_hash,role,status,avatar_id,language,created_at FROM users').map(mongoAccountFields));
 const legacyMatches=q("SELECT * FROM pvp_matches WHERE status IN ('completed','draw')").map(match=>{
  const first=one('SELECT username FROM users WHERE id=?',match.player_one_id),second=one('SELECT username FROM users WHERE id=?',match.player_two_id);
  return {legacyMatchId:match.id,status:match.status,winnerId:match.winner_id||null,completedAt:new Date(match.completed_at||match.created_at),players:[
   {userId:match.player_one_id,username:first?.username||'Learner',score:match.player_one_score,xp:match.player_one_xp,won:match.winner_id===match.player_one_id},
   {userId:match.player_two_id,username:second?.username||'Learner',score:match.player_two_score,xp:match.player_two_xp,won:match.winner_id===match.player_two_id},
  ]};
 });
 await importLocalProgress({
  results:q('SELECT id,user_id,quiz_id,total,correct,percentage,completed_at,client_attempt_id FROM results'),
  completions:q('SELECT user_id,course_level,xp_awarded,completed_at FROM user_course_levels'),
  earnedAchievements:q('SELECT user_id,achievement_key,earned_at FROM user_achievements'),
  pvpMatches:legacyMatches,
  learnerActivities:q('SELECT id AS legacyActivityId,user_id AS userId,type,description,created_at AS createdAt FROM activity').map(item=>({...item,createdAt:new Date(item.createdAt)})),
 });
 startupReady=true;
 const pvpTimer=setInterval(()=>{settleExpiredPvpMatches().catch(error=>console.error('PvP timed-round settlement failed:',error));},1000);pvpTimer.unref();
 server.removeAllListeners('request');
 server.on('request',async(req,res)=>{
 if(req.url&&new URL(req.url,`http://${req.headers.host||'localhost'}`).pathname==='/healthz'){send(res,startupReady?200:503,'ok');return;}
if(req.url&&new URL(req.url,`http://${req.headers.host||'localhost'}`).pathname.startsWith('/api/v1/')){const apiUrl=new URL(req.url,`http://${req.headers.host||'localhost'}`);try{await handleApiRequest(req,res,apiUrl);}catch(error){if(error instanceof ApiError){sendJson(res,error.status,{error:error.message});}else{console.error('Android API request failed:',error);sendJson(res,500,{error:'The request could not be completed.'});}}return;}
try{const cm=(req.headers.cookie||'').match(/(?:^|; )cw_csrf=([^;]+)/);req._csrf=cm?cm[1]:randomBytes(20).toString('hex');res.setHeader('Set-Cookie',`cw_csrf=${req._csrf}; SameSite=Lax; Path=/; Max-Age=86400${process.env.NODE_ENV==='production'?'; Secure':''}`);const url=new URL(req.url,`http://${req.headers.host||'localhost'}`),path=url.pathname;req.user=currentUser(req);let data={};if(req.method==='POST'){data=await body(req);if(!csrfOk(req,data)){if(/^\/quiz\/\d+\/answer-check$/.test(path)||path==='/quiz/speech'){sendJson(res,403,{error:'Your session check expired. Reload the quiz and try again.'});return;}send(res,403,layout(req,'Security check','<section class="section"><h1>Request expired</h1><p>Please return and try again.</p></section>'));return;}}
if(path==='/translate'&&req.method==='POST'){let texts;try{texts=JSON.parse(data.texts||'[]')}catch{texts=[]}if(!Array.isArray(texts)||texts.length>60||texts.some(text=>typeof text!=='string'||text.length>12000)||texts.reduce((total,text)=>total+text.length,0)>25000){sendJson(res,400,{error:'Provide up to 60 text strings and 25,000 total characters for translation.'});return;}if((req.user?.language||(/(?:^|; )cw_language=tl(?:;|$)/.test(req.headers.cookie||'')?'tl':'en'))!=='tl'){sendJson(res,200,{translations:texts});return;}try{sendJson(res,200,{translations:await translateBatchToTagalog(texts,{excludedValues:[req.user?.full_name,req.user?.email,req.user?.username]})});}catch(error){console.error('Google Tagalog translation failed:',error.message);sendJson(res,503,{error:'Tagalog translation is unavailable. Check the translation API configuration and try again.'});}return;}
if(path==='/style.css'){res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'});res.end(readFileSync(join(process.cwd(),'public','style.css')));return;}
if(path==='/profile-avatar-sheet.jpeg'){res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public','profile-avatar-sheet.jpeg')));return;}
if(path==='/leaderboard-trophy.jpeg'){res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public','leaderboard-trophy.jpeg')));return;}
if(path==='/quiz-challenge.jpeg'||path==='/pvp-challenge.jpeg'){
 res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400'});
 res.end(readFileSync(join(process.cwd(),'public',path.slice(1))));
 return;
}
if(/^\/achievement-(first-steps|sharp-eye|perfect-signal|practice-pro|knowledge-collector|rising-star|quiz-marathon|topic-explorer|steady-signal|cyberwise-champion)\.(png|jpeg|svg)$/.test(path)){const type=path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'image/jpeg';res.writeHead(200,{'Content-Type':type,'Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public',path.slice(1))));return;}
 if(/^\/avatar-(0[1-9]|1[0-2])\.png$/.test(path)){res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public',path.slice(1))));return;}
if(/^\/menu-icon-(home|challenge|news|progress|profile)\.webp$/.test(path)){res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public',path.slice(1))));return;}
if(path==='/profile.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','profile.js')));return;}
if(path==='/achievements.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','achievements.js')));return;}
if(path==='/quiz-coach.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','quiz-coach.js')));return;}
if(path==='/news.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','news.js')));return;}
if(path==='/pvp.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','pvp.js')));return;}
if(path==='/untitled.riv'){res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'});res.end(readFileSync(join(process.cwd(),'public','untitled.riv')));return;}
if(path==='/rive.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'node_modules','@rive-app','canvas','rive.js')));return;}
if(path==='/rive.wasm'||path==='/rive_fallback.wasm'){res.writeHead(200,{'Content-Type':'application/wasm','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'node_modules','@rive-app','canvas',path.slice(1)))) ;return;}
if(path==='/cyberwise.css'){res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'});res.end(readFileSync(join(process.cwd(),'public','cyberwise.css')));return;}
if(path==='/auth.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=3600'});res.end(readFileSync(join(process.cwd(),'public','auth.js')));return;}
if(path==='/welcome.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=3600'});res.end(readFileSync(join(process.cwd(),'public','welcome.js')));return;}
if(path==='/language.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','language.js')));return;}
if(path==='/tagalog-copy.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(join(process.cwd(),'public','tagalog-copy.js')));return;}
if(path==='/cyberwise-mascot.png'){res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public','cyberwise-mascot.png')));return;}
if(path==='/cyberwise-start-background.jpeg'){res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public','cyberwise-start-background.jpeg')));return;}
if(path==='/cyberwise-start-background-v2.jpeg'){res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public','cyberwise-start-background-v2.jpeg')));return;}
if(path==='/cyberwise-turtle.png'){res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'public, max-age=86400'});res.end(readFileSync(join(process.cwd(),'public','cyberwise-turtle.png')));return;}
if(path==='/cyberwise-mascot.mp4'&&(req.method==='GET'||req.method==='HEAD')){const videoPath=join(process.cwd(),'public','cyberwise-mascot.mp4');if(!existsSync(videoPath)){res.writeHead(404,{'Cache-Control':'no-store'});res.end();return;}const size=statSync(videoPath).size,range=req.headers.range,headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'public, max-age=3600'};if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2])),end=match[2]&&match[1]?Math.min(Number(match[2]),size-1):size-1;if(start>=size||start>end){res.writeHead(416,{'Content-Range':`bytes */${size}`});res.end();return;}headers['Content-Range']=`bytes ${start}-${end}/${size}`;headers['Content-Length']=end-start+1;res.writeHead(206,headers);if(req.method==='HEAD'){res.end();return;}createReadStream(videoPath,{start,end}).pipe(res);return;}headers['Content-Length']=size;res.writeHead(200,headers);if(req.method==='HEAD'){res.end();return;}createReadStream(videoPath).pipe(res);return;}
if(path==='/'&&req.method==='GET'){const user=currentUser(req);if(user){redirect(res,user.role==='admin'?'/admin':'/dashboard');return;}send(res,200,layout(req,'Start learning',startLearningV2()));return;}
if(path==='/setup'&&req.method==='GET'){if(one("SELECT id FROM users WHERE role='admin' LIMIT 1")){redirect(res,'/login');return;}send(res,200,layout(req,'Administrator setup',`<section class="auth"><p class="eyebrow">ONE-TIME WORKSPACE SETUP</p><h1>Create the first administrator</h1><p>This form closes after the first admin account is created.</p>${form(req,'/setup',`${input('full_name','Full name')}${input('email','Email address','','email')}${input('username','Username')}${input('password','Password (6+ characters)','','password')}${input('confirm','Confirm password','','password')}`,'Create administrator')}</section>`));return;}
if(path==='/setup'&&req.method==='POST'){if(one("SELECT id FROM users WHERE role='admin' LIMIT 1")){send(res,404,layout(req,'Setup complete','<section class="auth"><h1>Setup is already complete</h1><p>Administrator creation is closed.</p><a href="/login">Sign in</a></section>'));return;}const {full_name,email,username,password,confirm}=data;if(!full_name?.trim()||!/^[^\s]+@[^\s]+\.[^\s]+$/.test(email||'')||!username?.trim()||password?.length<6||password!==confirm){send(res,400,layout(req,'Administrator setup',`<section class="auth"><p class="eyebrow">ONE-TIME WORKSPACE SETUP</p><h1>Create the first administrator</h1><p class="error">Enter valid details, use a password with at least 6 characters, and make both passwords match.</p>${form(req,'/setup',`${input('full_name','Full name',full_name)}${input('email','Email address',email,'email')}${input('username','Username',username)}${input('password','Password (6+ characters)','','password')}${input('confirm','Confirm password','','password')}`,'Create administrator')}</section>`));return;}try{const created=await createAccount({full_name:full_name.trim(),email:email.trim().toLowerCase(),username:username.trim().toLowerCase(),password_hash:hash(password),role:'admin',status:'active',avatar_id:'civilian',created_at:new Date().toISOString()});if(created.conflict)throw new Error('duplicate account');sqliteAccount(created.account);send(res,200,layout(req,'Administrator ready','<section class="auth"><p class="eyebrow">WORKSPACE READY</p><h1>Administrator account created</h1><p>Sign in with your new credentials to open the admin workspace.</p><a class="button" href="/login">Go to sign in</a></section>','Setup complete'));}catch{send(res,409,layout(req,'Administrator setup',`<section class="auth"><h1>Choose another email or username</h1><p class="error">That email or username is already in use.</p>${form(req,'/setup',`${input('full_name','Full name',full_name)}${input('email','Email address',email,'email')}${input('username','Username',username)}${input('password','Password (6+ characters)','','password')}${input('confirm','Confirm password','','password')}`,'Create administrator')}</section>`));}return;}
if(path==='/register'&&req.method==='GET'){send(res,200,layout(req,'Create account',`<section class="auth"><p class="eyebrow">CREATE YOUR PROFILE</p><h1>Join CyberWise</h1><p>Start building confident, safer online habits.</p>${authForm(req,'/register',`${authInput('full_name','Full name','text','','♙','name')}${authInput('email','Email address','email','','✉','email')}${authInput('username','Username','text','','＠','username')}${authInput('password','Create password','password','','⌑','new-password',true)}${authInput('confirm','Confirm password','password','','⌑','new-password',true)}`,'Create my account')}</section>`));return;}
if(path==='/register'&&req.method==='POST'){const {full_name,email,username,password,confirm}=data;if(!full_name?.trim()||!/^\S+@\S+\.\S+$/.test(email||'')||!username?.trim()||password?.length<10||password!==confirm){send(res,400,layout(req,'Create account',`<section class="auth"><p class="eyebrow">CREATE YOUR PROFILE</p><h1>Join CyberWise</h1><p class="error">Enter valid details, use a 10 character password, and make both passwords match.</p>${authForm(req,'/register',`${authInput('full_name','Full name','text',full_name||'','♙','name')}${authInput('email','Email address','email',email||'','✉','email')}${authInput('username','Username','text',username||'','＠','username')}${authInput('password','Create password','password','','⌑','new-password',true)}${authInput('confirm','Confirm password','password','','⌑','new-password',true)}`,'Create my account')}</section>`));return;}try{const created=await createAccount({full_name:full_name.trim(),email:email.trim().toLowerCase(),username:username.trim().toLowerCase(),password_hash:hash(password),role:'user',status:'active',avatar_id:'civilian',created_at:new Date().toISOString()});if(created.conflict)throw Object.assign(new Error('Account already exists.'),{accountConflict:true});sqliteAccount(created.account);send(res,200,layout(req,'Registered','<section class="auth"><p class="eyebrow">WELCOME TO CYBERWISE</p><h1>Account created</h1><p>Your account is ready. Sign in to continue.</p><a class="button" href="/login">Go to sign in</a></section>','Account created successfully'));}catch(error){if(!error.accountConflict)throw error;send(res,409,layout(req,'Create account',`<section class="auth"><p class="eyebrow">CREATE YOUR PROFILE</p><h1>Join CyberWise</h1><p class="error">That email or username is already registered.</p>${authForm(req,'/register',`${authInput('full_name','Full name','text',full_name||'','♙','name')}${authInput('email','Email address','email',email||'','✉','email')}${authInput('username','Username','text',username||'','＠','username')}${authInput('password','Create password','password','','⌑','new-password',true)}${authInput('confirm','Confirm password','password','','⌑','new-password',true)}`,'Create my account')}</section>`));}return;}
if(path==='/login'&&req.method==='GET'){send(res,200,layout(req,'Sign in',`<section class="auth"><p class="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p>Continue learning at your own pace.</p>${authForm(req,'/login',`${authInput('identity','Email or username','text','','','username')}${authInput('password','Password','password','','','current-password',true)}`,'Sign in to CyberWise')}<div class="demo-login"><p><b>Just exploring?</b> Use a temporary demo learner session.</p><form method="post" action="/demo-login"><input type="hidden" name="csrf" value="${tokenFor(req)}"><button type="submit">Continue as demo learner </button></form><small>Demo access expires after 2 hours. Learning activity may be saved in this local app.</small></div></section>`));return;}
if(path==='/demo-login'&&req.method==='POST'){let u=one("SELECT * FROM users WHERE email='demo-learner@cyberwise.local'");if(!u){run("INSERT INTO users(full_name,email,username,password_hash,role,status) VALUES('Demo Learner','demo-learner@cyberwise.local','demo_learner',?,'user','active')",hash(randomBytes(32).toString('hex')));u=one("SELECT * FROM users WHERE email='demo-learner@cyberwise.local'");}if(!u||u.role!=='user'||u.status!=='active'){send(res,409,layout(req,'Sign in',"<section class='auth'><p class='error'>Demo access is currently unavailable.</p><a class='button' href='/login'>Back to sign in</a></section>"));return;}res.setHeader('Set-Cookie',[`cw_csrf=${req._csrf}; SameSite=Lax; Path=/; Max-Age=7200`,`cw_session=${encodeURIComponent(sign(u.id,7200))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200${process.env.NODE_ENV==='production'?'; Secure':''}`]);await activity(u.id,'login','Started demo learner session');redirect(res,'/dashboard?welcome=1');return;}
if(path==='/login'&&req.method==='POST'){const account=await findAccount(data.identity||''),u=account?sqliteAccount(account):null;if(!u||u.status!=='active'||!verify(data.password||'',account.password_hash)){send(res,401,layout(req,'Sign in',`<section class="auth"><p class="eyebrow">WELCOME BACK</p><h1>Sign in</h1><p class="error">Invalid Account</p>${authForm(req,'/login',`${authInput('identity','Email or username','text',data.identity||'','✉','username')}${authInput('password','Password','password','','⌑','current-password',true)}`,'Try again')}</section>`));return;}res.setHeader('Set-Cookie',[`cw_csrf=${req._csrf}; SameSite=Lax; Path=/; Max-Age=86400`,`cw_session=${encodeURIComponent(sign(u.id))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${process.env.NODE_ENV==='production'?'; Secure':''}`]);await activity(u.id,'login','Signed in');redirect(res,u.role==='admin'?'/admin?welcome=1':'/dashboard?welcome=1');return;}
if(path==='/logout'&&req.method==='POST'){const u=currentUser(req);if(u)await activity(u.id,'logout','Signed out');res.setHeader('Set-Cookie',[`cw_csrf=${req._csrf}; SameSite=Lax; Path=/; Max-Age=86400`,'cw_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0']);redirect(res,'/login');return;}
if(path==='/progress'&&req.method==='GET'){const u=currentUser(req);if(u?.role==='user'){send(res,200,layout(req,'Learning Progress',await progressPage(u)));}else send(res,200,layout(req,'Learning Progress',`<section class="progress-empty"><h1>Your progress starts here</h1><p>Sign in to track quiz levels, XP, and achievements.</p><a class="button" href="/login">Sign in</a></section>`));return;}
if(path==='/dashboard'&&req.method==='GET'){const u=guard(req,res,'user');if(u){const welcome=url.searchParams.get('welcome')==='1'?loginWelcome():'';send(res,200,layout(req,'Learning dashboard',await dashboardNeon(u)+welcome));}return;}
const pvpMatchPath=path.match(/^\/pvp\/match\/(\d+)$/);
if(pvpMatchPath&&req.method==='GET'){const u=guard(req,res,'user');if(u){const matchPage=pvpMatchPage(u,Number(pvpMatchPath[1]));if(matchPage)send(res,200,layout(req,'PvP Match',matchPage));else send(res,404,layout(req,'Match unavailable','<section class="section"><h1>Match unavailable</h1><p>This match does not exist or is not yours.</p><a class="button" href="/pvp">Return to the arena</a></section>'));}return;}
if(path==='/pvp'&&req.method==='GET'){const u=guard(req,res,'user');if(u){send(res,200,layout(req,'Challenge',await pvpChallengeMenu(u)));}return;}
if(path==='/profile'&&req.method==='GET'){const u=guard(req,res,'user');if(u){const profile=one('SELECT id,full_name,email,username,role,status,avatar_id,language FROM users WHERE id=?',u.id),notice={avatar:'Avatar saved.',name:'Display name updated.',username:'Username updated.',password:'Password changed securely.',language:'Language preference saved.'}[url.searchParams.get('updated')]||'';send(res,200,layout(req,'Profile & Settings',await profilePage(req,profile),notice));}return;}
if(path==='/profile/language'&&req.method==='POST'){const u=guard(req,res,'user');if(u){const language=data.language;if(!['en','tl'].includes(language)){send(res,400,layout(req,'Profile & Settings',await profilePage(req,one('SELECT * FROM users WHERE id=?',u.id)),'Choose English or Tagalog.'));return;}run('UPDATE users SET language=? WHERE id=?',language,u.id);await persistMongoAccount(u.id);res.setHeader('Set-Cookie',`cw_language=${language}; SameSite=Lax; Path=/; Max-Age=31536000${process.env.NODE_ENV==='production'?'; Secure':''}`);await activity(u.id,'profile',`Changed app language to ${language==='tl'?'Tagalog':'English'}`);redirect(res,'/profile?updated=language');}return;}
if(path==='/profile/avatar'&&req.method==='POST'){const u=guard(req,res,'user');if(u){const id=data.avatar_id,avatar=PROFILE_AVATARS.find(([key])=>key===id),profile=one('SELECT * FROM users WHERE id=?',u.id),progress=await learnerProgress(u.id);if(!avatar){send(res,400,layout(req,'Profile & Settings',await profilePage(req,profile),'Choose one of the available avatars.'));return;}if(avatar[2]>progress.level){send(res,403,layout(req,'Profile & Settings',await profilePage(req,profile),`Reach Level ${avatar[2]} to unlock ${avatar[1]}.`));return;}run('UPDATE users SET avatar_id=? WHERE id=?',id,u.id);await persistMongoAccount(u.id);await activity(u.id,'profile','Changed profile avatar');redirect(res,'/profile?updated=avatar');}return;}
if(path==='/profile/name'&&req.method==='POST'){const u=guard(req,res,'user');if(u){const name=String(data.full_name||'').trim();if(name.length<2||name.length>80){send(res,400,layout(req,'Profile & Settings',await profilePage(req,one('SELECT * FROM users WHERE id=?',u.id)),'Name must be between 2 and 80 characters.'));return;}run('UPDATE users SET full_name=? WHERE id=?',name,u.id);await persistMongoAccount(u.id);await activity(u.id,'profile','Updated display name');redirect(res,'/profile?updated=name');}return;}
if(path==='/profile/username'&&req.method==='POST'){const u=guard(req,res,'user');if(u){const username=String(data.username||'').trim();if(!/^[A-Za-z0-9_.-]{3,24}$/.test(username)){send(res,400,layout(req,'Profile & Settings',await profilePage(req,one('SELECT * FROM users WHERE id=?',u.id)),'Username must be 3–24 letters, numbers, dots, dashes, or underscores.'));return;}if(one('SELECT id FROM users WHERE lower(username)=lower(?) AND id<>?',username,u.id)){send(res,409,layout(req,'Profile & Settings',await profilePage(req,one('SELECT * FROM users WHERE id=?',u.id)),'That username is already taken.'));return;}run('UPDATE users SET username=? WHERE id=?',username,u.id);await persistMongoAccount(u.id);await activity(u.id,'profile','Updated username');redirect(res,'/profile?updated=username');}return;}
if(path==='/profile/password'&&req.method==='POST'){const u=guard(req,res,'user');if(u){const account=one('SELECT password_hash FROM users WHERE id=?',u.id),current=String(data.current_password||''),next=String(data.new_password||''),confirm=String(data.confirm_password||'');let error=!verify(current,account.password_hash)?'Current password is incorrect.':next.length<10?'New password must be at least 10 characters.':next!==confirm?'New passwords do not match.':verify(next,account.password_hash)?'Choose a password different from your current one.':'';if(error){send(res,400,layout(req,'Profile & Settings',await profilePage(req,one('SELECT * FROM users WHERE id=?',u.id)),error));return;}run('UPDATE users SET password_hash=? WHERE id=?',hash(next),u.id);await persistMongoAccount(u.id);await activity(u.id,'profile','Changed account password');redirect(res,'/profile?updated=password');}return;}
if(path==='/admin'&&req.method==='GET'){if(guard(req,res,'admin')){const welcome=url.searchParams.get('welcome')==='1'?loginWelcome():'';send(res,200,layout(req,'Admin overview',await adminHomeV2()+welcome));}return;}
if(path==='/admin/scams'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Scam information',adminScams(req)));return;}
if(path==='/admin/scams/new'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Add scam guide',`<section class="section narrow"><p class="eyebrow">CONTENT</p><h1>New scam guide</h1>${scamFields(req)}</section>`));return;}
let m=path.match(/^\/admin\/scams\/(\d+)\/edit$/);if(m&&req.method==='GET'){if(guard(req,res,'admin')){const x=one('SELECT * FROM scams WHERE id=?',+m[1]);send(res,x?200:404,layout(req,'Edit scam',x?`<section class="section narrow"><h1>Edit scam guide</h1>${scamFields(req,x)}</section>`:'<h1>Not found</h1>'));}return;}
if(path==='/admin/scams/save'&&req.method==='POST'){const u=guard(req,res,'admin');if(u){const vals=[data.title,data.category,data.description,data.warning_signs,data.prevention_tips,data.status];if(vals.slice(0,5).some(x=>!x?.trim()))throw Error('Required fields are missing');if(data.id)run('UPDATE scams SET title=?,category=?,description=?,warning_signs=?,prevention_tips=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',...vals,+data.id);else run('INSERT INTO scams(title,category,description,warning_signs,prevention_tips,status) VALUES(?,?,?,?,?,?)',...vals);await activity(u.id,'content','Saved scam information');redirect(res,'/admin/scams');}return;}
m=path.match(/^\/admin\/scams\/(\d+)\/delete$/);if(m&&req.method==='POST'){const u=guard(req,res,'admin');if(u){run('DELETE FROM scams WHERE id=?',+m[1]);await activity(u.id,'content','Deleted scam information');redirect(res,'/admin/scams');}return;}
if(path==='/admin/news'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Cybercrime news',adminNews(req)));return;}
if(path==='/admin/news/new'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Add news',`<section class="section narrow"><h1>New cybercrime news</h1>${newsFields(req)}</section>`));return;}
m=path.match(/^\/admin\/news\/(\d+)\/edit$/);if(m&&req.method==='GET'){if(guard(req,res,'admin')){const x=one('SELECT * FROM news WHERE id=?',+m[1]);send(res,x?200:404,layout(req,'Edit news',x?`<section class="section narrow"><h1>Edit news</h1>${newsFields(req,x)}</section>`:'<h1>Not found</h1>'));}return;}
if(path==='/admin/news/save'&&req.method==='POST'){const u=guard(req,res,'admin');if(u){const video=String(data.video_url||'').trim(),topic=String(data.topic||'General').trim()||'General';if(!data.title||!data.content||!data.source_name||!/^https?:\/\//i.test(data.source_url||'')||(video&&!/^https:\/\//i.test(video)))throw Error('Title, content, a valid source URL, and an https video URL are required');const v=[data.title,topic,data.description,data.content,data.source_name,data.source_url,video,data.image||'',data.publication_date,data.status];if(data.id)run('UPDATE news SET title=?,topic=?,description=?,content=?,source_name=?,source_url=?,video_url=?,image=?,publication_date=?,status=? WHERE id=?',...v,+data.id);else run('INSERT INTO news(title,topic,description,content,source_name,source_url,video_url,image,publication_date,status) VALUES(?,?,?,?,?,?,?,?,?,?)',...v);await activity(u.id,'content','Saved cybercrime news');redirect(res,'/admin/news');}return;}
m=path.match(/^\/admin\/news\/(\d+)\/delete$/);if(m&&req.method==='POST'){const u=guard(req,res,'admin');if(u){run('DELETE FROM news WHERE id=?',+m[1]);await activity(u.id,'content','Deleted cybercrime news');redirect(res,'/admin/news');}return;}
if(path==='/admin/quizzes'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Quizzes',adminQuizzes(req)));return;}
if(path==='/admin/quizzes/new'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Create quiz',`<section class="section narrow"><h1>New quiz</h1>${quizFields(req)}</section>`));return;}
m=path.match(/^\/admin\/quizzes\/(\d+)\/edit$/);if(m&&req.method==='GET'){if(guard(req,res,'admin')){const x=one('SELECT * FROM quizzes WHERE id=?',+m[1]);send(res,x?200:404,layout(req,'Edit quiz',x?`<section class="section narrow"><h1>Edit quiz</h1>${quizFields(req,x)}</section>`:'<h1>Not found</h1>'));}return;}
if(path==='/admin/quizzes/save'&&req.method==='POST'){if(guard(req,res,'admin')){if(!data.title?.trim())throw Error('Quiz title is required');if(data.id)run('UPDATE quizzes SET title=?,description=?,status=? WHERE id=?',data.title,data.description||'',data.status,+data.id);else run('INSERT INTO quizzes(title,description,status) VALUES(?,?,?)',data.title,data.description||'',data.status);redirect(res,'/admin/quizzes');}return;}
m=path.match(/^\/admin\/quizzes\/(\d+)\/delete$/);if(m&&req.method==='POST'){if(guard(req,res,'admin')){run('DELETE FROM quizzes WHERE id=?',+m[1]);redirect(res,'/admin/quizzes');}return;}
m=path.match(/^\/admin\/quizzes\/(\d+)\/questions$/);if(m&&req.method==='GET'){if(guard(req,res,'admin')){const id=+m[1],quiz=one('SELECT * FROM quizzes WHERE id=?',id);if(!quiz){send(res,404,layout(req,'Quiz not found','<h1>Quiz not found</h1>'));return;}const csrf=tokenFor(req),rows=q('SELECT * FROM questions WHERE quiz_id=?',id).map(x=>`<tr><td>${esc(x.question)}</td><td>${esc(x.correct)}</td><td>${actions(`/admin/questions`,x.id,csrf)}</td></tr>`).join('');send(res,200,layout(req,'Quiz questions',`<section class="section"><p class="eyebrow">${esc(quiz.title)}</p><h1>Questions</h1><div class="section-head"><p>Add and manage multiple choice questions.</p><a class="button" href="/admin/quizzes/${id}/questions/new">Add question</a></div>${table(['Question','Answer key','Actions'],rows)}<p><a href="/admin/quizzes"> Back to quizzes</a></p></section>`));}return;}
m=path.match(/^\/admin\/quizzes\/(\d+)\/questions\/new$/);if(m&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'New question',`<section class="section narrow"><h1>New question</h1>${questionFields(req,+m[1])}</section>`));return;}
m=path.match(/^\/admin\/questions\/(\d+)\/edit$/);if(m&&req.method==='GET'){if(guard(req,res,'admin')){const x=one('SELECT * FROM questions WHERE id=?',+m[1]);send(res,x?200:404,layout(req,'Edit question',x?`<section class="section narrow"><h1>Edit question</h1>${questionFields(req,x.quiz_id,x)}</section>`:'<h1>Not found</h1>'));}return;}
m=path.match(/^\/admin\/quizzes\/(\d+)\/questions\/save$/);if(m&&req.method==='POST'){if(guard(req,res,'admin')){const quizId=+m[1],v=[data.question,data.a,data.b,data.c,data.d,data.correct,data.explanation||'',data.category||'General'];if(v.slice(0,5).some(x=>!x?.trim()))throw Error('All question fields are required');if(data.id)run('UPDATE questions SET question=?,a=?,b=?,c=?,d=?,correct=?,explanation=?,category=? WHERE id=? AND quiz_id=?',...v,+data.id,quizId);else run('INSERT INTO questions(quiz_id,question,a,b,c,d,correct,explanation,category) VALUES(?,?,?,?,?,?,?,?,?)',quizId,...v);redirect(res,`/admin/quizzes/${quizId}/questions`);}return;}
m=path.match(/^\/admin\/questions\/(\d+)\/delete$/);if(m&&req.method==='POST'){if(guard(req,res,'admin')){const x=one('SELECT quiz_id FROM questions WHERE id=?',+m[1]);if(x)run('DELETE FROM questions WHERE id=?',+m[1]);redirect(res,x?`/admin/quizzes/${x.quiz_id}/questions`:'/admin/quizzes');}return;}
if(path==='/admin/users'&&req.method==='GET'){if(guard(req,res,'admin')){const s=(url.searchParams.get('q')||'').trim(),rows=q('SELECT id,full_name,email,username,role,status,created_at FROM users WHERE full_name LIKE ? OR email LIKE ? OR username LIKE ? ORDER BY created_at DESC',`%${s}%`,`%${s}%`,`%${s}%`).map(x=>`<tr><td><b>${esc(x.full_name)}</b><br><small>${esc(x.email)} · @${esc(x.username)}</small></td><td>${esc(x.role)}</td><td><span class="badge ${x.status}">${x.status}</span></td><td>${esc(x.created_at)}</td><td>${x.role==='user'?form(req,`/admin/users/${x.id}/status`,`${select('status','',x.status,[['active','Active'],['suspended','Suspended']])}`,'Update status'):'Admin account protected'}</td></tr>`).join('');send(res,200,layout(req,'Users',`<section class="section"><p class="eyebrow">ACCOUNTS</p><h1>Manage users</h1><form class="search" method="get"><input name="q" placeholder="Search name, email, or username" value="${esc(s)}"><button class="button small">Search</button></form>${table(['User','Role','Status','Joined','Manage access'],rows)}</section>`));}return;}
m=path.match(/^\/admin\/users\/(\d+)\/status$/);if(m&&req.method==='POST'){const u=guard(req,res,'admin');if(u){if(!['active','suspended'].includes(data.status))throw Error('Invalid account status');run("UPDATE users SET status=? WHERE id=? AND role='user'",data.status,+m[1]);await persistMongoAccount(+m[1]);await activity(u.id,'account','Updated user account status');redirect(res,'/admin/users');}return;}
if(path==='/admin/reports'&&req.method==='GET'){if(guard(req,res,'admin'))send(res,200,layout(req,'Reports',await adminReportsPage(req)));return;}
if(path==='/scams'&&req.method==='GET'){send(res,200,layout(req,'Scam awareness',publicScamsV2(req)));return;}
m=path.match(/^\/scams\/(\d+)$/);if(m&&req.method==='GET'){const x=one("SELECT * FROM scams WHERE id=? AND status='published'",+m[1]);send(res,x?200:404,layout(req,'Scam guide',x?globalThis.CyberWiseViews.scamArticle(x):'<section class="section"><h1>Guide not found</h1><a href="/scams">Browse guides</a></section>'));return;}
if(path==='/news'&&req.method==='GET'){send(res,200,layout(req,'Cybercrime news',publicNewsV2(req)));return;}
m=path.match(/^\/news\/(\d+)$/);
if(m&&req.method==='GET'){
 const x=one("SELECT * FROM news WHERE id=? AND status='published'",+m[1]);
 const article=x?globalThis.CyberWiseViews.newsArticle(newsApiItem(x)):'<section class="section"><h1>Article not found</h1><a href="/news">Browse news</a></section>';
 send(res,x?200:404,layout(req,'News article',article));
 return;
}
if(path==='/quiz'&&req.method==='GET'){const user=currentUser(req);if(!user){send(res,200,layout(req,'Knowledge quiz',`<section class="section"><p class="eyebrow">KNOWLEDGE CHECK</p><h1>Practice safer choices</h1><p class="lead">Sign in to submit answers and save your results.</p><a class="button" href="/login">Sign in</a></section>`));return;}send(res,200,layout(req,'Knowledge quiz',await quizCatalogPage(user)));return;}
m=path.match(/^\/quiz\/(\d+)$/);if(m&&req.method==='GET'){const u=guard(req,res,'user');if(u){const quiz=one("SELECT * FROM quizzes WHERE id=? AND status='published'",+m[1]),progress=await courseProgress(u.id);if(quiz?.course_level&&quiz.course_level>progress.unlockedLevel){send(res,403,layout(req,'Level locked',`<section class="section"><p class="eyebrow">COURSE PATH</p><h1>Clear the previous level first.</h1><p>Levels unlock in order. Score at least ${COURSE_PASS_PERCENTAGE}% on the current level to continue.</p><a class="button" href="/quiz">Back to the course path</a></section>`));return;}const rows=quiz?q('SELECT id,api_key,question,a,b,c,d FROM questions WHERE quiz_id=? ORDER BY id',quiz.id):[],available=Boolean(quiz&&rows.length),body=available?globalThis.CyberWiseViews.quizPage({quiz,questions:rows.map(row=>{const courseQuestion=courseQuestionByKey.get(row.api_key);const useTagalog=u.language==='tl'&&courseQuestion?.question_tl;return {id:row.id,question:useTagalog?courseQuestion.question_tl:row.question,choices:useTagalog?courseQuestion.choices_tl:{A:row.a,B:row.b,C:row.c,D:row.d},isTagalog:Boolean(useTagalog)};}),passPercentage:COURSE_PASS_PERCENTAGE,csrf:tokenFor(req)}):'<section class="section"><h1>Quiz unavailable</h1></section>';send(res,available?200:404,layout(req,'Take quiz',body));}return;}
m=path.match(/^\/quiz\/(\d+)\/submit$/);if(m&&req.method==='POST'){
 const u=guard(req,res,'user');if(!u)return;
 const id=Number(m[1]),quiz=one("SELECT * FROM quizzes WHERE id=? AND status='published'",id),questions=quiz?q('SELECT id,api_key,question,a,b,c,d,correct,explanation,explanation_tl FROM questions WHERE quiz_id=? ORDER BY id',id):[];
 if(!questions.length){send(res,404,layout(req,'Quiz unavailable','<h1>Quiz unavailable</h1>'));return;}
 if(quiz.course_level&&(await courseProgress(u.id)).unlockedLevel<quiz.course_level){send(res,403,layout(req,'Level locked',`<section class="section"><h1>Clear the previous level first.</h1><a class="button" href="/quiz">Back to the course path</a></section>`));return;}
 const answers=Object.fromEntries(questions.map(question=>[question.api_key,data[`q_${question.id}`]]));
 const result=await recordApiQuizResult(u,quiz,questions,answers);
 const courseMessage=quiz.course_level
  ?result.percentage>=COURSE_PASS_PERCENTAGE
   ?result.newly_completed
    ?`Level cleared! You earned ${result.xp_earned} XP.${result.unlocked_level<=COURSE_LEVELS.length?` Level ${result.unlocked_level} is now open.`:' You cleared the full course.'}`
    :'You cleared this level earlier, so no extra level XP was awarded.'
   :`You need at least ${COURSE_PASS_PERCENTAGE}% to clear this level and unlock the next one.`
  :`You earned ${result.xp_earned} XP for correct answers.`;
 const courseNoticeClass=`course-result-notice ${quiz.course_level&&result.percentage<COURSE_PASS_PERCENTAGE?'needs-retry':'is-cleared'}${result.newly_completed?' is-newly-completed':''}`;
 const courseNotice=`<section class="${courseNoticeClass}"><b>${quiz.course_level?(result.percentage>=COURSE_PASS_PERCENTAGE?'LEVEL CLEARED':'LEVEL NOT CLEARED'):`+${result.xp_earned} XP`}</b><p>${esc(courseMessage)}</p></section>`;
 const review=result.review.map((item,index)=>`<article class="answer-review ${item.is_correct?'is-correct':'is-incorrect'}"><div class="review-label">${item.is_correct?'✓ Correct answer':'! Review this one'} <span>QUESTION ${String(index+1).padStart(2,'0')}</span></div><h3>${esc(item.question)}</h3><p>Your answer: <b>${esc(item.selected_text||'No answer selected')}</b></p>${item.is_correct?'':`<p>Best answer: <b>${esc(item.correct_text)}</b></p>`}<div class="why-box"><b>Why it matters</b><p${u.language==='tl'&&item.explanation?' data-no-translate':''}>${esc(item.explanation)}</p></div></article>`).join('');
 send(res,200,layout(req,'Quiz results',`<section class="result"><p class="eyebrow">QUIZ COMPLETE</p><div class="score-ring">${result.percentage}<small>%</small></div><h1>${result.percentage>=80?'Excellent work!':result.percentage>=50?'Good progress!':'Keep learning!'}</h1><p>${esc(quiz.title)}</p>${courseNotice}<div class="result-grid"><div><b>${questions.length}</b><span>Total questions</span></div><div><b>${result.correct}</b><span>Correct</span></div><div><b>${questions.length-result.correct}</b><span>Incorrect</span></div><div><b>${result.correct}/${questions.length}</b><span>Final score</span></div></div><a class="button" href="/quiz">Continue learning</a></section><section class="review-section"><div class="panel-heading"><div><p class="eyebrow">LEARN FROM EACH ROUND</p><h2>Answer review</h2></div><span class="path-meta">${questions.length} questions</span></div>${review}</section>`));
 return;
}
m=path.match(/^\/quiz\/(\d+)\/answer-check$/);if(m&&req.method==='POST'){const u=currentUser(req),quizId=+m[1],questionId=Number(data.question_id),answer=data.answer;if(!u||u.role!=='user'){sendJson(res,401,{error:'Sign in again to check your answer.'});return;}if(!Number.isSafeInteger(questionId)||!['A','B','C','D'].includes(answer)){sendJson(res,400,{error:'Choose a valid answer before continuing.'});return;}const quiz=one("SELECT course_level FROM quizzes WHERE id=? AND status='published'",quizId),x=one('SELECT q.a,q.b,q.c,q.d,q.correct,q.explanation,q.explanation_tl,q.api_key FROM questions q WHERE q.id=? AND q.quiz_id=?',questionId,quizId);if(!quiz||!x){sendJson(res,404,{error:'That quiz question is no longer available.'});return;}if(quiz.course_level&&(await courseProgress(u.id)).unlockedLevel<quiz.course_level){sendJson(res,403,{error:'Complete the previous course level first.'});return;}sendJson(res,200,{isCorrect:answer===x.correct,correctAnswer:`${x.correct}. ${x[x.correct.toLowerCase()]}`,explanation:x.explanation||'Review this signal and take a moment to verify before acting.',explanation_tl:x.explanation_tl||'',tagalog_voiceover_key:x.api_key,tagalog_correct_voiceovers:answer===x.correct&&u.language==='tl'&&/^course-\d+-\d+$/.test(x.api_key||'')?TAGALOG_CORRECT_VOICEOVERS:[]});return;}
if(path==='/quiz/speech'&&req.method==='POST'){const u=currentUser(req);if(!u||u.role!=='user'){sendJson(res,401,{error:'Sign in again to use quiz speech.'});return;}try{sendJson(res,200,await makeQuizSpeechClip(u.id,data.text,u.language,data.voiceover_key));}catch(error){if(error instanceof ApiError){sendJson(res,error.status,{error:error.message});return;}throw error;}return;}
if(req.method==='GET'&&path!='/favicon.ico'){send(res,404,layout(req,'Not found','<section class="section"><p class="eyebrow">404</p><h1>We could not find that page.</h1><a href="/">Return home</a></section>'));return;}
send(res,405,layout(req,'Not allowed','<h1>Method not allowed</h1>'));
}catch(e){console.error(e);if(!res.headersSent)send(res,400,layout(req,'Request error',`<section class="section"><h1>We could not save that change.</h1><p>${esc(e.message)}</p><a href="/">Return home</a></section>`));else res.end();}});
console.log('CyberWise startup dependencies ready; database '+DB_PATH);if(process.env.CYBERWISE_DISABLE_NEWS_REFRESH!=='1'){refreshLatestCyberNews().catch(error=>console.error('Cybercrime headline refresh failed:',error));const timer=setInterval(()=>refreshLatestCyberNews().catch(error=>console.error('Cybercrime headline refresh failed:',error)),30*60*1000);timer.unref();}}
main();
const PROFILE_AVATARS=[['pnp','PNP Police Officer',8],['bfp','BFP Firefighter',6],['bjmp','BJMP Jail Officer',7],['security','Security Guard',2],['nbi','NBI Investigator',10],['traffic','Traffic Enforcer',4],['coastguard','Coast Guard Officer',9],['tanod','Barangay Tanod',3],['detective','Detective',11],['cybercrime','Cybercrime Investigator',12],['responder','Emergency Responder',5],['civilian','Regular Civilian',1]];
for(const user of q("SELECT id,avatar_id FROM users WHERE role='user'")){const avatar=PROFILE_AVATARS.find(([id])=>id===user.avatar_id),progress=await learnerProgress(user.id);if(!avatar||avatar[2]>progress.level)run("UPDATE users SET avatar_id='civilian' WHERE id=?",user.id);}
async function profilePage(req,user){
 const progress=await learnerProgress(user.id),avatars=PROFILE_AVATARS.map(([id,name,required_level],index)=>({id,name,required_level,unlocked:required_level<=progress.level,image:`/avatar-${String(index+1).padStart(2,'0')}.png`}));
 return globalThis.CyberWiseViews.profilePage({user,avatars,level:progress.level,csrf:tokenFor(req)});
}












