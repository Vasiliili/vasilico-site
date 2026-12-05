/* All amounts come from the same price data that renders the price list. */
const normalizeService=value=>value.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[^а-яa-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
function serviceTokens(value){
 return normalizeService(value).split(' ').filter(Boolean).map(word=>{
  if(/^смесител/.test(word))return 'смесител';
  if(/^унитаз/.test(word))return 'унитаз';
  if(/^раковин/.test(word))return 'раковин';
  if(/^ванн/.test(word))return 'ванн';
  if(/^батаре/.test(word))return 'радиатор';
  if(/^бойлер/.test(word))return 'водонагревател';
  if(word==='монтаж'||/^установ/.test(word)||/^постав/.test(word))return 'установ';
  if(/^помен/.test(word)||/^замен/.test(word))return 'замен';
  if(/^снят/.test(word)||/^сним/.test(word))return 'демонтаж';
  return word.replace(/(ами|ями|ого|ему|ому|ов|ей|ый|ий|ая|ое|ые|ую|а|я|ы|и|у|ю|е|ь)$/,'');
 }).filter(word=>!['нужн','надо','мне','хочу','в','на','для','и','к','с'].includes(word));
}
const calculatorChoices=[...replacementJobs,...allPriceJobs.filter(job=>job.id!==tripPriceJob.id).map(job=>({id:'single-'+job.id,name:job.name,jobs:[job.id]}))];
function searchServiceChoices(query){
 const tokens=serviceTokens(query);
 if(!tokens.length)return replacementJobs;
 return calculatorChoices.filter(choice=>{const words=serviceTokens(choice.name);return tokens.every(token=>words.some(word=>word.startsWith(token)||(word.length>=4&&token.startsWith(word))));});
}
const selectedJobs=new Set();
const jobQuantities=new Map();
const jobQuantity=id=>jobQuantities.get(id)||1;
const normalizeQuantity=value=>Math.min(MAX_JOB_QUANTITY,Math.max(1,Number.isFinite(Number(value))?Math.trunc(Number(value)):1));
let estimateDiscount=0;
function toggleEstimateJobs(ids,checked){ids.forEach(id=>{if(!allPriceJobs.some(job=>job.id===id))return;if(checked)selectedJobs.add(id);else{selectedJobs.delete(id);jobQuantities.delete(id);}});}
function currentEstimate(){const rows=allPriceJobs.filter(job=>selectedJobs.has(job.id)).map(job=>({...job,quantity:jobQuantity(job.id),unitAmount:job.amount,amount:job.amount*jobQuantity(job.id)})),total=rows.reduce((sum,job)=>sum+job.amount,0),discount=Math.min(total,Math.max(0,Math.round(estimateDiscount*100)/100));return {rows,total,subtotal:total,discount,payable:Math.round((total-discount)*100)/100,from:rows.some(job=>job.from)};}
const taskInput=document.querySelector('#estimate-task');
if(taskInput){
 const panel=document.querySelector('#calculator');
 // New links transfer the estimate in a fragment. Keep existing query links working.
 const fragment=location.hash.startsWith('#jobs=');
 const query=new URLSearchParams(location.search);
 const incoming=fragment || query.has('jobs');
 const params=fragment ? new URLSearchParams(location.hash.slice(1))
  : !incoming && path==='kalkulyator' && history.state?.calculatorPreset
   ? new URLSearchParams(history.state.calculatorPreset) : query;
 if(path==='kalkulyator' && incoming){
  const clean=new URL(location.href);
  if(fragment)clean.hash='';
  if(clean.searchParams.has('jobs'))for(const key of ['jobs','qty','discount','completed'])clean.searchParams.delete(key);
  // Retain the original preset on reload of this history entry only.
  const calculatorPreset={};
  for(const key of ['jobs','qty','discount','completed'])if(params.has(key))calculatorPreset[key]=params.get(key);
  history.replaceState({...history.state,calculatorPreset},'',clean.href);
 }
 const hasSharedEstimate=params.has('jobs')&&params.get('jobs').trim()!=='';
 if(hasSharedEstimate){
  const valid=params.get('jobs').split(',').filter(id=>allPriceJobs.some(j=>j.id===id));
  toggleEstimateJobs(valid,true);
  for(const item of (params.get('qty')||'').split(',')){const [id,q]=item.split(':');if(valid.includes(id))jobQuantities.set(id,normalizeQuantity(q));}
 }
 taskInput.value='';
 document.querySelector('#estimate-selected').replaceChildren();

 const options=document.querySelector('#estimate-options'),count=document.querySelector('#estimate-match-count'),basket=document.querySelector('#estimate-selected'),empty=document.querySelector('#estimate-empty'),result=document.querySelector('#estimate-result'),clear=document.querySelector('#estimate-clear');
 const basketNodes=new Map();
 let showChoices=false;
 const discountInput=document.querySelector('#estimate-discount'),completedInput=document.querySelector('#estimate-completed'),discountStatus=document.querySelector('#estimate-discount-status');
 const receipt=window.PriceReceipt?.mount({panel:document.querySelector('#estimate-receipt-panel'),paper:document.querySelector('#estimate-receipt-paper'),trigger:document.querySelector('#estimate-receipt-open')});
 const initialDiscount=Number(params.get('discount'));
 if(hasSharedEstimate&&Number.isFinite(initialDiscount)&&initialDiscount>=0){estimateDiscount=Math.round(initialDiscount*100)/100;discountInput.value=estimateDiscount||'';}
 completedInput.checked=hasSharedEstimate&&params.get('completed')==='1';
 const tripId=tripPriceJob.id;
 const money=value=>value.toLocaleString('ru-RU')+' ₽';
 function updateSelectionButtons(){
  document.querySelectorAll('.prices-page input[data-job],.prices-page input[data-choice]').forEach(input=>{
   let wrapper=input.closest('.selection-toggle');
   if(!wrapper){wrapper=document.createElement('span');wrapper.className='selection-toggle';input.before(wrapper);wrapper.append(input);const caption=document.createElement('span');caption.className='selection-caption';caption.setAttribute('aria-hidden','true');wrapper.append(caption);}
   wrapper.querySelector('.selection-caption').textContent=input.checked?'− Убрать':input.indeterminate?'+ Дополнить':'+ Добавить';
  });
 }
 function renderOptions(){
  options.replaceChildren();
  const show=showChoices;options.hidden=!show;count.hidden=!show;
  const choices=show?searchServiceChoices(taskInput.value):[];
  count.textContent=taskInput.value.trim()?(choices.length?'Подходящих вариантов: '+choices.length:'Ничего не найдено. Попробуйте другое слово или выберите работу в прайсе выше.'):'Частые задачи';
  choices.forEach(choice=>{
   const label=document.createElement('label');label.className='estimate-option';
   const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.dataset.choice=choice.id;checkbox.checked=choice.jobs.every(id=>selectedJobs.has(id));
   const text=document.createElement('span');text.textContent=choice.name;
   if(choice.jobs.length>1){const detail=document.createElement('small');detail.textContent='Демонтаж + установка';text.append(detail);}
   label.append(checkbox,text);options.append(label);
  });
  updateSelectionButtons();
 }
 function syncEstimate(){
  let estimate=currentEstimate();
  if(estimateDiscount>estimate.total){estimateDiscount=estimate.total;discountInput.value=estimateDiscount||'';discountStatus.textContent='Скидка уменьшена до суммы выбранных работ.';estimate=currentEstimate();}
  discountInput.max=String(estimate.total);discountInput.disabled=!estimate.rows.length;completedInput.disabled=!estimate.rows.length;
  if(!estimate.rows.length)completedInput.checked=false;
  basketNodes.forEach((label,id)=>{if(!selectedJobs.has(id)){label.remove();basketNodes.delete(id);}});
  estimate.rows.filter(job=>job.id!==tripId).forEach(job=>{
   const {id}=job;let label=basketNodes.get(id);
   if(!label){label=document.createElement('div');const control=document.createElement('label'),checkbox=document.createElement('input'),name=document.createElement('span'),amount=document.createElement('strong');
    label.className='estimate-selected-row';control.className='price-job-control';checkbox.type='checkbox';checkbox.dataset.job=id;checkbox.setAttribute('aria-label','Убрать: '+job.name);control.append(checkbox);name.textContent=job.name;const unit=document.createElement('small');unit.className='quantity-unit-price';unit.textContent='Цена за единицу: '+(job.from?'от ':'')+money(job.unitAmount);name.append(unit);label.append(control,name,amount);label.insertAdjacentHTML('beforeend',renderJobQuantity(job));basket.append(label);basketNodes.set(id,label);}
   label.querySelector('strong').textContent=(job.from?'от ':'')+money(job.amount);
  });
  document.querySelectorAll('input[data-quantity]').forEach(input=>{input.value=String(jobQuantity(input.dataset.quantity));input.setCustomValidity('');input.removeAttribute('aria-invalid');});
  document.querySelectorAll('input[data-job]').forEach(input=>{input.checked=selectedJobs.has(input.dataset.job);});
  document.querySelectorAll('input[data-choice]').forEach(input=>{
   const choice=calculatorChoices.find(item=>item.id===input.dataset.choice);if(!choice)return;
   const n=choice.jobs.filter(id=>selectedJobs.has(id)).length;input.checked=n===choice.jobs.length;input.indeterminate=n>0&&n<choice.jobs.length;
  });
  empty.hidden=basketNodes.size>0;
  const heaterLink=document.querySelector('#heater-diy-link');if(heaterLink)heaterLink.hidden=!estimate.rows.some(job=>/водонагревател|бойлер/i.test(job.name));
  document.querySelector('.receipt-builder').hidden=!estimate.rows.length;
  result.replaceChildren();const total=document.createElement('p');total.className='estimate-total';total.textContent=estimate.rows.length?(completedInput.checked?'Итого за работы: ':'Предварительно: ')+(estimate.from&&!completedInput.checked?'от ':'')+money(estimate.payable):'Выберите работы для расчёта';if(estimate.discount){const deduction=document.createElement('p');deduction.className='receipt-discount-summary';deduction.textContent='По прайсу: '+money(estimate.total)+' · Скидка: −'+money(estimate.discount);result.append(deduction);}result.append(total);receipt?.update({...estimate,completed:completedInput.checked});
  clear.disabled=selectedJobs.size===0;
  const full=document.querySelector('.estimate-full-link');
  if(full){
   full.hidden=path==='kalkulyator';
   full.href='/kalkulyator/';
   if(!full.hidden && selectedJobs.size){
    const data=new URLSearchParams({jobs:[...selectedJobs].join(',')});
    const quantities=[...selectedJobs].filter(id=>jobQuantity(id)>1).map(id=>id+':'+jobQuantity(id));
    if(quantities.length)data.set('qty',quantities.join(','));
    if(estimate.discount)data.set('discount',String(estimate.discount));
    if(completedInput.checked)data.set('completed','1');
    full.hash=data.toString();
   }
  }

  updateSelectionButtons();
  document.querySelectorAll('[data-price-group]').forEach(group=>{
   const link=group.querySelector('.price-to-calc');const included=estimate.rows.some(job=>job.group===Number(group.dataset.priceGroup));link.hidden=!included;
   if(included)link.textContent='К расчёту: '+(estimate.from?'от ':'')+money(estimate.payable)+' ↓';
  });
 }
 function changeQuantity(input,finalize){
  if(!allPriceJobs.some(j=>j.id===input.dataset.quantity))return;
  const n=Number(input.value),valid=input.value.trim()!==''&&Number.isInteger(n)&&n>=1&&n<=MAX_JOB_QUANTITY;
  if(!valid&&!finalize){input.setCustomValidity('Укажите целое количество от 1 до '+MAX_JOB_QUANTITY);input.setAttribute('aria-invalid','true');return;}
  const quantity=valid?n:normalizeQuantity(input.value);jobQuantities.set(input.dataset.quantity,quantity);input.value=String(quantity);syncEstimate();
 }
 document.querySelector('.prices-page').addEventListener('input',event=>{if(event.target.matches('input[data-quantity]'))changeQuantity(event.target,false);});
 document.querySelector('.prices-page').addEventListener('focusout',event=>{if(event.target.matches('input[data-quantity]'))changeQuantity(event.target,true);});
 document.querySelector('.prices-page').addEventListener('change',event=>{
  if(event.target.matches('input[data-quantity]')){changeQuantity(event.target,true);return;}
  const input=event.target;if(input.type!=='checkbox')return;
  if(input.dataset.job)toggleEstimateJobs([input.dataset.job],input.checked);
  else if(input.dataset.choice){const choice=calculatorChoices.find(item=>item.id===input.dataset.choice);if(choice)toggleEstimateJobs(choice.jobs,input.checked);}
  else return;
  syncEstimate();
 });
 taskInput.addEventListener('focus',()=>{showChoices=true;renderOptions();});
 taskInput.addEventListener('input',()=>{showChoices=true;renderOptions();});
 taskInput.addEventListener('click',()=>{if(!showChoices){showChoices=true;renderOptions();}});
 taskInput.addEventListener('keydown',event=>{if(event.key==='Escape'){showChoices=false;renderOptions();}if(event.key==='Enter'){event.preventDefault();options.querySelector('input')?.focus();}});
 discountInput.addEventListener('input',()=>{const raw=discountInput.value.trim(),value=raw===''?0:Number(raw);estimateDiscount=Number.isFinite(value)&&value>=0?Math.round(value*100)/100:0;discountStatus.textContent=Number.isFinite(value)&&value>=0?'':'Укажите неотрицательную сумму скидки.';syncEstimate();});
 completedInput.addEventListener('change',syncEstimate);
 clear.addEventListener('click',()=>{selectedJobs.clear();jobQuantities.clear();estimateDiscount=0;discountInput.value='';discountStatus.textContent='';completedInput.checked=false;taskInput.value='';showChoices=false;renderOptions();syncEstimate();});
 renderOptions();syncEstimate();
}
const siteHeader=document.querySelector('header');
if(siteHeader && typeof ResizeObserver!=='undefined')new ResizeObserver(entries=>{document.documentElement.style.setProperty('--header',Math.ceil(entries[0].target.getBoundingClientRect().height)+'px');}).observe(siteHeader);
if(location.hash==='#calculator')requestAnimationFrame(()=>requestAnimationFrame(()=>{
 const panel=document.querySelector('#calculator');if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'start',behavior:'auto'});}
}));
