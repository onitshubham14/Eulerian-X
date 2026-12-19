import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {handleApi} from '../server.js';
function request(data){const req=Readable.from([JSON.stringify(data)]);req.method='POST';req.url='/api/reflect';req.headers={origin:'http://127.0.0.1:5173'};return req;}
function response(){return {status:0,body:null,writeHead(status){this.status=status;},end(body){this.body=JSON.parse(body);}};}
test('server independently excludes private records before contacting Gemini',async()=>{
 const original=globalThis.fetch;let sent;
 globalThis.fetch=async(url,opts)=>{sent=opts.body;return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({text:'Supported observation [public-id]',ids:['public-id']})}]}}]})};};
 try{const res=response();await handleApi(request({question:'What happened?',records:[{id:'private-id',private:true,text:'SECRET_VALUE'},{id:'public-id',private:false,text:'A launch shipped.',title:'Launch'}]}),res,{GEMINI_API_KEY:'test-only'});assert.equal(res.status,200);assert.doesNotMatch(sent,/SECRET_VALUE|private-id/);assert.match(sent,/public-id/);}finally{globalThis.fetch=original;}
});
test('unknown model citations are rejected',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"text":"Unfounded","ids":["made-up"]}'}]}}]})});
 try{const res=response();await handleApi(request({question:'Why?',records:[{id:'public-id',private:false,text:'Some evidence'}]}),res,{GEMINI_API_KEY:'test-only'});assert.equal(res.status,400);assert.match(res.body.error,/invalid evidence/);}finally{globalThis.fetch=original;}
});
test('cloud mode fails clearly when no key is configured',async()=>{const res=response();await handleApi(request({}),res,{});assert.equal(res.status,503);assert.match(res.body.error,/not connected/);});
