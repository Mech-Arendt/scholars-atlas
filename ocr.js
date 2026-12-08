'use strict';
// Recognition always runs locally; the neural engine downloads public model/runtime assets.
// One worker per import keeps memory use bounded on mobile Safari.
const OCR_BASE=new URL('./',document.currentScript.src);
function ocrDeadline(p,ms,signal){
 let timer; const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('OCR timeout')),ms)});
 return Promise.race([p,timeout,signal.then(()=>{throw new Error('OCR stopped')})]).finally(()=>clearTimeout(timer));
}
function loadOCRLibrary(){
 if(globalThis.Tesseract?.createWorker)return Promise.resolve();
 return new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('tesseract.min.js',OCR_BASE).href;script.onload=()=>globalThis.Tesseract?.createWorker?resolve():reject(new Error('OCR library unavailable'));script.onerror=()=>{script.remove();reject(new Error('OCR library load failed'))};document.head.append(script)});
}
function supportsOCRSimd(){try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch{return false}}
function cleanOCRText(text){return String(text||'').replace(/\r\n?/g,'\n').replace(/[\t ]+/g,' ').replace(/([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]) +(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu,'$1').replace(/\n{3,}/g,'\n\n').trim().slice(0,50000)}
function createOCRSession(report=()=>{}){
 let worker=null,init=null,phase='loading',stopped=false,skipped=false,failed=false,stop;
 let neural=null,neuralWorker=null,neuralInit=null,neuralFailed=false;
 const local=name=>new URL(name,OCR_BASE).href;
 const stopSignal=new Promise(resolve=>{stop=resolve});
 // Resolve instead of rejecting when no job is active, avoiding unhandled rejections.
 let errorResolve;const errorSignal=new Promise(resolve=>{errorResolve=resolve});
 const bounded=(promise,ms)=>ocrDeadline(Promise.race([promise,errorSignal.then(err=>{throw new Error(String(err||'OCR error'))})]),ms,stopSignal);
 function terminate(){const old=worker;worker=null;if(old)Promise.resolve(old.terminate()).catch(()=>{})}
 function terminateNeural(){
  const w=neuralWorker,o=neural;neuralWorker=null;neural=null;
  // terminate immediately even if initialization or recognition is still running.
  if(w)w.terminate();
  if(o)Promise.resolve(o.dispose()).catch(()=>{});
 }
 function close(){stopped=true;stop();terminate();terminateNeural()}
 async function getNeural(){
  if(neural)return neural;
  if(neuralInit)return neuralInit;
  neuralInit=(async()=>{
   report('高精度OCRを準備しています・初回はモデルを取得します…',null);
   const {PaddleOCR}=await ocrDeadline(import('https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm'),25000,stopSignal);
   const p=PaddleOCR.create({
    textDetectionModelName:'PP-OCRv5_mobile_det',
    textRecognitionModelName:'PP-OCRv5_mobile_rec',
    worker:{createWorker:()=>{if(stopped||neuralFailed)throw Error('OCR stopped');return neuralWorker=new Worker(local('paddle-worker.js'),{type:'module'})}},
    textDetectionBatchSize:1,textRecognitionBatchSize:1,
    ortOptions:{backend:'wasm',numThreads:1,wasmPaths:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.26.0/dist/'}
   });
   p.then(o=>{if(stopped||neuralFailed)Promise.resolve(o.dispose()).catch(()=>{});},()=>{});
   neural=await ocrDeadline(p,90000,stopSignal);
   return neural;
  })();return neuralInit;
 }
 async function readNeural(canvas){
  const model=await getNeural();report('文字の位置を検出し、１行ずつ認識しています…',null);
  const [r]=await ocrDeadline(model.predict(canvas,{textDetLimitType:'max',textDetLimitSideLen:1920,textDetMaxSideLimit:2048,textDetThresh:0.25,textDetBoxThresh:0.45,textRecScoreThresh:0.42}),90000,stopSignal);
  const items=(r?.items||[]).filter(x=>x.text?.trim()&&Number(x.score)>=0.42);
  const text=cleanOCRText(items.map(x=>x.text).join('\n'));
  if(!text)return null;
  const confidence=items.reduce((sum,x)=>sum+x.score,0)/items.length;
  return {text,status:'read',engine:'neural',confidence};
 }
 function skip(){skipped=true;close()}
 async function getWorker(){
  if(worker)return worker;
  if(init)return init;
  init=(async()=>{
   if(!globalThis.Worker||!globalThis.WebAssembly)throw new Error('OCR unsupported');
   report('OCRエンジンを準備しています…',null);
   await bounded(loadOCRLibrary(),20000);
   const simd=supportsOCRSimd();
   const p=Tesseract.createWorker(['jpn','eng'],1,{
    workerPath:local('worker.min.js'),workerBlobURL:false,
    corePath:local(simd?'tesseract-core-simd-lstm.js':'tesseract-core-lstm.js'),
    langPath:OCR_BASE.href,gzip:true,cachePath:'scholars-atlas-ocr-v7',
    logger:m=>{if(stopped||failed)return;const status=m.status;const percent=Number.isFinite(m.progress)?Math.round(m.progress*100):null;
     if(status==='recognizing text'){phase='reading';report('画像の文字を読み取っています…',percent)}
     else if(phase!=='reading'){const message=status==='loading language traineddata'?'日本語・英語の文字データを準備しています…':'OCRエンジンを準備しています…';report(message,percent)}},
    errorHandler:err=>errorResolve(err)
   });
   // An initialization that completes after skip/timeout must release its worker.
   p.then(w=>{if(stopped||failed)Promise.resolve(w.terminate()).catch(()=>{});},()=>{});
   worker=await bounded(p,90000);
   await bounded(worker.setParameters({tessedit_pageseg_mode:'3',preserve_interword_spaces:'0',user_defined_dpi:'200'}),10000);
   return worker;
  })();return init;
 }
 async function read(canvas){
  if(skipped)return {text:'',status:'skipped'};
  if(!neuralFailed&&!stopped){
   try{
    const result=await readNeural(canvas);
    if(result)return result;
    report('別の認識方式でも確認しています…',null);
   }catch(e){
    if(skipped)return {text:'',status:'skipped'};
    neuralFailed=true;terminateNeural();
    console.warn('High-accuracy OCR unavailable; using fallback:',String(e));
    report('標準文字認識に切り替えています…',null);
   }
  }
  return readStandard(canvas);
 }
 async function readStandard(canvas){
  if(skipped)return {text:'',status:'skipped'};
  if(failed||stopped)return {text:'',status:'error'};
  // The bundled Japanese/English engine is primary. The optional device
  // detector is only a last resort, since it can omit non-Latin writing.
  try{
   phase='loading';const w=await getWorker();if(stopped)return {text:'',status:'skipped'};
   phase='reading';report('画像の文字を読み取っています…',0);
   await bounded(w.setParameters({tessedit_pageseg_mode:'3'}),10000);
   let {data}=await bounded(w.recognize(canvas),75000);
   let text=cleanOCRText(data?.text);
   // Sparse diagrams sometimes need different segmentation. Retry only
   // when the first pass yielded essentially no readable text.
   if(text.length<3&&!stopped){
    await bounded(w.setParameters({tessedit_pageseg_mode:'11'}),10000);
    const second=await bounded(w.recognize(canvas),45000);
    const other=cleanOCRText(second.data?.text);
    if(other.length>text.length)text=other;
   }
   if(text)return {text,status:'read',engine:'local',confidence:Number(data?.confidence||0)/100};
   return {text:'',status:'empty',engine:'local'};
  }catch(err){
   if(skipped)return {text:'',status:'skipped'};failed=true;terminate();
   if(typeof globalThis.TextDetector==='function'){
    try{report('端末の文字認識を試しています…',null);let result=await ocrDeadline(new TextDetector().detect(canvas),3500,stopSignal);let text=cleanOCRText(result.map(r=>r.rawValue||'').join('\n'));if(text)return {text,status:'read',engine:'native'}}catch{}
   }
   return {text:'',status:skipped?'skipped':'error'}
  }
 }
 return {read,skip,close};
}
