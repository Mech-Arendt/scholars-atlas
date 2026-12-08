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
 function detectPixels(pixels,w,h){
  const n=w*h,hist=new Uint32Array(256),lum=new Uint8Array(n);
  for(let i=0,j=0;i<n;i++,j+=4){const l=(pixels[j]*77+pixels[j+1]*150+pixels[j+2]*29)>>8;hist[l]++;lum[i]=l}
  let total=0;for(let i=0;i<256;i++)total+=i*hist[i];
  let count=0,sum=0,best=-1,threshold=125;
  for(let i=0;i<256;i++){count+=hist[i];sum+=i*hist[i];if(!count||count===n)continue;const d=sum/count-(total-sum)/(n-count),v=count*(n-count)*d*d;if(v>best){best=v;threshold=i}}
  if(best<0)return {points:full(),found:false};
  threshold=Math.max(90,Math.min(238,threshold+12));
  const seen=new Uint8Array(n),queue=new Int32Array(n);let biggest=0,boundary=null,border=0;
  for(let i=0;i<n;i++){if(seen[i]||lum[i]<threshold)continue;let tail=1,head=0;queue[0]=i;seen[i]=1;const edges=[];let sides=0;
   while(head<tail){const idx=queue[head++],x=idx%w,y=(idx/w)|0;let edge=false;
    if(x===0){sides|=1;edge=true}if(x===w-1){sides|=2;edge=true}if(y===0){sides|=4;edge=true}if(y===h-1){sides|=8;edge=true}
    for(const ni of [x>0?idx-1:-1,x<w-1?idx+1:-1,y>0?idx-w:-1,y<h-1?idx+w:-1]){
     if(ni<0||lum[ni]<threshold){edge=true;continue}if(!seen[ni]){seen[ni]=1;queue[tail++]=ni}
    }
    if(edge)edges.push([x/(w-1),y/(h-1)]);
   }
   if(tail>biggest){biggest=tail;boundary=edges;border=sides}
  }
  // A full-page screenshot or a poorly separated background should stay untouched.
  if(!boundary||biggest/n<.10||biggest/n>.94||((border&(border-1))!==0))return {points:full(),found:false};
  let poly=hull(boundary);if(poly.length<4)return {points:full(),found:false};
  // Reduce the convex hull to its four most important corners.
  while(poly.length>4){let j=0,b=Infinity;for(let i=0;i<poly.length;i++){const score=Math.abs(cross(poly[(i+poly.length-1)%poly.length],poly[i],poly[(i+1)%poly.length]));if(score<b){b=score;j=i}}poly.splice(j,1)}
  let start=0;for(let i=1;i<4;i++)if(poly[i][0]+poly[i][1]<poly[start][0]+poly[start][1])start=i;
  poly=poly.slice(start).concat(poly.slice(0,start));
  const a=area(poly);if(!valid(poly)||a<.13||a>.96||biggest/n/a<.62||biggest/n/a>1.2)return {points:full(),found:false};
  // Include a narrow safety margin so the edge writing is not clipped.
  const center=poly.reduce((p,q)=>[p[0]+q[0]/4,p[1]+q[1]/4],[0,0]);
  poly=poly.map(p=>p.map((v,i)=>Math.max(0,Math.min(1,center[i]+(v-center[i])*1.018))));
  return {points:valid(poly)?poly:full(),found:valid(poly)};
 }
 function detect(canvas){
  const s=Math.min(1,420/Math.max(canvas.width,canvas.height)),c=document.createElement('canvas');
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
 function adjust(c,mode){
  if(mode==='color')return;
  const ctx=c.getContext('2d',{willReadFrequently:true}),data=ctx.getImageData(0,0,c.width,c.height),pix=data.data;
  if(mode==='gray'){for(let i=0;i<pix.length;i+=4){const l=(pix[i]*77+pix[i+1]*150+pix[i+2]*29)>>8;pix[i]=pix[i+1]=pix[i+2]=l}ctx.putImageData(data,0,0);return}
  // Gentle levels adjustment only; never threshold away thin pencil/math strokes.
  const hist=new Uint32Array(256);let n=0;
  for(let i=0;i<pix.length;i+=32){hist[(pix[i]*77+pix[i+1]*150+pix[i+2]*29)>>8]++;n++}
  const q=f=>{let s=0;for(let i=0;i<256;i++){s+=hist[i];if(s>=n*f)return i}return 255};
  const low=Math.min(42,q(.025)),high=Math.max(165,q(.96)),gain=Math.min(1.45,255/Math.max(100,high-low));
  const lut=Uint8ClampedArray.from({length:256},(_,v)=>v*.3+Math.max(0,Math.min(255,(v-low)*gain))*.7);
  for(let i=0;i<pix.length;i+=4){pix[i]=lut[pix[i]];pix[i+1]=lut[pix[i+1]];pix[i+2]=lut[pix[i+2]]}ctx.putImageData(data,0,0);
 }
 function scan(img,meta,max=2600){
  const src=oriented(img,meta.rotation,3200),w=src.width,h=src.height;
  const p=valid(meta.points)?meta.points:full(),quad=p.map(([x,y])=>[x*(w-1),y*(h-1)]);
  const ow=(distance(quad[0],quad[1])+distance(quad[2],quad[3]))/2+1,oh=(distance(quad[0],quad[3])+distance(quad[1],quad[2]))/2+1;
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
 return {full,valid,detect,detectPixels,oriented,rotatePoints,project,scan,area};
})();
