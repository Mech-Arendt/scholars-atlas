'use strict';
const $=id=>document.getElementById(id);
// Small matte watercolor illustrations share the atlas' artistic language.
const PAINTED_ICONS={map:'atlas',book:'book',scan:'quill',quill:'quill',journal:'journal',person:'scholar',camera:'camera',image:'photos',file:'pages',seal:'seal'};
function icon(i){const name=PAINTED_ICONS[i];if(name)return '<img class="painted-icon" src="icon-'+name+'.svg" alt="" aria-hidden="true" draggable="false">';return ''}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let records=[],db=null,pending=null,previewIndex=0,style='classic',readerURLs=[],listURLs=[],currentTab='world',busy=false,toastTimer;
const dateLabel=d=>new Date(d).toLocaleDateString('ja-JP',{year:'numeric',month:'short',day:'numeric'});
function shortDate(d){return new Date(d).toLocaleDateString('ja-JP',{month:'numeric',day:'numeric'})}
function uid(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)}
function flash(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3400)}
function loadDB(){return new Promise((resolve,reject)=>{const q=indexedDB.open('scholars-atlas-local-v1',1);q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('docs',{keyPath:'id'})};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}
function dbRequest(mode,fn){return new Promise((resolve,reject)=>{const tx=db.transaction('docs',mode);const result=fn(tx.objectStore('docs'));tx.oncomplete=()=>resolve(result.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('保存できませんでした'))})}
function counts(){return VolumeMerge.counts(records)}
function totalXP(){return records.reduce((s,r)=>s+r.xp,0)}
function level(xp=totalXP()){return 1+Math.floor(xp/100)}
function rank(l=level()){return l>=25?'学術院長':l>=15?'主任研究員':l>=7?'研究員':l>=3?'研究助手':'研究生'}
function getField(id){return FIELD_BY_ID[id]||FIELD_BY_ID.other}
function renderHeader(){const xp=totalXP(),l=level(xp);$('level-label').textContent=rank(l)+'・Lv.'+l;$('xp-label').textContent=(xp%100)+' / 100 EXP';$('xp-fill').style.width=(xp%100)+'%'}
function updateWorld(){
 const ct=counts(),num=Object.keys(ct).length,bonus=activeCombos(ct).length;
 $('map').innerHTML=worldMarkup(ct);
 $('map-progress').textContent=num+' / '+FIELDS.length+' 地域発見'+(bonus?' ＋'+bonus+' 島':'');
 const recent=VolumeMerge.entries(records).sort((a,b)=>b.date-a.date)[0];
 $('world-note').innerHTML=recent?'<span class="tiny-seal">✦</span><div><b>'+esc(getField(recent.field).facility)+'に文献が収蔵されました</b><p>'+esc(recent.title)+'　・　+'+recent.xp+' EXP</p></div>':'<span class="tiny-seal">✦</span><div><b>研究を始めよう</b><p>ノートを取り込むと、新しい土地が姿を現します。</p></div>';
 applyCamera();
}
function setTab(tab){if(!['world','library','journal','profile'].includes(tab))return;currentTab=tab;document.querySelectorAll('.screen').forEach(e=>e.classList.toggle('active',e.id===tab));document.querySelectorAll('[data-tab]').forEach(e=>{const active=e.dataset.tab===tab;e.classList.toggle('selected',active);if(active)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')});if(tab==='world')requestAnimationFrame(applyCamera);if(tab==='library')renderLibrary();if(tab==='journal')renderJournal();if(tab==='profile')renderProfile()}
document.querySelectorAll('[data-tab]').forEach(e=>e.addEventListener('click',()=>setTab(e.dataset.tab)));
$('profile-short').onclick=()=>setTab('profile');$('map-progress').onclick=()=>setTab('journal');$('add-btn').onclick=showUpload;
$('filter').innerHTML='<option value="">すべての分野</option>'+FIELDS.map(f=>'<option value="'+f.id+'">'+f.name+'</option>').join('');
$('query').oninput=renderLibrary;$('filter').onchange=renderLibrary;
let archiveMode='shelf';
$('shelf-view').onclick=()=>{archiveMode='shelf';renderLibrary()};
$('index-view').onclick=()=>{archiveMode='index';renderLibrary()};
$('merge-volumes').onclick=beginMerge;
function disposeList(){listURLs.forEach(URL.revokeObjectURL);listURLs=[]}
function renderLibrary(){
 disposeList();
 const q=$('query').value.toLowerCase().trim(),filter=$('filter').value;
 const rows=records.filter(r=>(!filter||VolumeMerge.disciplines(r).includes(filter))&&(!q||[r.title,...VolumeMerge.disciplines(r).map(id=>getField(id).name),...VolumeMerge.history(r).map(c=>c.title),...(r.tags||[]),r.note||'',r.ocrText||''].join(' ').toLowerCase().includes(q)));
 $('merge-volumes').disabled=records.length<2;
 $('archive-count').textContent=(rows.length!==records.length?rows.length+' / '+records.length:records.length)+' 冊';
 $('shelf-view').setAttribute('aria-pressed',String(archiveMode==='shelf'));
 $('index-view').setAttribute('aria-pressed',String(archiveMode==='index'));
 const list=$('documents');list.className='document-list '+(archiveMode==='shelf'?'archive-shelf':'archive-catalogue');
 if(!rows.length){
   list.innerHTML='<div class="archive-empty"><img src="icon-book.svg" alt=""><h3>'+(!records.length?'まだ文献はありません':'条件に合う文献がありません')+'</h3><p>'+(!records.length?'あなたのノートから、最初の一冊を収蔵しましょう。':'資料名や分野の条件を変更してみてください。')+'</p>'+(!records.length?'<button class="primary" id="lib-add"><span class="small-pictogram">'+icon('quill')+'</span> 最初の文献を登録</button>':'<button class="secondary" id="clear-filter">検索条件を解除</button>')+'</div>';
 }else if(archiveMode==='shelf'){
   list.innerHTML=rows.map(r=>{
     const f=getField(r.field),url=URL.createObjectURL(r.pages[0].thumb||r.pages[0].converted);listURLs.push(url);
     return '<button class="shelf-volume" data-doc="'+esc(r.id)+'" aria-label="'+esc(r.title)+'を開く" style="--subject-ink:'+f.color+'"><span class="volume-cover-wrap"><span class="volume-cover"><span class="volume-subject">'+esc(f.name)+'</span><span class="volume-paper"><img src="'+url+'" alt="" loading="lazy"></span><span class="volume-foot">'+r.pages.length+'枚<span>+'+r.xp+' EXP</span></span></span></span><span class="volume-title">'+esc(r.title)+'</span><span class="volume-meta">'+shortDate(r.date)+(r.sample?' ・ サンプル':'')+'</span></button>';
   }).join('');
 }else{
   list.innerHTML=rows.map(r=>{
     const f=getField(r.field),url=URL.createObjectURL(r.pages[0].thumb||r.pages[0].converted);listURLs.push(url);
     return '<button class="doc-row catalogue-row" data-doc="'+esc(r.id)+'"><span class="catalogue-thumb" style="--subject-ink:'+f.color+'"><img src="'+url+'" alt="" loading="lazy"></span><span class="doc-info"><span class="catalogue-subject">'+esc(f.name)+'</span><strong>'+esc(r.title)+'</strong><span class="meta">'+dateLabel(r.date)+'・'+r.pages.length+'枚'+(r.sample?'・サンプル':'')+'</span><span class="tag-list">'+(r.tags||[]).slice(0,3).map(t=>'<span class="tag">'+esc(t)+'</span>').join('')+'</span></span><span class="xp-small">+'+r.xp+' EXP</span></button>';
   }).join('');
 }
 list.querySelectorAll('[data-doc]').forEach(b=>b.onclick=()=>openDoc(b.dataset.doc));
 if($('lib-add'))$('lib-add').onclick=showUpload;
 if($('clear-filter'))$('clear-filter').onclick=()=>{$('query').value='';$('filter').value='';renderLibrary()};
}
const dateKey=d=>{const v=new Date(d);return v.getFullYear()+'-'+String(v.getMonth()+1).padStart(2,'0')+'-'+String(v.getDate()).padStart(2,'0')};
let journalMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1),journalDay=null;
function renderJournal(){
 const yr=journalMonth.getFullYear(),mo=journalMonth.getMonth(),now=new Date(),today=dateKey(now);
 const monthRows=VolumeMerge.entries(records).filter(r=>{const d=new Date(r.date);return d.getFullYear()===yr&&d.getMonth()===mo});
 const dayMap={};monthRows.forEach(r=>{const k=dateKey(r.date);(dayMap[k]||=[]).push(r)});
 const activeDays=Object.keys(dayMap).length,xp=monthRows.reduce((s,r)=>s+r.xp,0),numDays=new Date(yr,mo+1,0).getDate(),offset=new Date(yr,mo,1).getDay();
 const buttons=Array.from({length:offset},()=>'<span class="calendar-blank" aria-hidden="true"></span>');
 for(let day=1;day<=numDays;day++){
   const k=dateKey(new Date(yr,mo,day)),n=dayMap[k]?.length||0,isToday=k===today,isSelected=k===journalDay;
   buttons.push('<button type="button" class="calendar-day'+(n?' has-entry':'')+(isToday?' is-today':'')+(isSelected?' is-selected':'')+'" data-calendar-date="'+k+'" aria-label="'+(mo+1)+'月'+day+'日、研究記録'+n+'件'+(isToday?'、今日':'')+'" aria-pressed="'+isSelected+'"><span>'+day+'</span>'+(n?'<i class="calendar-stamp" aria-hidden="true"></i><small>'+n+'</small>':'<small aria-hidden="true">&nbsp;</small>')+'</button>');
 }
 while(buttons.length%7)buttons.push('<span class="calendar-blank" aria-hidden="true"></span>');
 const nextDisabled=yr>now.getFullYear()||(yr===now.getFullYear()&&mo>=now.getMonth());
 const selectedRows=journalDay?(dayMap[journalDay]||[]):monthRows;
 const daysSorted=[...new Set(selectedRows.map(r=>dateKey(r.date)))].sort().reverse();
 const logMarkup=daysSorted.map(k=>{
   const [y,m,d]=k.split('-').map(Number),entries=selectedRows.filter(r=>dateKey(r.date)===k);
   return '<section class="diary-day-group"><header><span class="diary-date"><strong>'+d+'</strong><span>'+m+'月<br>'+['日','月','火','水','木','金','土'][new Date(y,m-1,d).getDay()]+'曜</span></span><span class="diary-day-count">'+entries.length+' 件の記録</span></header><div class="diary-entries">'+entries.map(r=>'<button class="diary-entry" data-record="'+esc(r.id)+'" data-record-page="'+r.start+'"><span class="diary-entry-ink" style="--subject-ink:'+getField(r.field).color+'"></span><span><strong>'+esc(r.title)+'</strong><small>'+esc(getField(r.field).name)+(r.merged?' ・ 統合文献':'')+(r.sample?' ・ サンプル':'')+'</small></span><span class="diary-xp">+'+r.xp+' EXP</span></button>').join('')+'</div></section>';
 }).join('');
 const fields=FIELDS.map(f=>({f,n:monthRows.filter(r=>r.field===f.id).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n);
 $('journal-content').innerHTML=
 '<div class="journal-calendar"><div class="calendar-top"><button class="calendar-step" id="journal-prev" aria-label="前の月">‹</button><h3><span>'+yr+'年</span> '+(mo+1)+'月</h3><button class="calendar-step" id="journal-next" aria-label="次の月" '+(nextDisabled?'disabled':'')+'>›</button><button id="journal-today" class="calendar-today">今月</button></div><div class="calendar-grid">'+['日','月','火','水','木','金','土'].map((d,i)=>'<div class="weekday '+(i===0?'sunday':'')+'">'+d+'</div>').join('')+buttons.join('')+'</div><div class="calendar-legend"><span><i></i> 研究を記録した日</span><span aria-live="polite">'+(journalDay?(Number(journalDay.split('-')[1])+'月'+Number(journalDay.split('-')[2])+'日を選択中'):'日付を選ぶと記録を表示')+'</span></div></div>'+
 '<div class="month-ledger" aria-label="今月の研究集計"><div><span>研究した日</span><strong>'+activeDays+'<small>日</small></strong></div><div><span>研究記録</span><strong>'+monthRows.length+'<small>件</small></strong></div><div><span>獲得経験値</span><strong>'+xp+'<small>EXP</small></strong></div></div>'+
 '<div class="catalogue-heading journal-log-heading"><h3>'+(journalDay?(Number(journalDay.split('-')[1])+'月'+Number(journalDay.split('-')[2])+'日の研究'):'今月の研究記録')+'</h3>'+(journalDay?'<button type="button" id="journal-all" class="text-action">月全体</button>':'<span>'+monthRows.length+' 件</span>')+'</div>'+
 (logMarkup||'<div class="diary-empty"><span class="diary-empty-icon">'+icon('journal')+'</span><p>'+(journalDay?'この日の研究記録はありません。':'この月の研究記録はまだありません。')+'</p>'+(journalDay===today||(!journalDay&&yr===now.getFullYear()&&mo===now.getMonth())?'<button class="text-action" id="diary-add">研究を記録する</button>':'')+'</div>')+
 '<div class="catalogue-heading journal-fields-heading"><h3>学問別の蓄積</h3><span>今月</span></div>'+
 (fields.length?'<div class="discipline-list">'+fields.map(({f,n})=>'<div class="discipline-row"><span>'+esc(f.name)+'</span><span class="discipline-track"><i style="width:'+100*n/Math.max(1,monthRows.length)+'%;background:'+f.color+'"></i></span><strong>'+n+' 件</strong></div>').join('')+'</div>':'<p class="fine no-fields">文献の登録に応じて、研究した分野がここに記録されます。</p>');
 $('journal-prev').onclick=()=>{journalMonth=new Date(yr,mo-1,1);journalDay=null;renderJournal()};
 $('journal-next').onclick=()=>{journalMonth=new Date(yr,mo+1,1);journalDay=null;renderJournal()};
 $('journal-today').onclick=()=>{journalMonth=new Date(now.getFullYear(),now.getMonth(),1);journalDay=null;renderJournal()};
 $('journal-content').querySelectorAll('[data-calendar-date]').forEach(b=>b.onclick=()=>{journalDay=journalDay===b.dataset.calendarDate?null:b.dataset.calendarDate;renderJournal()});
 if($('journal-all'))$('journal-all').onclick=()=>{journalDay=null;renderJournal()};
 if($('diary-add'))$('diary-add').onclick=showUpload;
 $('journal-content').querySelectorAll('[data-record]').forEach(b=>b.onclick=()=>openDoc(b.dataset.record,Number(b.dataset.recordPage)||0));
}
const RANK_STAGES=[{lv:1,name:'研究生'},{lv:3,name:'研究助手'},{lv:7,name:'研究員'},{lv:15,name:'主任研究員'},{lv:25,name:'学術院長'}];
function renderProfile(){
 const ct=counts(),lv=level(),xp=totalXP(),stages=RANK_STAGES,stage=stages.filter(x=>lv>=x.lv).at(-1),next=stages.find(x=>x.lv>lv),discovered=Object.keys(ct).length,days=new Set(VolumeMerge.entries(records).map(r=>dateKey(r.date))).size,expanded=Object.values(ct).filter(n=>n>=3).length,islands=activeCombos(ct).length,pages=records.reduce((s,r)=>s+r.pages.length,0);
 const seal='<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M50 5c8 4 14 2 20 8 7 5 15 6 18 15s6 16 2 23c2 9-1 17-8 22-3 9-10 12-19 14-6 6-17 6-24 1-11 1-20-5-23-13-9-3-13-13-10-22-4-8-1-17 6-23C12 20 23 12 35 12Z"/><circle cx="50" cy="50" r="34"/><path d="M30 37q11-1 20 6 8-7 20-6v25q-10-3-20 7-9-9-20-7Zm20 6v26M35 43l10 5m-10 3 10 5m10-8 10-5m-10 13 10-5M49 18v7m-4-3h9"/><path d="M23 62q-8-5-6-12m10 21q-10-2-12-10m62 1q8-5 6-12m-10 21q10-2 12-10"/></g></svg>';
 $('profile-content').innerHTML=
 '<section class="research-credential"><header><span>学術院 研究者証</span><span class="credential-level">Lv. '+lv+'</span></header><div class="credential-main"><div class="credential-emblem">'+seal+'</div><div><span class="credential-rank-label">現在の称号</span><h3>'+esc(stage.name)+'</h3><p>累計 '+xp+' EXP</p></div></div><div class="credential-progress"><div><span>次のレベルまで</span><b>'+(100-xp%100)+' EXP</b></div><span class="credential-track"><i style="width:'+(xp%100)+'%"></i></span><small>'+(xp%100)+' / 100 EXP</small></div></section>'+
 '<div class="profile-ledger"><div><span>収蔵文献</span><strong>'+records.length+' <small>冊</small></strong></div><div><span>研究したページ</span><strong>'+pages+' <small>枚</small></strong></div><div><span>活動した日数</span><strong>'+days+' <small>日</small></strong></div><div><span>発見した学問地域</span><strong>'+discovered+' <small>/ '+FIELDS.length+'</small></strong></div></div>'+
 '<section class="profile-rank-section"><div class="catalogue-heading"><h3>次の称号</h3><span></span></div>'+
 (next?'<div class="next-rank"><span class="next-rank-name">'+esc(next.name)+'</span><span>Lv. '+next.lv+' で取得</span></div><div class="rank-scale" aria-label="称号の進捗">'+stages.map(s=>'<div class="rank-stage '+(s.lv<=lv?'reached':'')+(s.lv===stage.lv?' current-rank':'')+'"><i></i><span>Lv.'+s.lv+'</span><small>'+esc(s.name)+'</small></div>').join('')+'</div><p class="fine rank-requirement">称号取得まであと '+((next.lv-1)*100-xp)+' EXP</p>':'<p class="fine rank-requirement">最高位の称号「学術院長」に到達しています。</p>')+'</section>'+
 '<section class="profile-milestones"><div class="catalogue-heading"><h3>世界への足跡</h3><span></span></div><div class="milestone-rows"><div><span class="milestone-mark">'+icon('map')+'</span><span><strong>学問地域の発見</strong><small>文献の登録で新しい土地が開かれます。</small></span><b>'+discovered+' 地域</b></div><div><span class="milestone-mark">'+icon('book')+'</span><span><strong>研究施設の発展</strong><small>同じ分野で3件以上の研究を記録した施設。</small></span><b>'+expanded+' 施設</b></div><div><span class="milestone-mark">'+icon('seal')+'</span><span><strong>学際研究の島</strong><small>複数の学問がつながって生まれた島。</small></span><b>'+islands+' 島</b></div></div><button class="secondary" id="profile-world">世界地図を見る</button></section>'+
 '<section class="profile-settings"><div class="catalogue-heading"><h3>研究資料の管理</h3></div><div class="settings-list"><button id="profile-add"><span>資料を取り込む</span><span class="setting-mark">＋</span></button><button id="export-btn"><span>研究記録をバックアップ</span><span class="setting-mark">↓</span></button><button id="restore-btn"><span>バックアップを復元</span><span class="setting-mark">↑</span></button></div><p class="fine">文献の原本と文献版、進捗はこのブラウザに保存されます。スキャン処理は端末内で行い、画像は外部へ送信されません。ブラウザのデータを消去する前に、バックアップを作成してください。</p></section>';
 $('profile-world').onclick=()=>setTab('world');
 $('profile-add').onclick=showUpload;$('export-btn').onclick=exportBackup;
 $('restore-btn').onclick=()=>{const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=()=>{if(f.files[0])restoreBackup(f.files[0])};f.click()};
}
function refresh(){records.sort((a,b)=>b.date-a.date);renderHeader();updateWorld();if(currentTab==='library')renderLibrary();if(currentTab==='journal')renderJournal();if(currentTab==='profile')renderProfile()}
function openSheet(html){$('sheet-content').innerHTML=html;$('overlay').hidden=false;$('sheet').hidden=false;$('sheet-content').scrollTop=0}
function closeSheet(force=false){if(busy&&!force)return;$('sheet').hidden=true;$('overlay').hidden=true;pending=null;discardPreview();mergeState=null;disposeMerge()}
// Binding volumes never destroys their page blobs or underlying research entries.
let mergeState=null,mergeURLs=[];
function disposeMerge(){mergeURLs.forEach(URL.revokeObjectURL);mergeURLs=[]}
function mergeThumb(r){const u=URL.createObjectURL(r.pages[0].thumb||r.pages[0].converted);mergeURLs.push(u);return u}
function selectedVolumes(){return (mergeState?.ids||[]).map(id=>records.find(r=>r.id===id)).filter(Boolean)}
function beginMerge(){
 if(busy||records.length<2)return;
 mergeState={ids:[],title:null,field:null};renderMergeSelect();
}
function renderMergeSelect(){
 if(!mergeState)return;disposeMerge();
 openSheet('<div class="sheet-head"><div><span class="eyebrow">BOOKBINDING</span><h2>まとめる文献を選択</h2></div>'+closeButton()+'</div><p class="fine merge-lead">二冊以上を選び、一冊の文献に綴じ合わせます。</p><div class="archive-search merge-search"><input id="merge-search" type="search" placeholder="資料名・分野で絞り込む" aria-label="まとめる文献を検索"></div><div class="merge-select-list" id="merge-select-list">'+records.map(r=>'<label class="merge-option" data-merge-option="'+esc(r.id)+'"><input type="checkbox" data-merge-id="'+esc(r.id)+'" '+(mergeState.ids.includes(r.id)?'checked':'')+' aria-label="'+esc(r.title)+'を選択"><img src="'+mergeThumb(r)+'" alt="" loading="lazy"><span><strong>'+esc(r.title)+'</strong><small>'+esc(getField(r.field).name)+' · '+r.pages.length+'頁 · '+esc(dateLabel(r.date))+'</small></span></label>').join('')+'</div><p class="fine" id="merge-no-results" hidden>条件に合う文献がありません。</p><div class="merge-footer"><div id="merge-selection-count" class="merge-count" aria-live="polite"></div><button class="primary full" id="merge-next">順番を確認</button></div>');
 assignClose();
 function tally(){const selected=selectedVolumes();$('merge-selection-count').textContent=selected.length+' 冊を選択 · '+selected.reduce((s,r)=>s+r.pages.length,0)+' 頁';$('merge-next').disabled=selected.length<2}
 $('merge-select-list').querySelectorAll('[data-merge-id]').forEach(cb=>cb.onchange=()=>{if(cb.checked){if(!mergeState.ids.includes(cb.dataset.mergeId))mergeState.ids.push(cb.dataset.mergeId)}else mergeState.ids=mergeState.ids.filter(id=>id!==cb.dataset.mergeId);tally()});
 $('merge-search').oninput=e=>{const q=e.target.value.toLowerCase().trim();let n=0;$('merge-select-list').querySelectorAll('[data-merge-option]').forEach(el=>{const r=records.find(r=>r.id===el.dataset.mergeOption),hay=[r.title,...VolumeMerge.disciplines(r).map(id=>getField(id).name),...(r.tags||[])].join(' ').toLowerCase();el.hidden=!!q&&!hay.includes(q);if(!el.hidden)n++});$('merge-no-results').hidden=n!==0};
 $('merge-next').onclick=()=>{const docs=selectedVolumes();if(docs.length<2)return;if(mergeState.title===null)mergeState.title=(docs[0].title+'（統合）').slice(0,100);if(!mergeState.field)mergeState.field=docs[0].field;renderMergeOrder()};
 tally();
}
function renderMergeOrder(){
 if(!mergeState)return;disposeMerge();
 openSheet('<div class="sheet-head"><div><span class="eyebrow">BOOKBINDING</span><h2>一冊にまとめる</h2></div>'+closeButton()+'</div><p class="fine merge-lead">上下の矢印で文献の順番を変更できます。各文献内のページ順はそのままです。</p><div id="merge-order-list" class="merge-order-list"></div><div class="form-group"><label class="field-label" for="merge-title">新しい文献名</label><input type="text" id="merge-title" maxlength="100" value="'+esc(mergeState.title)+'"></div><div class="form-group"><label class="field-label" for="merge-field">資料庫での研究分野</label><select id="merge-field">'+FIELDS.map(f=>'<option value="'+f.id+'" '+(f.id===mergeState.field?'selected':'')+'>'+esc(f.name)+'</option>').join('')+'</select></div><p class="merge-notice fine">元の文献は資料庫で一冊にまとまります。すべての原本・補正済みページ・研究日誌・獲得済み経験値・世界の発展は引き継がれます。新しい経験値は発生しません。</p><div class="merge-footer"><div id="merge-order-summary" class="merge-count" aria-live="polite"></div><button class="primary full" id="merge-confirm">この内容でまとめる</button><button class="text-action full" id="merge-back">文献の選択に戻る</button></div>');
 assignClose();
 $('merge-title').oninput=e=>{mergeState.title=e.target.value;$('merge-confirm').disabled=!mergeState.title.trim()};
 $('merge-field').onchange=e=>{mergeState.field=e.target.value};
 $('merge-back').onclick=renderMergeSelect;
 $('merge-confirm').onclick=commitMerge;
 renderMergeOrderRows();
}
function renderMergeOrderRows(){
 if(!mergeState)return;disposeMerge();const docs=selectedVolumes();let page=1;
 $('merge-order-list').innerHTML=docs.map((r,i)=>{const from=page,to=page+r.pages.length-1;page=to+1;return '<div class="merge-order-row"><span class="merge-number">'+(i+1)+'</span><img src="'+mergeThumb(r)+'" alt="" loading="lazy"><span class="merge-order-info"><strong>'+esc(r.title)+'</strong><small>'+from+(to!==from?'–'+to:'')+' 頁 · '+esc(getField(r.field).name)+'</small></span><span class="merge-arrows"><button type="button" data-merge-move="'+i+':-1" aria-label="'+esc(r.title)+'を前へ" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-merge-move="'+i+':1" aria-label="'+esc(r.title)+'を後ろへ" '+(i===docs.length-1?'disabled':'')+'>↓</button></span></div>'}).join('');
 $('merge-order-summary').textContent=docs.length+' 冊 → 1 冊 · '+(page-1)+' 頁';
 $('merge-confirm').disabled=docs.length<2||!mergeState.title.trim();
 $('merge-order-list').querySelectorAll('[data-merge-move]').forEach(b=>b.onclick=()=>{const [i,d]=b.dataset.mergeMove.split(':').map(Number),j=i+d;if(j<0||j>=mergeState.ids.length)return;[mergeState.ids[i],mergeState.ids[j]]=[mergeState.ids[j],mergeState.ids[i]];renderMergeOrderRows()});
}
function mergeTransaction(ids,title,field){
 return new Promise((resolve,reject)=>{
  let transaction,merged=null,error=null;
  try{
   transaction=db.transaction('docs','readwrite');const store=transaction.objectStore('docs'),docs=new Array(ids.length);let remaining=ids.length;
   transaction.oncomplete=()=>merged?resolve(merged):reject(Error('No volume created'));
   transaction.onabort=()=>reject(error||transaction.error||Error('Merge aborted'));
   transaction.onerror=()=>{error=transaction.error||Error('Merge failed')};
   ids.forEach((id,i)=>{const q=store.get(id);q.onsuccess=()=>{docs[i]=q.result;if(--remaining===0){try{
     if(docs.some(d=>!d))throw Error('A source volume no longer exists');
     merged=VolumeMerge.merge(docs,title,field,uid());
     // One atomic transaction. If writing fails, the original entries remain.
     for(const r of docs)store.delete(r.id);store.put(merged);
    }catch(e){error=e;transaction.abort()}}}});
  }catch(e){if(transaction)try{transaction.abort()}catch{}reject(e)}
 });
}
async function commitMerge(){
 if(busy||!mergeState||!db)return;
 const ids=mergeState.ids.slice(),title=mergeState.title.trim(),field=mergeState.field;
 if(ids.length<2||!title)return;
 busy=true;$('merge-confirm').disabled=true;$('merge-confirm').textContent='綴じ合わせています…';$('merge-back').disabled=true;
 try{
  const doc=await mergeTransaction(ids,title,field);
  records=records.filter(r=>!ids.includes(r.id));records.push(doc);
  busy=false;closeSheet();$('query').value='';$('filter').value='';setTab('library');refresh();
  flash(ids.length+' 冊を一冊にまとめました。経験値はそのままです。');
 }catch(e){
  busy=false;$('merge-confirm').disabled=false;$('merge-confirm').textContent='この内容でまとめる';$('merge-back').disabled=false;
  flash('統合できませんでした。元の文献はそのままです。');
 }
}
function closeButton(){return '<button class="close" data-close aria-label="閉じる">×</button>'}
function assignClose(){$('sheet-content').querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeSheet())}
$('overlay').onclick=()=>closeSheet();document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('reader').hidden)closeReader();else closeSheet()}});
function intakeStages(step){
 return '<div class="intake-stages" aria-label="登録の手順">'+['取り込み','スキャン','文献の確認','収蔵'].map((name,i)=>'<span class="'+(i===step?'current':i<step?'done':'')+'"'+(i===step?' aria-current="step"':'')+'>'+name+'</span>').join('<i></i>')+'</div>';
}
function showUpload(fieldHint=null){
 if(typeof fieldHint!=='string')fieldHint=null;
 if(busy)return;pending=null;discardPreview();
 openSheet('<div class="sheet-head import-head"><span class="sheet-vignette">'+icon('scan')+'</span><div><h2>研究資料をスキャン</h2></div>'+closeButton()+'</div><p class="intake-lead">勉強した紙やスクリーンショットを、学術世界の文献にしましょう。</p>'+intakeStages(0)+'<div class="intake-options"><button class="intake-method" id="take"><span class="intake-illustration">'+icon('camera')+'</span><strong>カメラで撮影</strong><small>紙のノート・計算用紙</small></button><button class="intake-method" id="choose"><span class="intake-illustration">'+icon('image')+'</span><strong>写真から選ぶ</strong><small>スクリーンショットも可</small></button></div><button class="intake-file" id="file-choose"><span>'+icon('file')+'</span><div><strong>ファイルから取り込み</strong><small>PNG・JPEGなどの画像</small></div><span class="intake-file-mark">＋</span></button><div class="intake-footer"><p class="fine">紙の輪郭検出・傾き補正を端末内で行います。文字や数式は画像のまま保存します。</p><button id="sample" class="text-action">サンプル文献で試す</button></div>');
 assignClose();$('take').onclick=()=>{fieldSelectionHint=fieldHint;$('camera-picker').value='';$('camera-picker').click()};$('choose').onclick=$('file-choose').onclick=()=>{fieldSelectionHint=fieldHint;$('file-picker').value='';$('file-picker').click()};$('sample').onclick=makeSample;
}
let fieldSelectionHint=null;
$('camera-picker').onchange=e=>processFiles([...e.target.files],fieldSelectionHint);
$('file-picker').onchange=e=>processFiles([...e.target.files],fieldSelectionHint);
async function hashBlob(b){const bytes=await b.arrayBuffer();if(globalThis.crypto?.subtle){const out=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(out)).map(x=>x.toString(16).padStart(2,'0')).join('')}let h=2166136261;for(const n of new Uint8Array(bytes)){h^=n;h=Math.imul(h,16777619)}return b.size+'-'+(h>>>0).toString(16)}
const styles={classic:{label:'古典手稿',paper:[244,234,207]},journal:{label:'研究日誌',paper:[249,243,224]},plan:{label:'工学図面',paper:[228,237,233]},original:{label:'無着色',paper:null}};
function blobFromCanvas(canvas,type='image/png',q=.94){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('画像変換に失敗しました')),type,q))}
async function decode(blob){if(globalThis.createImageBitmap){try{return await createImageBitmap(blob)}catch(e){}}return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('この画像形式は読み込めません'))};img.src=url})}
function toCanvas(img,max=2400){let w=img.width||img.naturalWidth,h=img.height||img.naturalHeight,scale=Math.min(1,max/Math.max(w,h));const can=document.createElement('canvas');can.width=Math.max(1,Math.round(w*scale));can.height=Math.max(1,Math.round(h*scale));const ctx=can.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,can.width,can.height);ctx.drawImage(img,0,0,can.width,can.height);return can}
async function convert(img,key){const canvas=img instanceof HTMLCanvasElement?img:toCanvas(img,3000),paper=styles[key].paper;if(paper){let ctx=canvas.getContext('2d',{willReadFrequently:true}),data=ctx.getImageData(0,0,canvas.width,canvas.height),pix=data.data;
 // Tint pale neutral pixels without rewriting text, colored strokes, geometry, or diagrams.
 for(let i=0;i<pix.length;i+=4){const r=pix[i],g=pix[i+1],b=pix[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),brightness=(r+g+b)/3,neutral=1-Math.min(1,(hi-lo)/48),strength=Math.max(0,Math.min(1,(brightness-105)/145))*neutral;
 pix[i]=Math.max(0,r-(255-paper[0])*strength);pix[i+1]=Math.max(0,g-(255-paper[1])*strength);pix[i+2]=Math.max(0,b-(255-paper[2])*strength);}
 ctx.putImageData(data,0,0);}
 const small=toCanvas(canvas,240);return {converted:await blobFromCanvas(canvas,'image/png'),thumb:await blobFromCanvas(small,'image/jpeg',.85)}
}
function classify(text){const t=String(text||'').normalize('NFKC').toLowerCase();let scores=FIELDS.filter(f=>f.id!=='other').map(f=>({f,matches:f.keys.filter(k=>t.includes(k.toLowerCase()))}));scores.sort((a,b)=>b.matches.length-a.matches.length);return scores[0]?.matches.length?{field:scores[0].f.id,tags:scores[0].matches.slice(0,5)}:{field:'other',tags:[]}}
function nameFrom(file){const base=file.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();return /^(img|dsc|screenshot|photo|image|screen shot|スクリーンショット|写真|pxl)\b/i.test(base)||/^\d+[\s\d]*$/.test(base)?'':base}
function disposeImg(img){try{img.close?.()}catch{}}
async function processFiles(files,hint=null,sample=false){
 if(!files.length||busy)return;busy=true;pending=null;discardPreview();style='classic';
 openSheet('<div class="loading"><span class="loading-mark">'+icon('quill')+'</span><h3>資料を読み込んでいます</h3><p id="loading-file" role="status" class="fine">紙の輪郭を確認しています…</p></div>');
 const seen=new Set(records.flatMap(r=>r.pages.map(p=>p.hash))),pages=[],filenames=[];let rejected=0,duplicate=0;
 try{
  for(let i=0;i<files.length;i++){
   $('loading-file').textContent='資料 '+(i+1)+' / '+files.length;
   const file=files[i];try{const hash=await hashBlob(file);if(seen.has(hash)){duplicate++;continue}
    const img=await decode(file);try{
     const c=Scanner.oriented(img,0,1100),screenshot=/screenshot|screen[ _-]?shot|スクリーンショット/i.test(file.name);
     const detection=screenshot?{points:Scanner.full(),found:false}:Scanner.detect(c);
     pages.push({original:file,hash,name:file.name||'image',scan:{points:detection.points,rotation:0,mode:!sample&&!screenshot&&(detection.found||/image\/jpe?g/i.test(file.type))?'clear':'color',ratio:'auto',found:detection.found}});
     c.width=c.height=1;filenames.push(nameFrom(file));seen.add(hash);
    }finally{disposeImg(img)}
   }catch(e){rejected++}
  }
  if(!pages.length){busy=false;closeSheet(true);flash(duplicate?'同じ画像はすでに登録済みです':'画像を読み込めませんでした');return}
  const match=classify(filenames.join(' '));
  pending={pages,title:sample?'コリオリ力の導出（サンプル）':filenames.find(Boolean)||'研究記録 '+new Date().toLocaleDateString('ja-JP'),field:sample?'mechanics':match.field==='other'&&hint?hint:match.field,tags:sample?['コリオリ力','回転座標系']:match.tags,activity:sample?'derivation':'notes',style:'classic',sample,ocrText:'',duplicate,rejected,identified:sample||!!hint||match.field!=='other'};
  previewIndex=0;busy=false;await renderCrop();
 }catch(e){busy=false;closeSheet(true);flash('取り込みに失敗しました')}
}
const SCAN_MODES=[['clear','自動補正'],['color','原色'],['gray','白黒']];
const SCAN_CORNERS=['左上','右上','右下','左下'];
function updateScanGuide(){
 if(!pending||!$('scan-photo'))return;
 const p=pending.pages[previewIndex].scan.points,xy=p.map(([x,y])=>[x*1000,y*1000]);
 $('scan-dim').setAttribute('d','M0 0H1000V1000H0Z M'+xy.map(q=>q.join(' ')).join('L')+'Z');
 $('scan-outline').setAttribute('points',xy.map(q=>q.join(',')).join(' '));
 for(let i=0;i<4;i++){const el=$('corner-'+i);el.style.left=p[i][0]*100+'%';el.style.top=p[i][1]*100+'%'}
}
async function renderCrop(){
 if(!pending||busy)return;busy=true;discardPreview();
 const page=pending.pages[previewIndex],m=page.scan;
 openSheet('<div class="sheet-head"><div><span class="eyebrow">DOCUMENT SCANNER</span><h2>スキャン範囲を調整</h2></div>'+closeButton()+'</div>'+intakeStages(1)+'<p class="fine" role="status">画像を準備しています…</p>');
 let c,img;
 try{img=await decode(page.original);c=Scanner.oriented(img,m.rotation,1600);const b=await blobFromCanvas(c,'image/jpeg',.90);discardPreview();previewURL=URL.createObjectURL(b);
  openSheet('<div class="sheet-head"><div><span class="eyebrow">DOCUMENT SCANNER</span><h2>スキャン範囲を調整</h2></div>'+closeButton()+'</div>'+intakeStages(1)+'<p class="scan-instruction">紙の四隅に印を合わせてください。拡大表示で細かく調整できます。'+(m.found?'紙の輪郭を検出しました。':'全体を選択しています。')+'</p><div class="scan-stage"><div class="scan-photo" id="scan-photo" style="width:min(100%, '+(c.width/c.height*45)+'vh);aspect-ratio:'+c.width+'/'+c.height+'"><img src="'+previewURL+'" alt="読み込んだ原本" draggable="false"><svg class="scan-guide" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none"><path id="scan-dim" fill="rgba(22,30,26,.45)" fill-rule="evenodd"/><polygon id="scan-outline" fill="none" stroke="#f6ebbf" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'+SCAN_CORNERS.map((n,i)=>'<button type="button" class="scan-handle" id="corner-'+i+'" aria-label="'+n+'の角を調整"></button>').join('')+'<div id="scan-loupe" class="scan-loupe" hidden aria-hidden="true"><i></i></div></div></div><div class="preview-nav"><button id="crop-prev" '+(previewIndex===0?'disabled':'')+'>前の頁</button><span class="fine">'+(previewIndex+1)+' / '+pending.pages.length+'</span><button id="crop-next" '+(previewIndex===pending.pages.length-1?'disabled':'')+'>次の頁</button></div><div class="scan-tools"><button class="secondary" id="scan-auto">輪郭を自動検出</button><button class="secondary" id="scan-full">画像全体</button><button class="secondary" id="scan-rotate">↻ 回転</button></div><div class="scan-mode"><span class="field-label">画質</span><div class="chip-row">'+SCAN_MODES.map(([id,label])=>'<button class="chip '+(id===m.mode?'active':'')+'" data-scan-mode="'+id+'" aria-pressed="'+(id===m.mode)+'">'+label+'</button>').join('')+'</div></div><div class="scan-mode scan-ratio"><span class="field-label">用紙比率</span><div class="chip-row"><button class="chip '+((m.ratio||'auto')==='auto'?'active':'')+'" data-scan-ratio="auto" aria-pressed="'+((m.ratio||'auto')==='auto')+'">自動</button><button class="chip '+(m.ratio==='paper'?'active':'')+'" data-scan-ratio="paper" aria-pressed="'+(m.ratio==='paper')+'">A判・B判</button></div></div><p class="fine scan-note">自動補正は影と照明ムラを抑え、色付きの書き込みや薄い鉛筆線を残します。原本は別に保存されます。</p><button class="primary full" id="scan-confirm">スキャンを確定</button>');
  assignClose();updateScanGuide();
  const photo=$('scan-photo'),loupe=$('scan-loupe');
  function magnify(i){if(!loupe)return;const r=photo.getBoundingClientRect(),[x,y]=m.points[i],z=3;
   loupe.hidden=false;loupe.style.backgroundImage='url("'+previewURL+'")';loupe.style.backgroundSize=(r.width*z)+'px '+(r.height*z)+'px';
   const d=loupe.offsetWidth/2;loupe.style.backgroundPosition=(d-x*r.width*z)+'px '+(d-y*r.height*z)+'px';loupe.style.top=y<.5?'auto':'5px';loupe.style.bottom=y<.5?'5px':'auto';loupe.style.left=x<.5?'auto':'5px';loupe.style.right=x<.5?'5px':'auto';
  }
  function move(i,x,y){
   const points=m.points.map(q=>q.slice());points[i]=[Math.max(0,Math.min(1,x)),Math.max(0,Math.min(1,y))];
   if(Scanner.valid(points)){m.points=points;m.found=false;updateScanGuide()}
  }
  SCAN_CORNERS.forEach((_,i)=>{const h=$('corner-'+i);let drag=null;
   h.addEventListener('pointerdown',e=>{e.preventDefault();h.setPointerCapture(e.pointerId);const r=photo.getBoundingClientRect();drag={id:e.pointerId,x:(e.clientX-r.left)/r.width-m.points[i][0],y:(e.clientY-r.top)/r.height-m.points[i][1]};magnify(i);});
   h.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const r=photo.getBoundingClientRect();move(i,(e.clientX-r.left)/r.width-drag.x,(e.clientY-r.top)/r.height-drag.y);magnify(i)});
   h.addEventListener('pointerup',()=>{drag=null;if(loupe)loupe.hidden=true});h.addEventListener('pointercancel',()=>{drag=null;if(loupe)loupe.hidden=true});h.addEventListener('lostpointercapture',()=>{drag=null;if(loupe)loupe.hidden=true});
   h.addEventListener('keydown',e=>{const dirs={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]};if(dirs[e.key]){e.preventDefault();const [dx,dy]=dirs[e.key];move(i,m.points[i][0]+dx,m.points[i][1]+dy)}})
  });
  $('crop-prev').onclick=()=>{previewIndex--;renderCrop()};$('crop-next').onclick=()=>{previewIndex++;renderCrop()};
  $('scan-full').onclick=()=>{m.points=Scanner.full();m.found=false;updateScanGuide();document.querySelector('.scan-instruction').textContent='画像全体を選択しました。'};
  $('scan-auto').onclick=()=>{
   const source=photo.querySelector('img');if(!source.complete||!source.naturalWidth)return;
   const can=Scanner.oriented(source,0,700),d=Scanner.detect(can);can.width=can.height=1;m.found=d.found;m.points=d.points;updateScanGuide();document.querySelector('.scan-instruction').textContent=d.found?'紙の輪郭を検出しました。必要に応じて四隅を調整してください。':'輪郭を確定できませんでした。四隅を手動で調整してください。';
  };
  $('scan-rotate').onclick=()=>{m.rotation=(m.rotation+1)%4;m.points=Scanner.rotatePoints(m.points);renderCrop()};
  photo.parentElement.parentElement.querySelectorAll('[data-scan-mode]').forEach(el=>el.onclick=()=>{
   m.mode=el.dataset.scanMode;document.querySelectorAll('[data-scan-mode]').forEach(x=>{const active=x.dataset.scanMode===m.mode;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active)});
  });
  document.querySelectorAll('[data-scan-ratio]').forEach(el=>el.onclick=()=>{m.ratio=el.dataset.scanRatio;document.querySelectorAll('[data-scan-ratio]').forEach(x=>{const active=x.dataset.scanRatio===m.ratio;x.classList.toggle('active',active);x.setAttribute('aria-pressed',active)})});
  $('scan-confirm').onclick=confirmScans;
 }catch(e){flash('原本を表示できませんでした');closeSheet(true)}finally{if(img)disposeImg(img);if(c)c.width=c.height=1;busy=false}
}
async function scanPage(p,style){
 const img=await decode(p.original);let scanned;
 try{scanned=Scanner.scan(img,p.scan,3000);return {...p,...await convert(scanned,style)}}finally{disposeImg(img);if(scanned)scanned.width=scanned.height=1}
}
async function confirmScans(){
 if(!pending||busy)return;busy=true;discardPreview();const selected=previewIndex;
 openSheet('<div class="loading"><span class="loading-mark">'+icon('quill')+'</span><h3>文献を整えています</h3><p id="scan-status" role="status" class="fine">スキャンを補正しています…</p></div>');
 try{
  const pages=[];for(let i=0;i<pending.pages.length;i++){$('scan-status').textContent='資料 '+(i+1)+' / '+pending.pages.length+' を補正しています…';await new Promise(r=>setTimeout(r,30));pages.push(await scanPage(pending.pages[i],pending.style))}
  pending.pages=pages;previewIndex=Math.min(selected,pages.length-1);busy=false;renderReview();
 }catch(e){busy=false;flash('スキャンに失敗しました。範囲を調整してください');renderCrop()}
}
function scanSummary(p){
 return p.pages.length+' 頁のスキャンが完了しました。'+(p.identified?'資料名・選択した分野を使用しています。':'研究分野を選択してください。')+(p.duplicate?'　重複 '+p.duplicate+'枚を除外。':'')+(p.rejected?'　読込不可 '+p.rejected+'枚を除外。':'');
}
let previewURL=null,previewCompare=false;
function discardPreview(){if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}}
function calcXP(pending){const novelty=counts()[pending.field]?0:20;return 30*pending.pages.length+novelty+({notes:0,practice:5,derivation:10,experiment:15}[pending.activity]||0)}
function updatePreview(){discardPreview();const p=pending.pages[previewIndex];previewURL=URL.createObjectURL(previewCompare?p.original:p.converted);$('preview-img').src=previewURL;$('preview-img').alt=previewCompare?'加工前の原本':'補正後の文献';$('scan-compare').textContent=previewCompare?'スキャン結果を見る':'原本と比較';$('scan-compare').setAttribute('aria-pressed',previewCompare);$('page-ind').textContent=(previewIndex+1)+' / '+pending.pages.length;$('prev-preview').disabled=previewIndex===0;$('next-preview').disabled=previewIndex===pending.pages.length-1}
function updateReviewXP(){if($('review-xp'))$('review-xp').textContent='+'+calcXP(pending)+' EXP'}
function renderReview(){if(!pending)return;previewCompare=false;
 openSheet('<div class="sheet-head"><div><span class="eyebrow">DOCUMENT PREVIEW</span><h2>文献の確認</h2></div>'+closeButton()+'</div>'+intakeStages(2)+'<div class="preview-frame scan-result-frame"><img id="preview-img" alt="変換した研究文献"><button class="scan-compare" id="scan-compare" aria-pressed="false">原本と比較</button></div><div class="preview-nav"><button id="prev-preview">前の頁</button><span class="fine" id="page-ind"></span><button id="next-preview">次の頁</button></div><div class="chip-row" id="style-options">'+Object.entries(styles).map(([id,s])=>'<button class="chip '+(pending.style===id?'active':'')+'" data-style="'+id+'">'+s.label+'</button>').join('')+'</div><div class="preview-status" id="classification">'+esc(scanSummary(pending))+'</div>'+'<button class="secondary full scan-edit" id="scan-edit">スキャン範囲・向き・画質を調整</button>'+'<div class="form-group"><label class="field-label" for="title-input">資料名</label><input type="text" id="title-input" maxlength="100" value="'+esc(pending.title)+'"></div><div class="form-group"><label class="field-label" for="field-input">研究分野</label><select id="field-input">'+FIELDS.map(f=>'<option value="'+f.id+'" '+(f.id===pending.field?'selected':'')+'>'+f.name+'</option>').join('')+'</select></div><details class="optional-fields"><summary>学習活動・検索タグの詳細</summary><div class="form-group"><label class="field-label" for="activity-input">学習活動</label><select id="activity-input"><option value="notes">講義・学習ノート</option><option value="practice">問題演習</option><option value="derivation">公式の導出・証明</option><option value="experiment">実験・観測</option></select></div><div class="form-group"><label class="field-label" for="tags-input">検索タグ（読点やカンマで区切る）</label><input type="text" id="tags-input" placeholder="例：コリオリ力、回転座標系" value="'+esc(pending.tags.join('、'))+'"></div></details><div class="review-actions"><div class="reward"><div><b>獲得経験値</b><div class="fine">資料枚数・初分野・活動種類で計算</div></div><strong id="review-xp"></strong></div><button class="primary full" id="save-doc">研究成果として保存</button></div>');
 assignClose();$('activity-input').value=pending.activity;$('scan-edit').onclick=renderCrop;$('scan-compare').onclick=()=>{previewCompare=!previewCompare;updatePreview()};$('prev-preview').onclick=()=>{previewIndex--;updatePreview()};$('next-preview').onclick=()=>{previewIndex++;updatePreview()};$('title-input').oninput=e=>{pending.title=e.target.value;const m=classify(pending.title);if(m.field!=='other'&&!pending.fieldManual){pending.field=m.field;$('field-input').value=m.field;pending.tags=m.tags;$('tags-input').value=m.tags.join('、');updateReviewXP();$('classification').textContent='資料名から研究分野を候補として表示しました。'}};$('field-input').onchange=e=>{pending.field=e.target.value;pending.fieldManual=true;updateReviewXP()};$('activity-input').onchange=e=>{pending.activity=e.target.value;updateReviewXP()};$('tags-input').oninput=e=>pending.tags=e.target.value.split(/[、,，]/).map(x=>x.trim()).filter(Boolean).slice(0,15);$('save-doc').onclick=saveDoc;
 $('style-options').querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>changeStyle(b.dataset.style));updatePreview();updateReviewXP();
}
async function changeStyle(next){if(busy||!pending||pending.style===next)return;busy=true;let btn=$('save-doc');btn.disabled=true;$('style-options').querySelectorAll('button').forEach(b=>b.disabled=true);try{
 let pages=[];for(const p of pending.pages){pages.push(await scanPage(p,next))}
 pending.pages=pages;pending.style=next;previewCompare=false;updatePreview();$('style-options').querySelectorAll('[data-style]').forEach(b=>b.classList.toggle('active',b.dataset.style===next));
 }catch(e){flash('文献デザインの変更に失敗しました')}finally{busy=false;btn.disabled=false;$('style-options').querySelectorAll('button').forEach(b=>b.disabled=false)}}
