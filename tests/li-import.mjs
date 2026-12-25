// LinkedIn export import, whole run on a local SQLite copy with made-up people: node --no-warnings tests/li-import.mjs   (Andy 25 Dec 2026)
import {DatabaseSync} from 'node:sqlite';import assert from 'assert';import {createRequire} from 'module';
const L=createRequire(import.meta.url)('../li-import.js'),db=new DatabaseSync(':memory:'),ME='https://www.linkedin.com/in/atshannon1',U=s=>'https://www.linkedin.com/in/'+s+'/';
db.exec(`CREATE TABLE firms(id,name,merged_into,archived_at);CREATE TABLE people(id,name,firm_id,merged_into,archived_at);CREATE TABLE identities(kind,value,person_id,is_primary,src,added_at,PRIMARY KEY(kind,value));CREATE TABLE touches(id PRIMARY KEY,at,channel,dir,firm_id,summary,quote,url,src,src_id,thread_id,status,created_at,UNIQUE(src,src_id));CREATE TABLE touch_people(touch_id,person_id,role,PRIMARY KEY(touch_id,person_id));CREATE TABLE changes(at,who,entity,entity_id,field,old,new,why);CREATE TABLE page_prefs(key PRIMARY KEY,json,at);CREATE TABLE contact_sugg(email PRIMARY KEY,name,domain,firm_id,firm_guess,status,created_at,updated_at);CREATE TABLE contact_sugg_msgs(msg_id,email,dir,at,subject,known,PRIMARY KEY(msg_id,email));
CREATE TABLE li_messages(id INTEGER PRIMARY KEY AUTOINCREMENT,conversation_id,conversation_title,sender_name,sender_url,recipient_names,recipient_urls,at,subject,content,content_hash,folder,attachments,is_draft,dir,other_url,other_name,touch_id,src,imported_at,UNIQUE(conversation_id,at,sender_url,content_hash));
INSERT INTO firms VALUES('f1','Alpha',NULL,NULL),('f2','Beta',NULL,NULL);
INSERT INTO people VALUES('p1','Ann One','f1',NULL,NULL),('p2','Bob Two','f2',NULL,NULL),('p3','Cat Three','f1',NULL,NULL),('p4','Dan Four','f2',NULL,NULL);
INSERT INTO identities(kind,value,person_id) VALUES('li','${U('ann-one')}','p1'),('li','${U('bob-two-cfa')}','p2'),('li','${U('dan-four-other')}','p4');
INSERT INTO touches(id,at,channel,dir,firm_id,summary,quote,src,src_id,thread_id) VALUES('li_x1','2026-05-01T10:00:00Z','li','in','f1','','${'a'.repeat(200)}','ll','x1','li_2-A'),('li_x2','2026-05-02T10:00:00Z','li','out','f2','','Hi Bob','ll','x2','li_2-B');`);
const run=st=>{db.exec('BEGIN');const o=st.map(([q,p])=>{const s=db.prepare(q),a=(p||[]).map(v=>v==null?null:String(v));return /^\s*select/i.test(q)?s.all(...a):(s.run(...a),[])});db.exec('COMMIT');return o},one=q=>db.prepare(q).get();
const row=(c,f,fu,t,tu,d,x,k={})=>({'CONVERSATION ID':c,'CONVERSATION TITLE':'',FROM:f,'SENDER PROFILE URL':fu,TO:t,'RECIPIENT PROFILE URLS':tu,DATE:d+' UTC',SUBJECT:'',CONTENT:x,FOLDER:k.f||'INBOX',ATTACHMENTS:'','IS MESSAGE DRAFT':k.d||'No'});
const A=['Andy Shannon',ME],u=s=>'https://www.linkedin.com/in/'+s,out=(c,n,s,d,x,k)=>row(c,...A,n,u(s),d,x,k),inn=(c,n,s,d,x,k)=>row(c,n,u(s),...A,d,x,k);
const rows=[out('2-A','Ann One','ann-one','2026-05-01 10:00:00','a'.repeat(300)),              // LeadLoft: cut at 200 and marked as hers; it was his
 out('2-B','Bob Two','bob-two','2026-05-02 10:00:00','Hi Bob'),inn('2-B','Bob Two','bob-two','2026-05-03 10:00:00','Hi "Andy",\nline 2'),   // new address, LeadLoft had the chat at his firm
 inn('2-C','Cat Three','cat-three','2026-06-01 10:00:00','no address saved'),                       // name only, no address saved
 inn('2-D','Dan Four','dan-four','2026-06-02 10:00:00','a namesake'),out('2-D','Dan Four','dan-four','2026-06-03 10:00:00','reply'),        // same name, other address: a question, never filed
 out('2-E','Eve Five','eve-five','2026-06-04 10:00:00','unsent',{d:'Yes'}),inn('2-F','Sam Spam','sam-spam','2026-06-05 10:00:00','buy',{f:'SPAM'}),out('2-F','Sam Spam','sam-spam','2026-06-05 11:00:00','no',{f:'SPAM'})];
