// Optional one-off public metadata ingest. No callbacks to the reader or model services.
// Keep these responses outside dist and build the release with build-catalog.mjs.
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {setTimeout as pause} from 'node:timers/promises';
if (!process.argv.includes('--download')) throw Error('Use --download to collect public metadata');
const curl = process.platform === 'win32' ? 'curl.exe' : 'curl';
async function europe() {
const dir='.cache/catalog-20261221/epmc';
mkdirSync(dir,{recursive:true});
const queries=[
 ['metabolic','TITLE_ABS:"metabolic engineering"',14],
 ['synthetic','TITLE_ABS:"synthetic biology"',16],
 ['microbial','(TITLE_ABS:"microbial production" OR TITLE_ABS:"biomanufacturing" OR TITLE_ABS:"microbial cell factories" OR TITLE_ABS:"microbial cell factory" OR TITLE_ABS:"industrial biotechnology" OR TITLE_ABS:"bioproduction")',18],
 ['bioai','(TITLE_ABS:"machine learning" OR TITLE_ABS:"deep learning" OR TITLE_ABS:"language model") AND (TITLE:"protein" OR TITLE:"biology" OR TITLE:"microbial" OR TITLE:"enzyme" OR TITLE:"genome" OR TITLE:"genomics" OR TITLE:"single cell")',12],
 ['food','(TITLE_ABS:"food biotechnology" OR TITLE_ABS:"fermentation" OR TITLE_ABS:"food microbiology") AND (TITLE_ABS:"vitamin" OR TITLE_ABS:"amino acid" OR TITLE_ABS:"biotechnology" OR TITLE_ABS:"microbial" OR TITLE_ABS:"microorganism")',12]
];
const status=[];
for(const [direction,filter,n] of queries){
 const query=filter+' AND FIRST_PDATE:[2000-01-01 TO 2026-12-21]';
 let cursor='*';const meta={direction,query,pages:0,total:0,received:0};status.push(meta);
 for(let i=0;i<n;i++){
   const file=dir+'/'+direction+'-'+i+'.json';
   if(!existsSync(file)){
     const url='https://www.ebi.ac.uk/europepmc/webservices/rest/search?format=json&resultType=lite&pageSize=1000&cursorMark='+encodeURIComponent(cursor)+'&query='+encodeURIComponent(query);
     let ok=false;
     for(let retry=0;retry<3;retry++){
       try{
         const body=execFileSync(curl,['--compressed','--fail','-sS','--connect-timeout','15','--max-time','80','--max-filesize','15000000',url],{maxBuffer:15e6,stdio:['ignore','pipe','pipe']});
         const data=JSON.parse(body);
         if(!Array.isArray(data?.resultList?.result))throw Error('Invalid response');
         writeFileSync(file+'.tmp',body);renameSync(file+'.tmp',file);ok=true;break;
       }catch(e){if(String(e.stderr).includes('429')) {meta.error='429';break};if(retry===2)meta.error=String(e.stderr||e.message).slice(0,90);else await pause(2500*(retry+1));}
     }
     if(!ok)break;
     await pause(800);
   }
   const data=JSON.parse(readFileSync(file));meta.pages++;meta.total=data.hitCount;meta.received+=data.resultList.result.length;
   writeFileSync(dir+'/log.json',JSON.stringify(status,null,2));
   if(!data.nextCursorMark||data.nextCursorMark===cursor||data.resultList.result.length<1000)break;
   cursor=data.nextCursorMark;
 }
 console.log(direction,meta.received,meta.total,meta.error||'ok');
 writeFileSync(dir+'/log.json',JSON.stringify(status,null,2));
 if(meta.error==='429')break;
}
}

async function supplements() {
const dir='.cache/catalog-20261221/other';mkdirSync(dir,{recursive:true});
const sources=[
  ['crossref', ['1096-7176','2161-5063','1475-2859','2405-805X','0734-9750','0958-1669','0175-7598','0006-3592','1573-0972','0960-8524'], issn=>'https://api.crossref.org/journals/'+issn+'/works?'+new URLSearchParams({rows:1000,filter:'from-pub-date:2000-01-01,until-pub-date:2026-12-21,type:journal-article',sort:'published',order:'desc',select:'DOI,title,published,container-title,type,author'}), o=>o.message.items],
  ['openalex',['synthetic biology','industrial biotechnology','biomanufacturing','bioinformatics','food microbiology','computational biology'],q=>'https://api.openalex.org/works?'+new URLSearchParams({filter:'title.search:'+q+',from_publication_date:2000-01-01,to_publication_date:2026-12-21,type:article,is_retracted:false',select:'id,title,publication_date,doi,ids,primary_location,is_retracted,authorships',per_page:'200'}),o=>o.results],
  ['doaj',['biotechnology','bioinformatics','food microbiology','computational biology'],q=>'https://doaj.org/api/search/articles/'+encodeURIComponent('bibjson.title:"'+q+'"')+'?pageSize=100',o=>o.results],
  ['plos',['biotechnology','bioinformatics','synthetic biology','computational biology'],q=>'https://api.plos.org/search?'+new URLSearchParams({q:'title:"'+q+'" AND doc_type:full',rows:400,fl:'id,title,journal,publication_date,author',wt:'json'}),o=>o.response.docs],
];
const log=[];
for(const [s,words,url,extract] of sources){
 let failed=0,total=0;
 for(const [i,q] of words.entries()){
   const file=dir+'/'+s+'-'+i+'.json';
   try{
    const data=existsSync(file)?JSON.parse(readFileSync(file)):JSON.parse(execFileSync(curl,['--compressed','--fail','-sS','--connect-timeout','10','--max-time','45','--max-filesize','24000000',url(q)],{maxBuffer:24e6,stdio:['ignore','pipe','pipe']}));
    const rows=extract(data);
    if(!Array.isArray(rows))throw Error('no array');
    if(!existsSync(file))writeFileSync(file,JSON.stringify(data));
    log.push({s,q,count:rows.length}); total+=rows.length;
   }catch(e){const reason=String(e.stderr||e.message).slice(0,106);log.push({s,q,reason});failed++;if(/429|403|401/.test(reason)||failed>=2)break;}
   writeFileSync(dir+'/log.json',JSON.stringify(log));await pause(1500);
 }
 console.log(s,total,failed);writeFileSync(dir+'/log.json',JSON.stringify(log));
}
}

await europe();
await supplements();