async function saveDoc(){
 if(busy||!pending)return;if(!db){flash('端末の保存領域を利用できません');return}if(!pending.title.trim()){flash('資料名を入力してください');return}busy=true;$('save-doc').disabled=true;$('save-doc').textContent='収蔵しています…';
 const oldCounts=counts(),oldLevel=level(),f=getField(pending.field),xp=calcXP(pending),doc={id:uid(),date:Date.now(),title:pending.title.trim(),field:pending.field,tags:pending.tags,activity:pending.activity,style:pending.style,sample:pending.sample,ocrText:pending.ocrText,pages:pending.pages,xp};
 try{await dbRequest('readwrite',s=>s.put(doc));records.unshift(doc);busy=false;pending=null;discardPreview();refresh();setTab('world');const n=counts()[f.id];const newIslands=activeCombos(counts()).filter(a=>!activeCombos(oldCounts).some(b=>a.id===b.id));const newLand=!oldCounts[f.id],expanded=n===3||n===6;const levelUp=level()>oldLevel;
 openSheet('<div class="reward-letter"><div class="sheet-head"><span class="eyebrow">RESEARCH COMPLETE</span>'+closeButton()+'</div>'+intakeStages(3)+'<div class="seal">'+icon('seal')+'</div><h2>'+ (newLand?'新しい地域を発見！':expanded?'研究施設が発展！':'研究成果を収蔵しました')+'</h2><div class="facility-icon">'+facilityArtwork(f,n>=6?3:n>=3?2:1)+'</div><h3>'+esc(f.facility)+'</h3><p class="fine">'+esc(doc.title)+' が文献資料庫に加わりました。'+(levelUp?' 研究者レベルが上昇しました。':'')+(newIslands.length?' 学際研究により「'+newIslands.map(i=>esc(i.facility)).join('・')+'」が誕生しました！':'')+'</p><div class="bigxp">+'+xp+' EXP</div><button class="primary full" id="reward-map">世界を見に行く</button><button class="secondary full" id="reward-doc">収蔵された文献を読む</button></div>');assignClose();$('reward-map').onclick=()=>{closeSheet();focusSite(newIslands[0]?.id||f.id)};$('reward-doc').onclick=()=>{closeSheet();openDoc(doc.id)};
 }catch(e){busy=false;$('save-doc').disabled=false;$('save-doc').textContent='研究成果として保存';flash('保存できませんでした。端末の空き容量を確認してください')}
}
async function makeSample(){const c=document.createElement('canvas');c.width=900;c.height=1180;const ctx=c.getContext('2d');ctx.fillStyle='#fafafa';ctx.fillRect(0,0,900,1180);ctx.strokeStyle='#e5e5e5';ctx.lineWidth=1;for(let y=88;y<1160;y+=52){ctx.beginPath();ctx.moveTo(44,y);ctx.lineTo(856,y);ctx.stroke()}ctx.fillStyle='#45494b';ctx.font='34px serif';ctx.fillText('回転座標系の運動方程式',68,67);ctx.font='26px serif';const lines=['角速度 Ω で回転する座標系を考える。','ベクトル A の時間微分は','(dA/dt)₁ = (dA/dt)₂ + Ω × A','','位置ベクトル r に適用すると、','v₁ = v₂ + Ω × r','','加速度はさらに微分して、','a₁ = a₂ + 2Ω × v₂','       + Ω × (Ω × r) + Ω̇ × r','','よって回転系の運動方程式は、','ma₂ = F − 2mΩ × v₂','       − mΩ × (Ω × r) − mΩ̇ × r','','第2項がコリオリ力である。'];lines.forEach((t,i)=>ctx.fillText(t,70,126+i*52));ctx.fillStyle='#7c8674';ctx.font='20px serif';ctx.fillText('サンプル文献 / SAMPLE DOCUMENT',68,1118);const b=await blobFromCanvas(c);const file=new File([b],'コリオリ力の導出.png',{type:'image/png'});processFiles([file],'mechanics',true)}
function openFacility(id){const combo=COMBOS.find(c=>c.id===id);if(combo){openSheet('<div class="sheet-head"><div><span class="eyebrow">INTERDISCIPLINARY ISLAND</span><h2>'+esc(combo.facility)+'</h2></div>'+closeButton()+'</div><div class="facility-icon">'+facilityArtwork(combo,2)+'</div><p class="fine">複数の学問分野の研究がつながり、新しい島が誕生しました。</p><div class="spaced" style="margin-top:16px">'+combo.needs.map(k=>'<button class="secondary full" data-related="'+k+'">'+esc(getField(k).name)+'の文献を見る</button>').join('')+'</div>');assignClose();$('sheet-content').querySelectorAll('[data-related]').forEach(b=>b.onclick=()=>{closeSheet();$('filter').value=b.dataset.related;$('query').value='';setTab('library')});return}
 const f=id==='start'?START:getField(id),num=counts()[id]||0,discovered=id==='start'||num>0;openSheet('<div class="sheet-head"><div><span class="eyebrow">'+(discovered?'RESEARCH FACILITY':'UNDISCOVERED REGION')+'</span><h2>'+esc(discovered?f.facility:f.name+'の未踏地域')+'</h2></div>'+closeButton()+'</div><div class="facility-icon">'+facilityArtwork(f,num>=6?3:num>=3?2:1,!discovered)+'</div><p class="fine">'+(id==='start'?'ここが学術世界の出発点です。研究資料を登録するたびに新たな学問地域が姿を現します。':discovered?'この地では '+num+' 件の研究が記録されています。3件・6件で施設が発展します。':esc(f.name)+'の資料を登録することで、この地域が発見されます。')+'</p><div class="spaced" style="margin-top:18px"><button class="primary full" id="facility-add">この研究を記録する</button>'+(discovered&&id!=='start'?'<button class="secondary full" id="facility-docs">収蔵文献を見る</button>':'')+'</div>');assignClose();$('facility-add').onclick=()=>showUpload(id==='start'?null:id);if($('facility-docs'))$('facility-docs').onclick=()=>{closeSheet();$('filter').value=id;$('query').value='';setTab('library')}}