const state=()=>{const [ids,people,touches,r,mx]=run(L.STATE);return {ids,people,touches,run:r,since:mx[0]&&mx[0].last?new Date(Date.parse(mx[0].last)-60*864e5).toISOString():undefined,have:run([["SELECT conversation_id,at,content_hash FROM li_messages",[]]])[0]}};
const go=(r,s)=>{const p=L.plan(r,[{URL:u('dan-four'),COMPANY:'Gamma Capital',POSITION:'CIO'}],state());L.steps(p,s).forEach(x=>run(x[1]));return p};
let p=go(rows,'2026-12-01 10:00:00');
assert.equal(one("SELECT COUNT(*) n FROM li_messages").n,9);
const x1=one("SELECT * FROM touches WHERE id='li_x1'");assert.equal(x1.quote.length,300);assert.equal(x1.dir,'out');assert.equal(x1.summary.length,80);
assert.equal(one("SELECT person_id p FROM touch_people WHERE touch_id='li_x1'").p,'p1');assert.equal(one("SELECT person_id p FROM touch_people WHERE touch_id='li_x2'").p,'p2');
assert.equal(one("SELECT COUNT(*) n FROM touches WHERE src='li-export'").n,2);assert.equal(one("SELECT quote q FROM touches WHERE thread_id='li_2-B' AND src='li-export'").q,'Hi "Andy",\nline 2');
assert.deepEqual(p.newId.map(x=>x.p).sort(),['p2','p3']);assert.equal(p.ask,1);
assert.deepEqual({...one("SELECT email,firm_guess FROM contact_sugg")},{email:U('dan-four'),firm_guess:'Gamma Capital'});assert.equal(one("SELECT COUNT(*) n FROM contact_sugg").n,1);
// again: nothing doubles
const n=one("SELECT COUNT(*) n FROM touches").n;p=go(rows,'2026-12-02 10:00:00');assert.equal(p.rows.length,0);assert.equal(one("SELECT COUNT(*) n FROM touches").n,n);
// a message the daily run saved (time to the minute) is made exact by the next export, not doubled
run([["INSERT INTO li_messages(conversation_id,sender_url,at,content,content_hash,dir,other_url,src,imported_at) VALUES('2-A',?,'2026-06-10T09:01:00Z','See you','r1','in',?,'li-run','x')",[U('ann-one'),U('ann-one')]],...L.FILE('2026-06-10 09:05:00')]);
assert.equal(one("SELECT src FROM touches WHERE quote='See you'").src,'li-run');
p=go([...rows,inn('2-A','Ann One','ann-one','2026-06-10 09:01:42','See you')],'2026-12-03 10:00:00');
assert.equal(one("SELECT COUNT(*) n FROM li_messages WHERE content='See you'").n,1);assert.equal(one("SELECT COUNT(*) n,MAX(at) at FROM touches WHERE quote='See you'").n,1);assert.equal(one("SELECT at FROM touches WHERE quote='See you'").at,'2026-06-10T09:01:42Z');
// stopped half way: a second Check and Import finishes it
db.exec("DELETE FROM page_prefs;DELETE FROM touch_people WHERE touch_id LIKE 'li_m%';DELETE FROM touches WHERE src='li-export';UPDATE li_messages SET touch_id=NULL WHERE touch_id LIKE 'li_m%' AND src='export' AND content<>'See you'");go(rows,'2026-12-04 10:00:00');assert.equal(one("SELECT COUNT(*) n FROM touches WHERE src='li-export'").n,2);
assert.equal(L.csv('a,b\n"x ""y"", z","1\n2"\n').length,2);console.log('li-import PASS');
