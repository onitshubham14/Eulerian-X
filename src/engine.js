import {buildKnowledgeGraph,retrieveGraphContext} from './eulerian/knowledge.js';
export const topics = [
 {id:'Launch & delivery',color:'#dca273',words:/\b(launch|shipped|milestone|deadline|prototype)\b/i},
 {id:'Workload & energy',color:'#c99aab',words:/\b(exhausted|drained|tired|overwhelmed|overtime|late night|working late)\b/i},
 {id:'Focus & boundaries',color:'#a7bca3',words:/\b(focus|boundaries|boundary|scope|priorities)\b/i},
 {id:'Rest & wellbeing',color:'#aaa7cf',words:/\b(rest|calm|walk|time off|week off|family)\b/i},
 {id:'Team & growth',color:'#90b8c5',words:/\b(team|learning|proud|celebrat|energized|progress)\b/i},
 {id:'Meetings & time',color:'#d6c18d',words:/\b(meetings|client call|reviews|calendar)\b/i},
];
export const publicRecords = records => records.filter(r => r.private === false);
export const recordTopics = r => topics.filter(t=>t.words.test(`${r.title} ${r.text}`));
// shortcut: handles explicit local negations only; use reviewed semantic analysis for complex language.
export const mentionsStrain = text => topics[1].words.test(text.replace(/\b(?:no|not|without|never)\s+(?:any\s+|feeling\s+)?(?:overtime|exhausted|drained|tired|overwhelmed|late nights?|working late)\b/gi,''));
export function buildGraph(records) {
 return buildKnowledgeGraph(records);
}
export function monthlySignals(records) {
 return Array.from({length:12},(_,i)=>{const rows=publicRecords(records).filter(r=>Number(r.date?.slice(5,7))===i+1);return {month:i,rows:rows.length,strain:rows.filter(r=>mentionsStrain(r.text)).length,positive:rows.filter(r=>/\b(calm|proud|energized|celebrated|rest|progress)\b/i.test(r.text)).length};});
}
export function findings(records) {
 const rows=publicRecords(records), result=[];
 const add=(id,kind,items,title,description,action)=>result.push({id,kind,title,description,action,ids:items.map(r=>r.id),tone:'green',confidence:'Recorded observations'});
 const releases=rows.filter(r=>r.type==='Project'&&/Node\.js v\d+\.\d+\.\d+ released/.test(r.text)).sort((a,b)=>a.date.localeCompare(b.date));
 if(releases.length)add('releases','Project log',releases,`${releases.length} Node.js release entries`,`The log spans ${releases[0].date} to ${releases.at(-1).date}. Release frequency alone cannot establish quality.`,'For the first quarter, pair each release with a seven-day review of regressions before changing release frequency.');
 const incidents=rows.filter(r=>r.type==='Project'&&r.text.includes('GitHub availability review')&&/\d+h \d+m/.test(r.text));
 if(incidents.length){
  const minutes=incidents.reduce((sum,r)=>{const [,h,m]=r.text.match(/(\d+)h (\d+)m/);return sum+60*Number(h)+Number(m)},0);
  add('incidents','Retrospective',incidents,`${minutes} combined incident minutes`,`The ${incidents.length} reported incidents may affect different services. Their combined duration does not measure individual downtime.`,'For the next three incidents, record detection, escalation and recovery times separately. Review which interval contributed most before changing alerts.');
 }
 for(const [field,unit,id] of [['minutes_asleep','minutes asleep','sleep'],['steps','steps','activity']]){
  const values=rows.filter(r=>r.type==='Activity').map(r=>[r,Number(r.text.match(new RegExp('(?:^| · )'+field+': (\\d+)(?: · |$)','i'))?.[1])]).filter(([,n])=>Number.isFinite(n));
  if(!values.length)continue;
  const mean=Math.round(values.reduce((s,[,n])=>s+n,0)/values.length);
  add(id,'Daily activity',values.map(([r])=>r),`Average of ${mean} ${unit} per recorded entry`,`${values.length} measurements. Blank fields were excluded. Wear time and missing days limit what this can tell us about overall health.`,id==='sleep'?'For four weeks, try a consistent wind-down time. Compare recorded sleep with how rested you feel each morning, and review missing nights separately.':'For four weeks, note which routines make enjoyable movement easier. Try a short walk during an available break and compare how you feel on similar days.');
 }
 const expenses=rows.filter(r=>r.type==='Expense');
 const groups=new Map();
 for(const r of expenses){
  const amount=r.text.match(/(?:^| · )amount: (-?\d+(?:\.\d+)?)(?: · |$)/i);
  const currency=r.text.match(/(?:^| · )currency: ([^·]+)/i)?.[1].trim();
  if(!amount||!currency)continue;
  if(!groups.has(currency))groups.set(currency,[]);
  groups.get(currency).push([r,Number(amount[1])]);
 }
 for(const [unit,items] of groups){
  items.sort((a,b)=>b[1]-a[1]);
  const [largest,value]=items[0];
  const total=items.reduce((s,[,n])=>s+Math.round(n*100),0)/100;
  add('expenses-'+unit,'Spending',items.map(([r])=>r),`${total} ${unit} across ${items.length} entries`,`Largest entry: ${largest.title} (${value} ${unit}) on ${largest.date}. This sample cannot establish an annual budget or affordability.`,`Review whether “${largest.title}” is a one-off or recurring expense. For the first month, track those separately before setting a budget for the next quarter.`);
 }
 const events=rows.filter(r=>r.type==='Calendar').sort((a,b)=>a.date.localeCompare(b.date));
 if(events.length){
  const months=new Map();
  for(const r of events){const key=r.date.slice(0,7);months.set(key,(months.get(key)||0)+1);}
  const [month,count]=[...months].sort((a,b)=>b[1]-a[1])[0];
  add('events','Calendar',events,`${count} calendar entries in ${month}`,`One of the busiest recorded months by event count. The calendar covers ${months.size} months and does not establish how demanding those days were.`,`Before month ${month.slice(5)} next year, check which events recur and reserve preparation time for confirmed dates. Review conflicts one week ahead.`);
 }
 const journal=rows.filter(r=>r.type==='Journal'&&events.some(e=>e.date===r.date));
 if(journal.length)add('journal','Journal and calendar',[...journal,...events.filter(e=>journal.some(r=>r.date===e.date))],`${journal.length} journal entries coincide with calendar events`,`The first matching entry is dated ${journal[0].date}. Calendar entries derived from a diary are not independent confirmation.`,'After each scheduled event for one month, write down what helped and what felt difficult. Compare those notes before repeating the same commitments.');
 const strain=rows.filter(r=>mentionsStrain(r.text)), focus=rows.filter(r=>/focus|clear scope|scope stayed stable/i.test(r.text)&&/shipped|proud|progress|helped/i.test(r.text)&&!mentionsStrain(r.text)), meeting=rows.filter(r=>topics[5].words.test(r.text)&&mentionsStrain(r.text));
 if(strain.length) {
  const months=monthlySignals(rows).filter(m=>m.strain).sort((a,b)=>b.strain-a.strain).slice(0,2);
  const names=months.map(m=>new Date(2026,m.month,1).toLocaleString('en',{month:'long'}));
  const launchOverlap=strain.filter(r=>topics[0].words.test(r.text)).length;
  result.push({id:'strain',kind:'A pattern to notice',title:names.length?`${names.join(' and ')} had the most strain mentions.`:'Some records point to strain.',description:`${strain.length} records mention fatigue, overtime, or late work. ${launchOverlap?`${launchOverlap} also mention delivery or deadlines; this overlap is a signal to investigate, not proof of cause.`:'The records do not establish why. Missing context could change this interpretation.'}`,ids:strain.map(r=>r.id),tone:'rose',confidence:'Pattern · keyword-based',action:launchOverlap?'Before the next delivery milestone, agree on a scope limit and review workload every Friday for four weeks. Track late evenings; revisit the plan if they do not decrease.':'For four weeks, note what happened before and after demanding days. Review the pattern each Friday before choosing a workload change.'});
 }
 if(focus.length) result.push({id:'focus',kind:'Something worth keeping',title:'Focus and progress appeared together.',description:`${focus.length} records pair focus or clear scope with progress. Protected time may be worth repeating, although these notes cannot isolate its effect.`,ids:focus.map(r=>r.id),tone:'green',confidence:'Association · not causation',action:'Trial two protected focus mornings each week for one month. Count completed priorities and missed blocks, then decide together whether to continue.'});
 if(meeting.length) result.push({id:'meeting',kind:'A possible blind spot',title:'A full calendar wasn’t always progress.',description:`${meeting.length} records mention both meetings and strain. Meeting duration alone cannot tell us whether the time was useful.`,ids:meeting.map(r=>r.id),tone:'gold',confidence:'Hypothesis · needs context',action:'For two weeks, review recurring meetings against their outcomes. Replace one low-value meeting with an async update and compare focus time and missed decisions.'});
 if(!result.length&&rows.length) result.push({id:'coverage',kind:'An honest starting point',title:'There is more context to uncover.',description:`${rows.length} records are available, but the local patterns do not support a strong conclusion yet. Add dated notes about outcomes, effort, and what changed.`,ids:rows.slice(0,6).map(r=>r.id),tone:'green',confidence:'Insufficient evidence',action:'For the next month, record one weekly outcome, the time it required, and a short reflection. Review those observations before setting a larger target.'});
 return result;
}
export function reviewFindings(records,disputed=[]){
 return findings(records).map(item=>disputed.includes(item.id)?{
  ...item,kind:'Contested interpretation',title:'Under review · '+item.title,
  description:'The interpretation was challenged. The following observation remains provisional. '+item.description,
  action:'For four weeks, compare days with and without '+({strain:'reported strain',focus:'protected focus time',meeting:'meetings',coverage:'documented outcomes'}[item.id]||'the recorded pattern')+'. Record one competing explanation and the outcome each week before changing the routine.'
 }:item);
}
export function localAnswer(question,records,history=[],disputed=[]) {
 const rows=publicRecords(records), insights=reviewFindings(rows,disputed), terms=question.toLowerCase().match(/[a-z]{4,}/g)||[];
 if(!rows.length)return {text:'There are no shareable records in this year yet. Add sources or change a record’s privacy setting to begin.',ids:[]};
 const previous=history.findLast(m=>m.role==='assistant'&&m.ids?.length);
 const prior=insights.find(i=>i.id===previous?.findingId)||insights.find(i=>i.ids.some(id=>previous?.ids.includes(id)));
 if(/disagree|wrong|actually|not true|instead|challenge|another explanation/i.test(question))
  return {text:prior?('I would keep this observation provisional. '+prior.description+' The records cannot settle your alternative explanation. Mark this finding under review to replace its recommendation with a comparison in the plan.'):'That interpretation is provisional. Which observation should we revisit?',ids:prior?.ids||[],findingId:prior?.id,revised:true};
 if(prior && /^(why|how so|what else|show me|tell me more|what evidence)/i.test(question)){
  const evidence=rows.filter(r=>prior.ids.includes(r.id)).slice(0,3);
  return {text:prior.description+'\n\n'+evidence.map(r=>r.date+' • '+r.text).join('\n')+'\n\n'+prior.action,ids:prior.ids,findingId:prior.id};
 }
 const subject=/sleep|rested/i.test(question)?'sleep':/steps|walk|movement|activity/i.test(question)?'activity':/expenses?|money|spend|budget|financ/i.test(question)?'expenses-':/calendar|events|schedule/i.test(question)?'events':/diary|journal/i.test(question)?'journal':null;
 let insight=subject?insights.find(i=>i.id.startsWith(subject)):/drain|tired|exhaust|month|strain/i.test(question)?insights.find(i=>i.id==='strain'):/focus|work|well|keep/i.test(question)?insights.find(i=>i.id==='focus'):null;
 if(/plan|next year|ahead|suggest/i.test(question))return {text:insights.map(i=>`${i.action} [${i.ids[0]}]`).join('\n\n')||'Add more evidence before making a plan.',ids:insights.flatMap(i=>i.ids.slice(0,1))};
 if(insight)return {findingId:insight.id,text:`${insight.title}\n\n${insight.description}\n\nA possible next step: ${insight.action}\n\nWhat else was happening at the time? Missing notes, personal context, and uneven record-keeping could change this reading.`,ids:insight.ids};
 const context=retrieveGraphContext(question,rows,4);
 const hits=context.records.filter(r=>terms.some(t=>`${r.title} ${r.text}`.toLowerCase().includes(t))||context.triples.some(e=>e.sourceIds.includes(r.id)));
 return {text:hits.length?`These passages may help answer your question:\n\n${hits.map(r=>`“${r.text}” [${r.id}]`).join('\n\n')}\n\nThis is local keyword retrieval, not a complete interpretation. Connect Gemini to reason across these sources and follow-up questions.`:'I could not find enough matching evidence. Try a specific event or topic, add a source, or connect Gemini for conversational analysis.',ids:hits.map(r=>r.id)};
}
export function storyMarkdown(records,year,accepted=[],disputed=[]) {
 const rows=publicRecords(records).filter(r=>year==='All years'||r.date.startsWith(String(year))), insights=reviewFindings(rows,disputed).filter(i=>!accepted.length||accepted.includes(i.id));
 const cited=[...new Set(insights.flatMap(i=>i.ids))];
 return `${year==='All years'?'# Independent public datasets across multiple years':'# '+year+': A year, connected'}\n\nA reflection based on ${rows.length} shareable records. Private records and conversations are excluded.\n\n${insights.map(i=>`## ${i.title}\n\n${i.description}\n\nEvidence: ${i.ids.map(id=>`[${id}]`).join(', ')}\n\n### An experiment for ${year==='All years'?'next year':Number(year)+1}\n\n${i.action}`).join('\n\n')}\n\n## What remains uncertain\n\nThese are rule-based associations, not causal conclusions. Uneven documentation can distort the picture. This review only represents the records provided.\n\n## Evidence\n\n${rows.filter(r=>cited.includes(r.id)).map(r=>`- [${r.id}] ${r.date} · ${r.source} · ${r.locator}: ${r.text}`).join('\n')}\n`;
}
export function parseCSV(text) {
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(field);field='';}else if(c==='\n'&&!quoted){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}else field+=c;}
 if(quoted)throw new Error('CSV has an unclosed quoted field.');
 if(field||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}return rows.filter(r=>r.some(c=>c.trim()));
}
function validDate(value) {
 const match=String(value??'').match(/\b(\d{4})-?(\d{2})-?(\d{2})(?=T|\b)/);if(!match)return '';
 const date=`${match[1]}-${match[2]}-${match[3]}`;const parsed=new Date(date);return !isNaN(parsed)&&parsed.toISOString().slice(0,10)===date?date:'';
}
export function parseImport(text,filename,privateFlag=true) {
 const ext=filename.split('.').pop().toLowerCase();let entries=[];
 if(ext==='csv'){const rows=parseCSV(text.replace(/^\uFEFF/,''));const hasHeader=rows[0]?.some(c=>/^(date|time|timestamp|start|title|description|note|amount)$/i.test(c.trim()));const headers=hasHeader?rows.shift():null;entries=rows.map((r,i)=>({text:r.map((v,j)=>headers?`${headers[j]||`Column ${j+1}`}: ${v}`:v).join(' · '),date:validDate(r.join(' ')),title:r[1]||`Row ${i+1}`,locator:`Row ${i+(hasHeader?2:1)}`,type:/amount|expense|cost|price/i.test(headers?.join(' ')||filename)?'Expense':'Activity'}));}
 else if(ext==='json'){let data=JSON.parse(text);if(!Array.isArray(data))data=[data];entries=data.map((r,i)=>{if(!r||typeof r!=='object')throw new Error('JSON must contain an object or an array of objects.');return {text:typeof r.text==='string'?r.text:JSON.stringify(r),title:String(r.title||r.summary||`Entry ${i+1}`),date:validDate(r.date||r.start),type:['Journal','Calendar','Expense','Project','Activity'].includes(r.type)?r.type:'Activity',locator:`Entry ${i+1}`};});}
 else if(ext==='ics'){const unfolded=text.replace(/\r?\n[ \t]/g,'');entries=[...unfolded.matchAll(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g)].map((m,i)=>{const val=key=>m[1].match(new RegExp(`^${key}(?:;[^:]*)?:(.*)$`,'m'))?.[1]?.trim().replace(/\\n/g,'\n').replace(/\\,/g,',')||'';return {date:validDate(val('DTSTART').slice(0,8)),title:val('SUMMARY')||'Calendar event',text:`${val('SUMMARY')} ${val('DESCRIPTION')} ${val('DTSTART')} – ${val('DTEND')}`,type:'Calendar',locator:`Event ${i+1}`};});}
 else if(['txt','md'].includes(ext)){entries=text.split(/\n(?=\d{4}-\d{2}-\d{2})|\n\s*\n/).filter(s=>s.trim()).map((s,i)=>({date:validDate(s),title:s.split('\n')[0].replace(/^#+\s*/, '').slice(0,70),text:s.trim(),type:/project|retro/i.test(filename)?'Project':'Journal',locator:`Passage ${i+1}`}));}
 else throw new Error('Supported formats: TXT, Markdown, CSV, JSON, and ICS. Export PDF or office documents as text first.');
 if(!entries.length)throw new Error('No readable records found in this file.');
 if(entries.length>3000)throw new Error('Please split files into fewer than 3,000 records.');
 return entries.map((r,i)=>({...r,id:`record-${crypto.randomUUID()}`,source:filename,private:privateFlag,demo:false}));
}