let reading=null,readPage=0,readOriginal=false,readScale=1;
function openDoc(id,start=0){const r=records.find(x=>x.id===id);if(!r)return;reading=r;readPage=Math.max(0,Math.min(r.pages.length-1,Math.floor(Number(start)||0)));readOriginal=false;readScale=1;renderReader()}
function disposeReader(){readerURLs.forEach(URL.revokeObjectURL);readerURLs=[]}
function closeReader(){disposeReader();$('reader').hidden=true;reading=null;$('reader').innerHTML=''}
function renderReader(){if(!reading)return;disposeReader();const p=reading.pages[readPage],url=URL.createObjectURL(readOriginal?p.original:p.converted);readerURLs.push(url);$('reader').innerHTML='<div class="reader-bar"><button id="close-reader" aria-label="文献を閉じる">閉じる</button><strong>'+esc(reading.title)+'</strong><button id="toggle-original">'+(readOriginal?'文献版':'原本')+'</button><button id="reader-info" aria-label="文献情報・編集">詳細・編集</button></div><div class="image-view" id="image-view"><img id="read-img" src="'+url+'" alt="'+esc(reading.title)+'"></div><div class="reader-footer"><button id="read-prev" '+(readPage===0?'disabled':'')+'>前頁</button><button id="read-minus" aria-label="縮小">−</button><span>'+(readPage+1)+' / '+reading.pages.length+'</span><button id="read-plus" aria-label="拡大">＋</button><button id="read-next" '+(readPage===reading.pages.length-1?'disabled':'')+'>次頁</button></div>';$('reader').hidden=false;
 $('close-reader').onclick=closeReader;$('toggle-original').onclick=()=>{readOriginal=!readOriginal;renderReader()};$('reader-info').onclick=()=>showDocDetail(reading,readPage);$('read-prev').onclick=()=>{if(readPage>0){readPage--;readScale=1;renderReader()}};$('read-next').onclick=()=>{if(readPage<reading.pages.length-1){readPage++;readScale=1;renderReader()}};$('read-plus').onclick=()=>{readScale=Math.min(4,readScale*1.35);readerZoom()};$('read-minus').onclick=()=>{readScale=Math.max(1,readScale/1.35);readerZoom()};$('read-img').onload=readerZoom;let swipeX=0,swipeY=0,pinchD=0,pinchS=1;
 $('image-view').addEventListener('touchstart',e=>{if(e.touches.length===1){swipeX=e.touches[0].clientX;swipeY=e.touches[0].clientY}else if(e.touches.length===2){pinchD=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);pinchS=readScale}}, {passive:true});
 $('image-view').addEventListener('touchmove',e=>{if(e.touches.length===2&&pinchD){e.preventDefault();const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);readScale=Math.max(1,Math.min(4,pinchS*d/pinchD));readerZoom()}},{passive:false});
 $('image-view').addEventListener('touchend',e=>{if(pinchD){pinchD=0;return}if(readScale===1&&e.changedTouches[0]){const dx=e.changedTouches[0].clientX-swipeX,dy=e.changedTouches[0].clientY-swipeY;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5){if(dx<0&&readPage<reading.pages.length-1){readPage++;renderReader()}else if(dx>0&&readPage>0){readPage--;renderReader()}}}}, {passive:true});
}
function readerZoom(){const img=$('read-img'),view=$('image-view');if(!img||!img.naturalWidth)return;const w=Math.min(view.clientWidth-24,(view.clientHeight-24)*img.naturalWidth/img.naturalHeight);img.style.width=(w*readScale)+'px';img.style.maxWidth='none';img.style.maxHeight='none';img.style.height='auto';view.style.placeItems=readScale===1?'center':'start'}
const ACTIVITY_LABELS={notes:'講義・学習ノート',practice:'問題演習',derivation:'公式の導出・証明',experiment:'実験・観測'};
function editedDocument(doc,patch){
 const title=String(patch.title||'').trim().slice(0,100);
 if(!title||!FIELDS.some(f=>f.id===patch.field)||!Object.hasOwn(ACTIVITY_LABELS,patch.activity))throw Error('Invalid document metadata');
 const maxTags=Math.max(15,(doc.tags||[]).length,Math.min(1000,(doc.contributions?.length||0)*15));
 const tags=String(patch.tags||'')===(doc.tags||[]).join('、')?(doc.tags||[]):[...new Set(String(patch.tags||'').split(/[、,，\n]/).map(t=>t.trim()).filter(Boolean))].slice(0,maxTags);
 // Only editable metadata changes. Pages, dates, XP, IDs, and source history remain intact.
 return {...doc,title,field:patch.field,activity:patch.activity,tags,note:String(patch.note??'').slice(0,500000)};
}
function saveMetadata(id,patch){
 return new Promise((resolve,reject)=>{
  let tx,updated=null,error=null;
  try{
   tx=db.transaction('docs','readwrite');const store=tx.objectStore('docs'),req=store.get(id);
   tx.oncomplete=()=>updated?resolve(updated):reject(Error('No metadata saved'));
   tx.onabort=()=>reject(error||tx.error||Error('Update aborted'));
   tx.onerror=()=>{error=tx.error||Error('Update failed')};
   req.onsuccess=()=>{try{if(!req.result)throw Error('Document not found');updated=editedDocument(req.result,patch);store.put(updated)}catch(e){error=e;tx.abort()}};
  }catch(e){if(tx)try{tx.abort()}catch{}reject(e)}
 });
}
function showDocEdit(doc,page=0){
 if(busy)return;
 openSheet('<div class="sheet-head"><div><span class="eyebrow">DOCUMENT DETAILS</span><h2>文献情報を編集</h2></div>'+closeButton()+'</div><p class="fine edit-doc-intro">画像・登録日・獲得済み経験値はそのままに、文献の情報だけを更新します。</p><form id="doc-edit-form"><div class="form-group"><label class="field-label" for="edit-title">資料名</label><input id="edit-title" type="text" maxlength="100" required value="'+esc(doc.title)+'"></div><div class="form-group"><label class="field-label" for="edit-field">研究分野</label><select id="edit-field">'+FIELDS.map(f=>'<option value="'+f.id+'" '+(f.id===doc.field?'selected':'')+'>'+esc(f.name)+'</option>').join('')+'</select><p class="fine edit-field-note">'+(doc.contributions?.length?'統合文献の表示分野を変更します。元の各研究分野の進捗・履歴は維持されます。':'分野を変更すると、世界地図上で研究成果が属する分野も更新されます。経験値は変わりません。')+'</p></div><div class="form-group"><label class="field-label" for="edit-activity">学習活動</label><select id="edit-activity">'+Object.entries(ACTIVITY_LABELS).map(([id,label])=>'<option value="'+id+'" '+(id===(ACTIVITY_LABELS[doc.activity]?doc.activity:'notes')?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></div><div class="form-group"><label class="field-label" for="edit-tags">検索タグ</label><textarea rows="2" id="edit-tags" placeholder="例：微分方程式、力学">'+esc((doc.tags||[]).join('、'))+'</textarea><p class="fine edit-field-note">読点、カンマ、改行で区切れます。</p></div><div class="form-group"><label class="field-label" for="edit-note">メモ</label><textarea id="edit-note" rows="4" placeholder="研究の要点、次回確認したいことなど" maxlength="500000">'+esc(doc.note||'')+'</textarea></div><div class="edit-doc-actions"><button type="submit" class="primary full" id="edit-save">変更を保存</button><button type="button" class="text-action full" id="edit-cancel">保存せずに戻る</button></div></form>');
 assignClose();$('edit-cancel').onclick=()=>showDocDetail(doc,page);
 $('edit-title').oninput=()=>{$('edit-save').disabled=!$('edit-title').value.trim()};
 $('doc-edit-form').onsubmit=async e=>{
  e.preventDefault();if(busy||!db)return;const patch={title:$('edit-title').value,field:$('edit-field').value,activity:$('edit-activity').value,tags:$('edit-tags').value,note:$('edit-note').value};
  if(!patch.title.trim()){flash('資料名を入力してください');return}
  busy=true;$('edit-save').disabled=true;$('edit-save').textContent='保存しています…';$('edit-cancel').disabled=true;
  try{const updated=await saveMetadata(doc.id,patch);records=records.map(r=>r.id===updated.id?updated:r);busy=false;refresh();showDocDetail(updated,page);flash('文献情報を更新しました')}
  catch(e){busy=false;$('edit-save').disabled=false;$('edit-save').textContent='変更を保存';$('edit-cancel').disabled=false;flash('更新できませんでした。元の文献情報はそのままです。')}
 };
}
function showDocDetail(doc,page=readPage){
 closeReader();
 const sourceHistory=doc.contributions?.length?'<details class="optional-fields merge-history"><summary>統合した文献の内訳（'+doc.contributions.length+' 件）</summary><div class="merge-history-list">'+VolumeMerge.history(doc).map(c=>'<button type="button" data-merged-page="'+c.start+'"><span><strong>'+esc(c.title)+'</strong><small>'+esc(getField(c.field).name)+' ・ '+esc(dateLabel(c.date))+' ・ '+(c.start+1)+'–'+(c.start+c.count)+'頁</small></span><span>+'+c.xp+' EXP　›</span></button>').join('')+'</div></details>':'';
 openSheet('<div class="sheet-head"><h2>文献情報</h2>'+closeButton()+'</div><div class="detail-title-row"><h3 class="detail-doc-title">'+esc(doc.title)+'</h3><button class="text-action detail-edit-short" id="detail-edit">編集</button></div><div class="stat-line"><span>研究分野</span><span>'+esc(getField(doc.field).name)+'</span></div><div class="stat-line"><span>学習活動</span><span>'+esc(ACTIVITY_LABELS[doc.activity]||ACTIVITY_LABELS.notes)+'</span></div><div class="stat-line"><span>登録日</span><span>'+esc(dateLabel(doc.date))+'</span></div><div class="stat-line"><span>ページ数</span><span>'+doc.pages.length+' 頁</span></div><div class="stat-line"><span>経験値</span><strong>+'+doc.xp+' EXP</strong></div><div class="detail-tags"><span class="field-label">検索タグ</span><div class="chip-row">'+((doc.tags||[]).length?doc.tags.map(t=>'<span class="tag">'+esc(t)+'</span>').join(''):'<span class="fine">未設定</span>')+'</div></div>'+(doc.note?'<section class="detail-note"><span class="field-label">メモ</span><p>'+esc(doc.note)+'</p></section>':'')+sourceHistory+(doc.ocrText?'<details class="optional-fields ocr-result"><summary>以前の文字認識結果</summary><textarea rows="6" readonly aria-label="OCR読み取り結果">'+esc(doc.ocrText)+'</textarea></details>':'')+'<div class="spaced detail-doc-actions"><button class="primary full" id="detail-read">文献に戻る</button><button class="secondary full" id="download-original">原本をダウンロード（先頭頁）</button><button class="danger full" id="delete-doc">研究資料を削除</button></div>');
 assignClose();
 $('detail-edit').onclick=()=>showDocEdit(doc,page);
 $('sheet-content').querySelectorAll('[data-merged-page]').forEach(b=>b.onclick=()=>{const p=Number(b.dataset.mergedPage);closeSheet();openDoc(doc.id,p)});
 $('detail-read').onclick=()=>{closeSheet();openDoc(doc.id,page)};
 $('download-original').onclick=()=>downloadBlob(doc.pages[0].original,doc.pages[0].name||doc.title);
 $('delete-doc').onclick=async()=>{if(!confirm('この文献を削除すると対応する経験値・世界の発展も取り消されます。削除しますか？'))return;try{await dbRequest('readwrite',s=>s.delete(doc.id));records=records.filter(r=>r.id!==doc.id);closeSheet();refresh();flash('文献を削除しました')}catch{flash('削除できませんでした')}};
}
function downloadBlob(b,name){const a=document.createElement('a'),u=URL.createObjectURL(b);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)}
function toDataURL(b){return new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b)})}
function fromDataURL(s){const comma=s.indexOf(',');if(comma<0||!s.startsWith('data:'))throw Error();const type=s.slice(5,comma).split(';')[0],raw=atob(s.slice(comma+1)),arr=new Uint8Array(raw.length);for(let i=0;i<arr.length;i++)arr[i]=raw.charCodeAt(i);return new Blob([arr],{type})}
async function exportBackup(){try{flash('バックアップを生成しています');const out=[];for(const r of records){const pages=[];for(const p of r.pages)pages.push({...p,original:await toDataURL(p.original),converted:await toDataURL(p.converted),thumb:await toDataURL(p.thumb)});out.push({...r,pages})}downloadBlob(new Blob([JSON.stringify({format:'scholars-atlas-1',records:out})],{type:'application/json'}),'scholars-atlas-backup.json')}catch{flash('バックアップを作成できませんでした')}}
async function restoreBackup(file){if(!db)return;try{const data=JSON.parse(await file.text());if(data.format!=='scholars-atlas-1'||!Array.isArray(data.records))throw Error();const seen=new Set(records.flatMap(r=>r.pages.map(p=>p.hash)));let n=0;for(const r of data.records){if(!r||typeof r.title!=='string'||!FIELD_BY_ID[r.field]||!Array.isArray(r.pages)||!r.pages.length||r.pages.some(p=>seen.has(p.hash)))continue;
 const pages=r.pages.map(p=>({name:String(p.name||'image'),hash:String(p.hash),original:fromDataURL(p.original),converted:fromDataURL(p.converted),thumb:fromDataURL(p.thumb)}));
 const contributions=VolumeMerge.restoreHistory(r.contributions,pages.length,id=>!!FIELD_BY_ID[id]);
 const xp=contributions?contributions.reduce((s,c)=>s+c.xp,0):Math.max(0,Math.min(30*pages.length+35,Number(r.xp)||0));
 const doc={id:uid(),date:Number(r.date)||Date.now(),title:r.title.slice(0,100),field:r.field,activity:r.activity,style:r.style,sample:!!r.sample,ocrText:typeof r.ocrText==='string'?r.ocrText.slice(0,500000):'',note:typeof r.note==='string'?r.note.slice(0,500000):'',tags:Array.isArray(r.tags)?r.tags.map(String).slice(0,contributions?Math.min(1000,contributions.length*15):15):[],pages,xp,...(contributions?{contributions}:{})};
 await dbRequest('readwrite',s=>s.put(doc));records.push(doc);pages.forEach(p=>seen.add(p.hash));n++}refresh();flash(n+'件を復元しました')}catch{flash('バックアップを読み込めませんでした')}}
