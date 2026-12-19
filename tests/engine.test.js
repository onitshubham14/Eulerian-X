import test from 'node:test';
import assert from 'node:assert/strict';
import {buildGraph,findings,localAnswer,mentionsStrain,monthlySignals,parseCSV,parseImport,publicRecords,storyMarkdown} from '../src/engine.js';
const fixtures=parseImport('2026-11-01: Project shipped without overtime.\n2026-03-04: Focus helped us make progress.\n2026-03-05: Focus helped but we were exhausted.','test.txt',false);
test('privacy removes original text and derived evidence from every output',()=>{
 const secret={id:'secret-id',date:'2026-03-04',title:'SECRET_TITLE',text:'SECRET_VALUE exhausted launch focus team meeting',private:true,source:'SECRET_FILE',locator:'SECRET_ROW'};
 const rows=[...fixtures,secret];
 const outputs=[publicRecords(rows),buildGraph(rows),findings(rows),monthlySignals(rows),localAnswer('exhausted',rows),storyMarkdown(rows,2026)];
 for(const out of outputs)assert.doesNotMatch(JSON.stringify(out),/SECRET_|secret-id/);
 const publicBefore={...secret,private:false};assert.match(storyMarkdown([publicBefore],2026),/SECRET_VALUE/);
 assert.doesNotMatch(storyMarkdown([secret],2026),/SECRET_VALUE/);
 assert.deepEqual(publicRecords([{text:'missing privacy'},{text:'private string',private:'false'}]),[]);
});
test('graph edges always point to shareable original records',()=>{
 const graph=buildGraph(fixtures),ids=new Set(publicRecords(fixtures).map(r=>r.id));
 assert.ok(graph.edges.length>0);for(const edge of graph.edges)for(const id of edge.sourceIds)assert.ok(ids.has(id));
 assert.ok(findings(fixtures).every(f=>f.ids.every(id=>ids.has(id))));
});
test('CSV supports quoted commas, escaped quotes, and multiline fields',()=>{
 assert.deepEqual(parseCSV('date,note\r\n2026-03-04,"a, b\nsaid ""yes"""\r\n'),[['date','note'],['2026-03-04','a, b\nsaid "yes"']]);
 assert.throws(()=>parseCSV('"not closed'),/unclosed/);
 const records=parseImport('2026-03-04,"Food delivery",1450','expenses.csv');
 assert.equal(records.length,1);assert.equal(records[0].private,true);assert.equal(records[0].date,'2026-03-04');
});
test('imports retain provenance and handle calendar dates, folding, and invalid dates',()=>{
 const calendar=parseImport('BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;TZID=Asia/Kolkata:20260304T090000\nSUMMARY:Client review\nDESCRIPTION:A long\n  meeting\nEND:VEVENT\nEND:VCALENDAR','calendar.ics',false);
 assert.equal(calendar[0].date,'2026-03-04');assert.match(calendar[0].text,/A long meeting/);assert.equal(calendar[0].locator,'Event 1');assert.equal(calendar[0].private,false);
 assert.equal(parseImport('2026-02-30: impossible date','note.md')[0].date,'');
 assert.equal(parseImport('A note with no date','note.md')[0].date,'');
 assert.throws(()=>parseImport('[null]','bad.json'));
 assert.throws(()=>parseImport('document','file.pdf'),/Supported formats/);
});
test('story is scoped to selected year, excluding conversation and private-only findings',()=>{
 const rows=[...fixtures,{id:'future',date:'2027-03-04',text:'FUTURE_SENTINEL exhausted',title:'future',private:false}];
 assert.doesNotMatch(storyMarkdown(rows,2026),/FUTURE_SENTINEL/);
 assert.deepEqual(findings(fixtures.map(r=>({...r,private:true}))),[]);
 assert.match(localAnswer('Actually I disagree',fixtures).text,/provisional/);
 assert.deepEqual(buildGraph([]),{nodes:[],edges:[]});
});
test('explicit negation does not turn a sustainable finish into strain evidence',()=>{
 assert.equal(mentionsStrain('The project shipped without overtime.'),false);
 assert.equal(mentionsStrain('Not exhausted, but tired after meetings.'),true);
 assert.equal(monthlySignals(fixtures)[10].strain,0);
 assert.ok(!findings(fixtures).find(f=>f.id==='focus').ids.includes(fixtures[2].id));
 const rows=parseImport('2026-03-04,Project update','data.csv');assert.equal(rows.length,1);
 assert.equal(parseImport('[{"date":"2026-03-04T09:00:00Z","text":"note"}]','data.json')[0].date,'2026-03-04');
});
test('import through challenge, selected plan and privacy-safe export',()=>{
 const rows=parseImport('2026-03-04: Exhausted after launch meetings.\n2026-04-01: Focus helped us make progress.\n2026-05-01: Sentinel tired','notes.md');
 rows[0].private=rows[1].private=false;
 const first=localAnswer('Which months drained me most?',rows);
 const history=[{role:'assistant',...first}];
 assert.match(localAnswer('Why?',rows,history).text,/Exhausted after launch/);
 const revised=localAnswer('I disagree',rows,history);
 assert.equal(revised.findingId,'strain');
 const story=storyMarkdown(rows,2026,['strain'],[revised.findingId]);
 assert.match(story,/competing explanation/);
 assert.doesNotMatch(story,/Sentinel|Focus helped|protected focus mornings/);
 rows[0].private=true;
 assert.doesNotMatch(storyMarkdown(rows,2026),/Exhausted|Sentinel/);
});
