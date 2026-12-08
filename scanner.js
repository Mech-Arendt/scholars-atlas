'use strict';
// Local document scanning: no OCR or network requests. Coordinates are normalized.
const Scanner=(()=>{
 const full=()=>[[0,0],[1,0],[1,1],[0,1]];
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0))/2;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 function valid(p){
  return p.length===4&&p.every((a,i)=>a.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&distance(a,p[(i+1)%4])>.035&&cross(a,p[(i+1)%4],p[(i+2)%4])>.0006)&&area(p)>.018;
 }
 function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const lower=[],upper=[];
  for(const p of points){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=0)lower.pop();lower.push(p)}
  for(let i=points.length-1;i>=0;i--){const p=points[i];while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=0)upper.pop();upper.push(p)}
  lower.pop();upper.pop();return lower.concat(upper);
 }
 // Search for paper boundaries using both region segmentation and long straight edges.
 // Low-contrast paper on pale desks and uneven lighting must not depend on a single threshold.
 function detectPixels(pixels,w,h){
  const n=w*h,short=Math.min(w,h),lum=new Float32Array(n),chroma=new Float32Array(n),hist=new Uint32Array(256);
  for(let i=0,k=0;i<n;i++,k+=4){const l=(pixels[k]*77+pixels[k+1]*150+pixels[k+2]*29)/256;lum[i]=l;chroma[i]=(pixels[k]-pixels[k+2])*1.6;hist[Math.round(l)]++}
  let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];let count=0,vsum=0,max=-1,otsu=128;
  for(let i=0;i<256;i++){count+=hist[i];vsum+=i*hist[i];if(count===0||count===n)continue;const d=vsum/count-(sum-vsum)/(n-count),v=count*(n-count)*d*d;if(v>max){max=v;otsu=i}}
  const quant=q=>{let s=0;for(let i=0;i<256;i++){s+=hist[i];if(s>=q*n)return i}return 255};
  const candidates=[];
  function order(p){const c=p.reduce((s,a)=>[s[0]+a[0]/4,s[1]+a[1]/4],[0,0]);p=p.slice().sort((a,b)=>Math.atan2(a[1]-c[1],a[0]-c[0])-Math.atan2(b[1]-c[1],b[0]-c[0]));let start=0;for(let i=1;i<4;i++)if(p[i][0]/w+p[i][1]/h<p[start][0]/w+p[start][1]/h)start=i;return p.slice(start).concat(p.slice(0,start))}
  function geom(poly){
   if(poly.length!==4||poly.some(([x,y])=>x<-.018*w||y<-.018*h||x>(w-1)*1.018||y>(h-1)*1.018))return null;
   const p=order(poly).map(([x,y])=>[Math.max(0,Math.min(w-1,x)),Math.max(0,Math.min(h-1,y))]);
   const norm=p.map(([x,y])=>[x/(w-1),y/(h-1)]),a=area(norm);
   if(!valid(norm)||a<.24||a>.965)return null;
   const len=p.map((x,i)=>distance(x,p[(i+1)%4]));
   if(Math.min(...len)<short*.20||Math.max(...len)/Math.min(...len)>4.4||Math.max(len[0]/len[2],len[2]/len[0],len[1]/len[3],len[3]/len[1])>2.8)return null;
   for(let i=0;i<4;i++){const u=p[(i+1)%4],v=p[i],z=p[(i+3)%4],cos=((u[0]-v[0])*(z[0]-v[0])+(u[1]-v[1])*(z[1]-v[1]))/(len[i]*len[(i+3)%4]);if(Math.abs(cos)>.87)return null}
   return {poly:p,norm,a};
  }
  // A broad low-pass removes isolated ink and mild photo noise before gradient estimation.
  const blur=new Float32Array(n),chromaBlur=new Float32Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,sc=0,den=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const xx=Math.max(0,Math.min(w-1,x+i)),yy=Math.max(0,Math.min(h-1,y+j)),weight=(i===0?2:1)*(j===0?2:1);s+=lum[yy*w+xx]*weight;sc+=chroma[yy*w+xx]*weight;den+=weight}blur[y*w+x]=s/den;chromaBlur[y*w+x]=sc/den}
  const gx=new Float32Array(n),gy=new Float32Array(n),mag=new Float32Array(n),edgeHist=new Uint32Array(181);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
   gx[i]=(blur[i+1]-blur[i-1]+(blur[i-w+1]-blur[i-w-1]+blur[i+w+1]-blur[i+w-1])*.5)/2;
   gy[i]=(blur[i+w]-blur[i-w]+(blur[i+w-1]-blur[i-w-1]+blur[i+w+1]-blur[i-w+1])*.5)/2;
   const colorX=(chromaBlur[i+1]-chromaBlur[i-1]+(chromaBlur[i-w+1]-chromaBlur[i-w-1]+chromaBlur[i+w+1]-chromaBlur[i+w-1])*.5)/2;
   const colorY=(chromaBlur[i+w]-chromaBlur[i-w]+(chromaBlur[i+w-1]-chromaBlur[i-w-1]+chromaBlur[i+w+1]-chromaBlur[i-w+1])*.5)/2;
   if(colorX*colorX+colorY*colorY>gx[i]*gx[i]+gy[i]*gy[i]){gx[i]=colorX;gy[i]=colorY}
   mag[i]=Math.hypot(gx[i],gy[i]);edgeHist[Math.min(180,Math.round(mag[i]))]++;
  }
  const edgeMin=Math.max(4.2,Math.min(12,(quant(.9)-quant(.1))*.035));
  const edges=[];
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x,m=mag[i];if(m<edgeMin)continue;
   const dx=Math.abs(gx[i]),dy=Math.abs(gy[i]),sg=gx[i]*gy[i]>=0?1:-1;
   const off=dx>2.4*dy?1:dy>2.4*dx?w:1+sg*w;
   if(m<mag[i-off]||m<mag[i+off])continue;
   let theta=Math.atan2(gy[i],gx[i]);if(theta<0)theta+=Math.PI;if(theta>=Math.PI)theta-=Math.PI;
   edges.push({x,y,m,theta});
  }
  const sample=(arr,x,y)=>arr[Math.max(0,Math.min(h-1,Math.round(y)))*w+Math.max(0,Math.min(w-1,Math.round(x)))];
  function quality(q){
   const p=q.poly;let cover=[],contrast=[],inLight=0,inCount=0,meanStrength=0;
   for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4],len=distance(a,b),nx=-(b[1]-a[1])/len,ny=(b[0]-a[0])/len;
    let supported=0,s=0,cont=0,cnt=0;const steps=Math.min(110,Math.max(18,Math.round(len/3)));
    for(let j=2;j<steps-2;j++){const t=j/steps,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
     if(x<3||y<3||x>w-4||y>h-4)continue;
     let best=0;for(let off=-3;off<=3;off++){const xx=x+nx*off,yy=y+ny*off;best=Math.max(best,Math.abs(sample(gx,xx,yy)*nx+sample(gy,xx,yy)*ny))}
     const ins=sample(blur,x+nx*6,y+ny*6),outs=sample(blur,x-nx*6,y-ny*6),delta=ins-outs;
     if(best>edgeMin*.78||Math.abs(delta)>7)supported++;
     s+=Math.min(1,best/17);cont+=Math.max(-1,Math.min(1,delta/25));inLight+=ins;inCount++;cnt++;
    }
    if(cnt<steps*.28){cover.push(.14);contrast.push(0);continue}
    cover.push(supported/cnt);contrast.push(cont/cnt);meanStrength+=s/cnt/4;
   }
   const avg=cover.reduce((s,v)=>s+v,0)/4,min=Math.min(...cover),c=contrast.reduce((s,v)=>s+v,0)/4,inside=inCount?inLight/inCount:0;
   if(min<.36||avg<.60||inside<85)return null;
   // Prefer the large, strongly supported perimeter instead of internal diagrams/text boxes.
   return .39*avg+.18*min+.32*q.a+.08*meanStrength+.04*Math.max(0,c)+.04*(inside/255);
  }
  // Region candidates from several thresholds: a useful fallback for subtle or soft edges.
  const thresholds=[otsu+6,otsu+18,quant(.35),quant(.55)].map(v=>Math.max(75,Math.min(245,Math.round(v))));
  for(const threshold of [...new Set(thresholds)]){
   const seen=new Uint8Array(n),queue=new Int32Array(n);let regions=[];
   for(let i=0;i<n;i++){
    if(seen[i]||blur[i]<threshold)continue;
    let tail=1,head=0,sides=0;queue[0]=i;seen[i]=1;const edge=[];
    while(head<tail){
     const idx=queue[head++],x=idx%w,y=(idx/w)|0;let border=false;
     if(x===0){sides|=1;border=true}if(x===w-1){sides|=2;border=true}if(y===0){sides|=4;border=true}if(y===h-1){sides|=8;border=true}
     for(const ni of [x>0?idx-1:-1,x<w-1?idx+1:-1,y>0?idx-w:-1,y<h-1?idx+w:-1]){if(ni<0||blur[ni]<threshold){border=true;continue}if(!seen[ni]){seen[ni]=1;queue[tail++]=ni}}
     if(border)edge.push([x,y]);
    }
    if(tail/n>.11&&tail/n<.95&&edge.length>4&&!(sides&(sides-1)))regions.push({tail,edge});
   }
   for(const r of regions.sort((a,b)=>b.tail-a.tail).slice(0,2)){
    let p=hull(r.edge);if(p.length<4)continue;
    while(p.length>4){let j=0,b=Infinity;for(let i=0;i<p.length;i++){const s=Math.abs(cross(p[(i+p.length-1)%p.length],p[i],p[(i+1)%p.length]));if(s<b){b=s;j=i}}p.splice(j,1)}
    const q=geom(p);if(q&&r.tail/n/q.a>.56&&r.tail/n/q.a<1.19)candidates.push(q);
   }
  }
  // Gradient-directed Hough transform. Long sides get votes even on nearly white backgrounds.
  const B=90,step=Math.PI/B,D=Math.ceil(Math.hypot(w,h)/2)+2,R=D*2+1,acc=new Float32Array(B*R),cs=[],sn=[];
  for(let i=0;i<B;i++){cs[i]=Math.cos(i*step);sn[i]=Math.sin(i*step)}
  for(const e of edges){const mid=Math.round(e.theta/step);for(let j=-3;j<=3;j++){const k=(mid+j+B)%B,r=Math.round((e.x*cs[k]+e.y*sn[k])/2)+D;if(r>=0&&r<R)acc[k*R+r]+=Math.min(1.6,.65+e.m/40)}}
  let peaks=[];
  for(let k=0;k<B;k++)for(let r=1;r<R-1;r++){const v=acc[k*R+r];if(v<short*.095||v<acc[k*R+r-1]||v<acc[k*R+r+1])continue;peaks.push({k,r,v})}
  peaks.sort((a,b)=>b.v-a.v);let lines=[];
  for(const peak of peaks.slice(0,320)){
   const {k,r}=peak,cos=cs[k],sin=sn[k],rho=(r-D)*2;
   if(lines.some(l=>Math.abs(cos*l.nx+sin*l.ny)>.995&&Math.abs(rho-l.rho*(cos*l.nx+sin*l.ny>0?1:-1))<7))continue;
   let pts=[],sx=0,sy=0;
   for(const e of edges)if(Math.abs(e.x*cos+e.y*sin-rho)<3.6&&Math.abs(Math.cos(e.theta-k*step))>.94){pts.push(e);sx+=e.x;sy+=e.y}
   if(pts.length<short*.10)continue;sx/=pts.length;sy/=pts.length;
   let xx=0,xy=0,yy=0;
   for(const p of pts){const a=p.x-sx,b=p.y-sy;xx+=a*a;xy+=a*b;yy+=b*b}
   const angle=.5*Math.atan2(2*xy,xx-yy),dx=Math.cos(angle),dy=Math.sin(angle),nx=-dy,ny=dx,refRho=sx*nx+sy*ny;
   let lo=Infinity,hi=-Infinity;const bins=new Set();for(const p of pts){const t=p.x*dx+p.y*dy;lo=Math.min(lo,t);hi=Math.max(hi,t);bins.add(Math.floor(t/5))}
   const span=hi-lo,coverage=bins.size*5/Math.max(1,span);if(span<short*.23||coverage<.33)continue;
   if(lines.some(l=>Math.abs(nx*l.nx+ny*l.ny)>.998&&Math.abs(refRho-l.rho*(nx*l.nx+ny*l.ny>0?1:-1))<4.2))continue;
   lines.push({nx,ny,rho:refRho,weight:Math.min(1,coverage)*Math.min(1,span/short),span});
   if(lines.length>=64)break;
  }
  function intersect(a,b){const d=a.nx*b.ny-a.ny*b.nx;if(Math.abs(d)<.18)return null;return [(a.rho*b.ny-a.ny*b.rho)/d,(a.nx*b.rho-a.rho*b.nx)/d]}
  const pairs=[],cx=w/2,cy=h/2;
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
   const a=lines[i],b=lines[j],dot=a.nx*b.nx+a.ny*b.ny;if(Math.abs(dot)<.73)continue;
   const da=a.rho-a.nx*cx-a.ny*cy,db=(b.rho-b.nx*cx-b.ny*cy)*(dot>=0?1:-1);
   if(Math.abs(da-db)<short*.22)continue;pairs.push({a,b,weight:a.weight+b.weight})
  }
  const hypotheses=[],hypKeys=new Map();
  for(let i=0;i<pairs.length;i++)for(let j=i+1;j<pairs.length;j++){
   const {a,b}=pairs[i],{a:c,b:d}=pairs[j];if(a===c||a===d||b===c||b===d||Math.abs(a.nx*c.nx+a.ny*c.ny)>.75)continue;
   const p=[intersect(a,c),intersect(a,d),intersect(b,d),intersect(b,c)];if(p.some(x=>!x))continue;
   const q=geom(p);if(!q)continue;
   // If the candidate sides exceed detected line spans too far they are unlikely to be paper.
   const len=q.poly.map((x,i)=>distance(x,q.poly[(i+1)%4]));
   const maxLine=Math.max(a.span,b.span,c.span,d.span);
   if(Math.max(...len)>maxLine*1.55)continue;
   const weight=(pairs[i].weight+pairs[j].weight)/4+.85*q.a,key=q.norm.flat().map(n=>Math.round(n*45)).join(',');
   const old=hypKeys.get(key);if(!old||old.weight<weight)hypKeys.set(key,{q,weight})
  }
  hypotheses.push(...hypKeys.values());hypotheses.sort((a,b)=>b.weight-a.weight);
  candidates.push(...hypotheses.slice(0,260).map(x=>x.q));
  const large=hypotheses.slice().sort((a,b)=>b.q.a-a.q.a).slice(0,90);candidates.push(...large.map(x=>x.q));
  let best=null,bestScore=.70;
  for(const q of candidates){const s=quality(q);if(s!==null&&s>bestScore){bestScore=s;best=q}}
  if(!best)return {points:full(),found:false};
  // A tiny inset removes the dark rim from interpolation, without broad content cropping.
  const center=best.norm.reduce((p,q)=>[p[0]+q[0]/4,p[1]+q[1]/4],[0,0]);
  const p=best.norm.map(v=>v.map((x,i)=>Math.max(0,Math.min(1,center[i]+(x-center[i])*.997))));
  return {points:valid(p)?p:full(),found:valid(p),confidence:bestScore};
 }
 function detect(canvas){
  const s=Math.min(1,520/Math.max(canvas.width,canvas.height)),c=document.createElement('canvas');
  c.width=Math.max(2,Math.round(canvas.width*s));c.height=Math.max(2,Math.round(canvas.height*s));
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(canvas,0,0,c.width,c.height);
  return detectPixels(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height);
 }
 function oriented(img,rotation=0,max=3000){
  const w=img.width||img.naturalWidth,h=img.height||img.naturalHeight,s=Math.min(1,max/Math.max(w,h)),sw=Math.max(1,Math.round(w*s)),sh=Math.max(1,Math.round(h*s));
  const c=document.createElement('canvas'),flip=rotation%2;c.width=flip?sh:sw;c.height=flip?sw:sh;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  ctx.translate(c.width/2,c.height/2);ctx.rotate(rotation*Math.PI/2);ctx.drawImage(img,-sw/2,-sh/2,sw,sh);return c;
 }
 function rotatePoints(p){const moved=p.map(([x,y])=>[1-y,x]);return [moved[3],moved[0],moved[1],moved[2]]}
 // Projective mapping from unit rectangle to the four source corners.
 function project(p){
  const [a,b,c,d]=p,dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1];
  const det=dx1*dy2-dx2*dy1;let g=0,h=0;if(Math.abs(det)>1e-12){g=(dx3*dy2-dx2*dy3)/det;h=(dx1*dy3-dx3*dy1)/det}
  return [b[0]-a[0]+g*b[0],d[0]-a[0]+h*d[0],a[0],b[1]-a[1]+g*b[1],d[1]-a[1]+h*d[1],a[1],g,h];
 }
 // Estimate the slowly-varying paper illumination rather than using one global exposure.
 // A small morphological closing removes narrow handwriting from the background map.
 function backgroundMap(pix,w,h){
  const scale=Math.min(1,440/Math.max(w,h)),bw=Math.max(3,Math.ceil(w*scale)),bh=Math.max(3,Math.ceil(h*scale)),v=new Float32Array(bw*bh);
  const L=(x,y)=>{const i=(Math.max(0,Math.min(h-1,Math.floor(y)))*w+Math.max(0,Math.min(w-1,Math.floor(x))))*4;return (pix[i]*77+pix[i+1]*150+pix[i+2]*29)/256};
  for(let j=0;j<bh;j++)for(let i=0;i<bw;i++){
   const x=(i+.5)*w/bw,y=(j+.5)*h/bh,dx=w/bw*.29,dy=h/bh*.29;
   const a=[L(x,y),L(x-dx,y-dy),L(x+dx,y-dy),L(x-dx,y+dy),L(x+dx,y+dy)];a.sort((a,b)=>a-b);v[j*bw+i]=a[3];
  }
  const radius=Math.max(3,Math.min(9,Math.round(Math.min(bw,bh)*.021)));
  function extreme(a,r,isMax,horizontal){const b=new Float32Array(a.length);
   for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
    let z=a[y*bw+x];for(let k=-r;k<=r;k++){
     const i=horizontal?y*bw+Math.max(0,Math.min(bw-1,x+k)):Math.max(0,Math.min(bh-1,y+k))*bw+x;
     z=isMax?Math.max(z,a[i]):Math.min(z,a[i]);
    }b[y*bw+x]=z;
   }return b;
  }
  const bg=extreme(extreme(extreme(extreme(v,radius,true,true),radius,true,false),radius,false,true),radius,false,false);
  // Smooth the estimate while preserving a genuine hard shadow edge.
  const filtered=new Float32Array(bg.length);
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
   let sum=0,weights=0,center=bg[y*bw+x];
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){const a=bg[Math.max(0,Math.min(bh-1,y+j))*bw+Math.max(0,Math.min(bw-1,x+i))],weight=1/(1+i*i+j*j)*Math.max(.015,1-Math.abs(a-center)/31);sum+=weight*a;weights+=weight}
   filtered[y*bw+x]=sum/weights
  }
  return {map:filtered,w:bw,h:bh};
 }
 function enhancePixels(pix,w,h,mode){
  if(mode==='color')return;
  const bg=backgroundMap(pix,w,h),bw=bg.w,bh=bg.h,b=bg.map;
  // A lookup table avoids expensive per-pixel exponentiation, with gentle contrast
  // rather than binary black-and-white thresholding (important for pencil and formulas).
  const lut=new Float32Array(256*256);
  for(let k=0;k<256;k++)for(let l=0;l<256;l++){
   const base=Math.max(82,k),ratio=Math.max(0,Math.min(1.03,l/base));
   const corrected=Math.min(255,250*Math.pow(ratio,1.26));
   const weight=k<90?.25+Math.max(0,k-55)/35*.5:1;
   lut[k*256+l]=l+(corrected-l)*weight;
  }
  for(let y=0;y<h;y++){
   const by=Math.min(bh-1,Math.max(0,(y+.5)*bh/h-.5)),y0=Math.floor(by),y1=Math.min(bh-1,y0+1),fy=by-y0;
   for(let x=0;x<w;x++){
    const bx=Math.min(bw-1,Math.max(0,(x+.5)*bw/w-.5)),x0=Math.floor(bx),x1=Math.min(bw-1,x0+1),fx=bx-x0,idx=(y*w+x)*4;
    const R=pix[idx],G=pix[idx+1],B=pix[idx+2],l=(R*77+G*150+B*29)/256;
    const a=b[y0*bw+x0],c=b[y0*bw+x1],d=b[y1*bw+x0],e=b[y1*bw+x1];
    let base=(a*(1-fx)+c*fx)*(1-fy)+(d*(1-fx)+e*fx)*fy;
    // Keep actual white paper on either side of hard shadow boundaries from being haloes.
    const hi=Math.max(a,c,d,e),lo=Math.min(a,c,d,e);
    if(hi-lo>26&&l>lo-10){const near=[a,c,d,e].reduce((s,q)=>Math.abs(q-l)<Math.abs(s-l)?q:s,base);if(Math.abs(near-l)<16)base=near}
    let adjusted=lut[Math.max(0,Math.min(255,Math.round(base)))*256+Math.max(0,Math.min(255,Math.round(l)))];
    // Never hard-threshold. Preserve relative chroma and low-contrast colored annotations.
    if(mode==='gray'){pix[idx]=pix[idx+1]=pix[idx+2]=adjusted}
    else {
     const saturation=Math.max(R,G,B)-Math.min(R,G,B),gain=l>1?adjusted/l:1;
     const amount=saturation>60?.80:1;
     pix[idx]=R*(1+(gain-1)*amount);pix[idx+1]=G*(1+(gain-1)*amount);pix[idx+2]=B*(1+(gain-1)*amount);
    }
   }
  }
 }
 function adjust(c,mode){
  if(mode==='color')return;
  const ctx=c.getContext('2d',{willReadFrequently:true}),data=ctx.getImageData(0,0,c.width,c.height);
  enhancePixels(data.data,c.width,c.height,mode);ctx.putImageData(data,0,0);
 }
 function scan(img,meta,max=3000){
  const src=oriented(img,meta.rotation,3600),w=src.width,h=src.height;
  const p=valid(meta.points)?meta.points:full(),quad=p.map(([x,y])=>[x*(w-1),y*(h-1)]);
  let ow=(distance(quad[0],quad[1])+distance(quad[2],quad[3]))/2+1,oh=(distance(quad[0],quad[3])+distance(quad[1],quad[2]))/2+1;
  if(meta.ratio==='paper'){if(ow>oh)oh=ow/Math.SQRT2;else ow=oh/Math.SQRT2}
  const s=Math.min(1,max/Math.max(ow,oh)),out=document.createElement('canvas');out.width=Math.max(2,Math.round(ow*s));out.height=Math.max(2,Math.round(oh*s));
  const ctx=out.getContext('2d',{willReadFrequently:true});
  if(p.every((a,i)=>distance(a,full()[i])<.001)){ctx.drawImage(src,0,0,out.width,out.height)}
  else {
   const raw=src.getContext('2d').getImageData(0,0,w,h).data,dst=ctx.createImageData(out.width,out.height),pixels=dst.data;
   const [a,b,c,d,e,f,g,j]=project(quad);let k=0;
   for(let y=0;y<out.height;y++){const v=y/(out.height-1);
    for(let x=0;x<out.width;x++,k+=4){const u=x/(out.width-1),den=1+g*u+j*v;
     const sx=Math.max(0,Math.min(w-1,(a*u+b*v+c)/den)),sy=Math.max(0,Math.min(h-1,(d*u+e*v+f)/den));
     const x0=Math.floor(sx),y0=Math.floor(sy),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),tx=sx-x0,ty=sy-y0;
     const i00=(y0*w+x0)*4,i01=(y0*w+x1)*4,i10=(y1*w+x0)*4,i11=(y1*w+x1)*4;
     for(let ch=0;ch<3;ch++)pixels[k+ch]=(raw[i00+ch]*(1-tx)+raw[i01+ch]*tx)*(1-ty)+(raw[i10+ch]*(1-tx)+raw[i11+ch]*tx)*ty;pixels[k+3]=255;
    }
   }
   ctx.putImageData(dst,0,0);
  }
  src.width=1;src.height=1;adjust(out,meta.mode);return out;
 }
 return {full,valid,detect,detectPixels,oriented,rotatePoints,project,scan,area,enhancePixels,backgroundMap};
})();