const camera={x:350,y:420,z:1.0};let pointers=new Map(),startCam=null,moved=false,initialSite=null;
function getBounds(){const s=$('map-stage'),w=Math.max(1,s.clientWidth),h=Math.max(1,s.clientHeight),unit=Math.max(740/w,900/h)/camera.z;return {w:w*unit,h:h*unit,unit}}
function constrain(){camera.z=Math.max(.75,Math.min(3.6,camera.z));const b=getBounds();const maxX=activeCombos(counts()).length?945:700;const halfX=Math.min(b.w/2,maxX/2),halfY=Math.min(b.h/2,420);camera.x=Math.max(halfX,Math.min(maxX-halfX,camera.x));camera.y=Math.max(halfY,Math.min(840-halfY,camera.y));return b}
function applyCamera(){if(currentTab!=='world')return;const b=constrain();$('map').setAttribute('viewBox',[camera.x-b.w/2,camera.y-b.h/2,b.w,b.h].join(' '))}
function zoomMap(f){camera.z*=f;applyCamera()}
$('zoom-in').onclick=()=>zoomMap(1.3);$('zoom-out').onclick=()=>zoomMap(1/1.3);$('center-map').onclick=()=>{Object.assign(camera,{x:350,y:420,z:1.0});applyCamera()};function focusSite(id){const f=COMBOS.find(c=>c.id===id)||getField(id);camera.x=f.x;camera.y=f.y-10;camera.z=1.65;applyCamera();$('map').querySelector('[data-site="'+id+'"]')?.classList.add('just-unlocked')}
$('map').addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;let point={x:e.clientX,y:e.clientY};pointers.set(e.pointerId,point);if(pointers.size===1){startCam={...camera,x0:point.x,y0:point.y,unit:getBounds().unit};moved=false;initialSite=e.target.closest('[data-site]')?.dataset.site||null}else if(pointers.size===2){let [a,b]=[...pointers.values()];startCam={...camera,d0:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,unit:getBounds().unit};moved=true}try{$('map').setPointerCapture(e.pointerId)}catch{}});
$('map').addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||!startCam)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1&&'x0'in startCam){const a=[...pointers.values()][0],dx=a.x-startCam.x0,dy=a.y-startCam.y0;if(Math.hypot(dx,dy)>7)moved=true;if(moved){camera.x=startCam.x-dx*startCam.unit;camera.y=startCam.y-dy*startCam.unit;applyCamera()}}else if(pointers.size===2&&startCam.d0){const [a,b]=[...pointers.values()];camera.z=startCam.z*Math.hypot(a.x-b.x,a.y-b.y)/startCam.d0;camera.x=startCam.x-((a.x+b.x)/2-startCam.cx)*startCam.unit;camera.y=startCam.y-((a.y+b.y)/2-startCam.cy)*startCam.unit;applyCamera()}});
function pointerEnd(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!pointers.size){if(!moved&&initialSite&&e.type==='pointerup')openFacility(initialSite);startCam=null;initialSite=null}else if(pointers.size===1){let a=[...pointers.values()][0];startCam={...camera,x0:a.x,y0:a.y,unit:getBounds().unit};moved=true}}
$('map').addEventListener('pointerup',pointerEnd);$('map').addEventListener('pointercancel',pointerEnd);$('map').addEventListener('wheel',e=>{e.preventDefault();zoomMap(e.deltaY<0?1.12:1/1.12)},{passive:false});$('map').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const s=e.target.closest('[data-site]');if(s){e.preventDefault();openFacility(s.dataset.site)}}});window.addEventListener('resize',applyCamera);if(globalThis.ResizeObserver)new ResizeObserver(applyCamera).observe($('map-stage'));
(async()=>{refresh();try{db=await loadDB();records=await dbRequest('readonly',s=>s.getAll());refresh()}catch(e){flash('端末内の保存機能が利用できません')} })();
