import { readFileSync } from 'node:fs';
import { MongoClient } from 'mongodb';
const uri=readFileSync('.env','utf8').split(/\r?\n/).find(x=>x.startsWith('MONGODB_URI='))?.slice(12).trim();
if(!uri||uri.includes('<db_password>')){console.log('MONGODB_URI missing or contains placeholder');process.exit(2)}
const client=new MongoClient(uri,{serverSelectionTimeoutMS:10000,connectTimeoutMS:8000});
try{await client.connect();await client.db('admin').command({ping:1});console.log('MongoDB Atlas ping succeeded')}catch(e){console.log(`MongoDB ping failed: ${e.name}; ${e.code||'no code'}; ${e.message.split('\n')[0].slice(0,180)}`);process.exitCode=1}finally{await client.close().catch(()=>{})}
