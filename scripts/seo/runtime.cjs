const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
new JSDOM(read('sitemap.xml'),{contentType:'application/xml'}).window.close();
const pages=JSON.parse(read('api/public/v1.json')).pages;let tested=0;
for(const p of pages){const html=read(p.path==='/'?'index.html':p.path.slice(1)+'index.html');if(!html.includes('/app.js'))continue;
 const d=new JSDOM(html,{url:p.url,runScripts:'outside-only',pretendToBeVisual:true}),w=d.window;w.matchMedia=()=>({matches:true,addEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.eval(['knowledge-static.js','knowledge.js','pricing-data.js','pricing-pages.js','app.js'].map(read).join('\n')); 
 assert.equal(w.document.title,p.title,p.path+' runtime title');assert.equal(w.document.querySelectorAll('h1').length,1,p.path+' one runtime heading');
 assert(w.document.querySelector('a[href="tel:+79182468852"]'),p.path+' actual master phone');
 const liveText=w.document.querySelector('main').textContent.replace(/\s+/g,' ').trim();assert(liveText.length>100,p.path+' runtime content');
 if(p.path==='/sovety/'){assert(w.document.querySelectorAll('#knowledge-results a').length>10,'Search list with links');assert(!w.document.querySelector('#knowledge-search'),'No duplicate search');const filter=w.document.querySelector('[data-kind=practice]');filter.click();assert.equal(filter.getAttribute('aria-pressed'),'true','Filters work');}
 tested++;w.close();}
// The home search has searchbox semantics and ordinary link results, not a combobox.
{
 const d=new JSDOM(read('index.html'),{url:'https://vasilico.ru/',runScripts:'outside-only',pretendToBeVisual:true}),w=d.window;
 w.matchMedia=()=>({matches:true,addEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.eval(['knowledge-static.js','knowledge.js','pricing-data.js','pricing-pages.js','app.js','discovery.js'].map(read).join('\n')+'\n;globalThis.testArticles=knowledgeArticles;');
 const input=w.document.querySelector('#site-query'),panel=w.document.querySelector('#site-results');
 const hero=w.document.querySelector('img.hero-art'),logo=w.document.querySelector('img.brand-logo');
 assert(hero.getAttribute('srcset').includes('/hero-768.webp 768w') && hero.getAttribute('fetchpriority')==='high' && hero.getAttribute('loading')!=='lazy','Hero uses smaller option and stays eager');
 assert(logo.getAttribute('srcset').includes('/brand-vasilico-128.webp 128w'),'Header offers a smaller image');
 assert(input && panel && panel.hidden,'Search starts closed');
 assert(!input.hasAttribute('aria-expanded'),'Native searchbox must not use aria-expanded');
 input.dispatchEvent(new w.Event('focus'));assert(!panel.hidden,'Search opens on focus');
 input.value='генератор';input.dispatchEvent(new w.Event('input',{bubbles:true}));
 assert(w.document.querySelector('#site-search-list a[href="/podbor-generatora/"]'),'Search still finds generator');
 for(const page of pages)assert(w.SiteDiscovery.items.some(item=>item.url===page.path),'Public page in search: '+page.path);
 const searchLinks=query=>{
  input.value=query;
  input.dispatchEvent(new w.Event('input',{bubbles:true}));
  return [...w.document.querySelectorAll('#site-search-list a.search-row')].map(a=>a.getAttribute('href'));
 };
 const diySearchCases=[
  ['насос часто щелкает','kak-podkachat-gidroakkumulyator'],
  ['насос отопления гудит после лета','kak-zapustit-cirkulyacionnyy-nasos-posle-prostoya'],
  ['раковина плохо сливает воду','kak-prochistit-sifon-rakoviny'],
  ['вода еле течёт из крана','kak-pochistit-aerator'],
  ['аэрат','kak-pochistit-aerator'],
  ['стиралка долго набирает воду','kak-pochistit-setku-stiralnoy-mashiny'],
  ['не откручивается колба фильтра','kak-zamenit-kartridzh-magistralnogo-filtra'],
  ['унитаз сам подливает воду','unitaz-sam-podlivaet-vodu'],
  ['душевая лейка бьёт вбок','leyka-dusha-byot-vbok'],
  ['под раковиной мокро','voda-pod-rakovinoy'],
  ['пахнет канализацией после простоя','pahnet-iz-sliva-posle-prostoya'],
  ['кран гудит при открытии','kran-gudit-pri-vklyuchenii']
 ];
 for(const [query,slug] of diySearchCases){
  const url='/sovety/'+slug+'/';
  assert(searchLinks(query).slice(0,3).includes(url),'Find DIY article among first results: '+query);
  assert(read(url.slice(1)+'index.html').includes('href="/sovety/#santehnika-svoimi-rukami"'),'Open DIY article from search: '+url);
 }
 assert(searchLinks('цирку').includes('/sovety/zamena-cirkulyacionnogo-nasosa/'),'Partial word updates the visible list');
 assert(searchLinks('разводным ключом').includes('/sovety/kak-samostoyatelno-zamenit-unitaz/'),'Inflected phrase found in the article text');
 assert(!searchLinks('ключ').includes('/raboty/skvazhinnyy-nasos-ne-otklyuchaetsya/'),'Key query ignores verb substrings');
 assert.equal(searchLinks('сантехник для мамы')[0],'/sovety/santehnik-dlya-roditeley-novotitarovskaya/','Customer wording finds relevant story first');
 assert.equal(searchLinks('несуществующий запроспроверки').length,0,'Unmatched query has no unrelated results');
 for(const a of w.testArticles)assert(w.SiteDiscovery.items.some(x=>x.url==='/'+a.path+'/'), 'Article in search: '+a.path);
 for(const q of ['цирку','циркуляционный насос','стиральной машины','автоматика'])assert(w.SiteDiscovery.search(q).length,'Search: '+q);
 assert(w.SiteDiscovery.search('цирку').some(x=>x.url==='/sovety/zamena-cirkulyacionnogo-nasosa/'),'Circulation pump article');
 assert(!input.hasAttribute('aria-expanded'),'Opening search must not add unsupported aria-expanded');
 input.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert(panel.hidden,'Escape closes search');
 assert(!input.hasAttribute('aria-expanded'),'Closing search must not add unsupported aria-expanded');d.window.close();
}
const data=JSON.parse(read('api/public/v1.json'));
const activePrices=require('node:vm').runInNewContext(read('pricing-data.js')+'\nJSON.stringify(allPriceJobs)');
assert.deepEqual(data.prices.map(({id,name,amount,from})=>({id,name,amount,from})),
 JSON.parse(activePrices).map(({id,name,amount,from})=>({id,name,amount,from})));
console.log('PASS: '+tested+' shared-renderer routes, SEO titles survive JS, contacts, live search, current published prices.');
