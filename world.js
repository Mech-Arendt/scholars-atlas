'use strict';
const FIELDS=[
 {id:'math',name:'数学',facility:'星見の数学学院',x:245,y:159,color:'#8798a5',roof:'#8195a2',type:'observatory',keys:['数学','解析','積分','微分','行列','線形','固有値','極限','関数','定理','確率','ヤコビ','ヘッセ','mathemat','calculus','algebra','eigen']},
 {id:'mechanics',name:'力学',facility:'機巧工房',x:510,y:212,color:'#a18468',roof:'#a88a72',type:'workshop',keys:['力学','運動','コリオリ','角運動量','慣性','速度','加速度','力積','ニュートン','mechanic','coriolis','torque']},
 {id:'electric',name:'電磁気・回路',facility:'雷光の通信塔',x:584,y:359,color:'#ab9c67',roof:'#9f9367',type:'tower',keys:['電磁','電気','電場','電位','電荷','電流','回路','抵抗','インピーダンス','ガウス','磁場','電圧','electric','gauss','circuit']},
 {id:'fluid',name:'流体・航空',facility:'風の観測所',x:526,y:552,color:'#82a096',roof:'#829d90',type:'windmill',keys:['流体','航空','翼','揚力','抗力','ベルヌーイ','粘性','レイノルズ','空力','鳥人間','fluid','aero','bernoulli']},
 {id:'chem',name:'化学・材料',facility:'錬成研究所',x:267,y:687,color:'#af8c85',roof:'#ab8277',type:'lab',keys:['化学','反応','分子','原子','モル','材料','結晶','金属','熱力','放射線','銅線','chemistry','molecule','material']},
 {id:'bio',name:'生物・自然',facility:'緑の植物院',x:103,y:567,color:'#819468',roof:'#8c9c72',type:'greenhouse',keys:['生物','細胞','植物','遺伝','酵素','生態','自然','biology','cell','plant']},
 {id:'human',name:'言語・人文',facility:'旧都の文書館',x:105,y:366,color:'#ad9978',roof:'#a99575',type:'archive',keys:['英語','ドイツ語','言語','文学','歴史','哲学','経済','政治','社会','英文','英単語','english','german','history']},
 {id:'other',name:'その他の研究',facility:'未知の学術館',x:104,y:143,color:'#929784',roof:'#889481',type:'library',keys:[]}
];
const COMBOS=[
 {id:'flight',name:'学際研究',facility:'飛翔研究島',x:815,y:618,roof:'#859d91',type:'windmill',needs:['math','mechanics','fluid']},
 {id:'power',name:'学際研究',facility:'動力機関島',x:808,y:340,roof:'#a18f6c',type:'tower',needs:['mechanics','electric']}
];
function activeCombos(counts){return COMBOS.filter(q=>q.needs.every(k=>counts[k]>0))}
const START={id:'start',name:'中央研究室',facility:'始まりの研究室',x:367,y:378,color:'#8f9d7b',roof:'#a08264',type:'library'};
const FIELD_BY_ID=Object.fromEntries(FIELDS.map(f=>[f.id,f]));
// Original hand-authored ink-and-cel atlas. No generated image textures.
const INK='#3f4e44', GREEN='#a2ad88', PALE='#dce0be', SAGE='#839571', GRASS='#c7cba5';
const WATER='#789d9d', DEEP='#537c83', PAPER='#eddfbd', ROOF='#93644f', WOOD='#907958';
const svg=(name,attrs={},content='')=>'<'+name+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'>'+content+'</'+name+'>';
const path=(d,fill='none',stroke='none',w=1.5,extra={})=>svg('path',{d,fill,stroke,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round',...extra});
const ellipse=(cx,cy,rx,ry,fill,stroke='none',w=1.3)=>svg('ellipse',{cx,cy,rx,ry,fill,stroke,'stroke-width':w});
const group=(x,y,s,art,extra={})=>svg('g',{transform:'translate('+x+' '+y+') scale('+s+')',...extra},art);
const rect=(x,y,w,h,fill,extra={})=>svg('rect',{x,y,width:w,height:h,fill,...extra});
const artPath=(d,fill=PAPER,w=1.8)=>path(d,fill,INK,w);
const details=(d,stroke=INK,w=1.2)=>path(d,'none',stroke,w);
function tree(x,y,s=1,t=0){
 const forms=[
 ['M-17 -12 Q-28 -18 -23 -31 Q-26 -40 -14 -45 Q-6 -56 3 -48 Q14 -52 21 -40 Q30 -34 24 -21 L13 -13 Q8 -9 -1 -13Z','#778d6d','M-16 -18 Q-21 -28 -16 -36 M-7 -19 Q-10 -29 -7 -42 M3 -16 Q8 -26 7 -42 M13 -18 Q20 -26 18 -33'],
 ['M-15 -11 Q-21 -23 -15 -32 Q-19 -43 -7 -49 Q-2 -61 7 -51 Q16 -46 15 -35 Q25 -25 18 -14 Q9 -8 -1 -13Z','#8e9e77','M-12 -16 Q-14 -34 -7 -40 M0 -18 Q-4 -34 3 -49 M8 -17 Q13 -30 10 -39'],
 ['M-17 -13 Q-10 -24 -14 -29 Q-8 -38 -10 -43 Q-4 -56 0 -64 Q5 -50 11 -46 L9 -38 Q16 -30 11 -24 Q20 -19 17 -13 Q3 -9 -17 -13Z','#557b62','M-11 -15 L-1 -22 L10 -16 M-9 -28 L0 -36 L10 -27 M-5 -42 L0 -49 L6 -40']
 ];let [d,c,l]=forms[t%3];
 return group(x,y,s,path('M-2 0 L-2 -29 L1 -30 L4 0Z','#877253',INK,1)+path(d,c,'#536d55',1.15)+details(l,'#536d55',.9)+details('M-2 -4 Q0 -12 0 -20','#576850',.95));
}
function shrub(x,y,s=1){return group(x,y,s,path('M-19 2 Q-28 -6 -17 -12 Q-13 -21 -3 -17 Q2 -25 11 -16 Q26 -17 23 -6 Q29 3 15 5 Q1 9 -19 2Z','#9fba85','#79956e',1.2)+path('M-10 -11 Q-5 -15 1 -13 M7 -11 Q13 -14 17 -8','none','#c7d5a0',1.4))}
function rock(x,y,s=1){return group(x,y,s,path('M-13 3 Q-17 -2 -10 -7 Q-8 -14 2 -12 Q10 -13 14 -4 L11 3 Q0 6 -13 3Z','#a7ae9a','#808a77',1.2)+path('M-10 -6 Q0 -10 5 -5','none','#d0d2b8',1.4))}
function grasses(x,y,s=1){return group(x,y,s,details('M-9 2 Q-12 -3 -13 -6 M-3 3 Q-5 -1 -3 -8 M5 3 Q6 -3 11 -5','#88a377',1.5))}
function flowers(x,y,s=1){return group(x,y,s,details('M-6 3 L-8 -5 M0 4 Q-1 -1 0 -9 M6 4 L9 -4','#8a9c72',1.1)+ellipse(-8,-5,2.1,2.2,'#c6a35e')+ellipse(0,-9,2.4,2.4,'#c18e76')+ellipse(9,-4,2.0,2.0,'#c6a35e'))}
function windowArt(x,y,s=1){
 return group(x,y,s,artPath('M-7 7 L-7 -5 Q-7 -9 -1 -9 Q5 -9 7 -5 L7 7Z','#819893',1.3)+details('M0 -8 L0 7 M-7 -1 L7 -1','#e7d6b4',1.4));
}
function door(x,y,s=1){return group(x,y,s,artPath('M-10 11 L-10 -6 Q-9 -17 0 -18 Q11 -16 10 -6 L10 11Z','#95795f',1.5)+details('M-6 9 L-6 -5 M2 10 L2 -9','#6d6751',1)+ellipse(6,0,1.4,1.4,'#edcf88'))}
function roofTile(d){return artPath(d,ROOF,1.9)}
function littleHouse(roof=ROOF){
 return path('M-45 15 Q-8 23 48 17 Q53 26 19 29 Q-26 30 -48 22Z','#aabc8b')+
 artPath('M-32 14 L-32 -21 Q-4 -27 29 -20 L33 14 Q6 20 -32 14Z',PAPER,1.7)+
 artPath('M19 -20 L36 -16 L36 11 L27 15 L27 -19Z','#d3c5a5',1.5)+
 artPath('M-43 -20 Q-24 -30 -17 -46 Q2 -50 16 -42 Q27 -23 44 -16 Q13 -11 -4 -14 Q-22 -13 -43 -20Z',roof,1.9)+
 details('M-26 -24 Q-4 -23 22 -18 M-15 -40 Q-8 -34 -8 -28','#955f50',1.1)+
 artPath('M20 -37 L20 -53 Q27 -56 31 -53 L31 -31Z','#b39a7e',1.4)+
 artPath('M18 -53 Q26 -55 34 -53 L34 -49 L18 -49Z','#856b58',1.3)+
 windowArt(-19,-4,.86)+windowArt(16,-4,.78)+door(-1,4,.84)+
 details('M-33 15 Q-5 20 30 15','#8f8c6b',1.1);
}
function mainCottage(){
 const roof='#845e4f',front='#e8d7b1',side='#bdad8c',dark='#53675f';
 const arched=(x,y,k=1)=>group(x,y,k,artPath('M-4 7 L-4 -3 Q0 -11 4 -3 L4 7Z',dark,1.1)+details('M0 -6 V7 M-4 0 H4','#dbccab',.8));
 const masonry=(d)=>details(d,'#ae9e7c',.95);
 return path('M-99 28 Q-65 8 -12 14 Q45 8 94 30 L78 59 Q0 77 -103 49Z','#a6ae88','#879778',1.2)
 +path('M-74 28 L-33 7 L52 7 L85 34 L42 60 L-29 55Z','#d5c69e','#ad9b78',1.1)
 +artPath('M-90 25 L-89 -16 L-27 -30 L-25 16 L-45 40Z',side,1.6)
 +artPath('M-90 -16 L-44 -6 L-44 40 L-90 25Z',front,1.7)
 +artPath('M-98 -16 L-75 -43 L-22 -31 L-44 -5Z',roof,1.7)
 +artPath('M-75 -43 L-31 -50 L-16 -31 L-22 -26Z','#6c5146',1.2)
 +masonry('M-88 18 L-47 30 M-87 10 L-79 12 M-76 28 L-76 31 M-42 32 L-24 19 M-82 -30 L-51 -19 M-78 -35 L-47 -24')
 +arched(-77,2,.83)+arched(-61,6,.83)+arched(-35,2,.76)
 +artPath('M28 15 L31 -29 L84 -15 L85 24 L43 39Z',side,1.7)
 +artPath('M44 -6 L85 -15 L85 24 L44 39Z',front,1.7)
 +artPath('M24 -29 L46 -47 L91 -20 L84 -13 L44 -6Z',roof,1.8)
 +artPath('M31 -29 L46 -47 L46 -19 L44 -6Z','#b2866d',1.4)
 +masonry('M46 -34 L78 -15 M47 -39 L82 -20 M46 30 L84 18 M56 36 L56 33')
 +arched(54,9,.87)+arched(71,5,.85)
 +artPath('M-29 20 L-29 -32 L29 -32 L29 21 L0 34Z',front,1.9)
 +artPath('M0 34 L29 21 L29 -32 L1 -19Z',side,1.4)
 +artPath('M-37 -33 L0 -59 L37 -34 L0 -19Z',roof,2.0)
 +masonry('M-24 -36 L0 -51 L29 -33 M-17 -33 L2 -44 L22 -32 M-25 17 L-9 22 M16 18 L26 14')
 +artPath('M-16 -26 L-16 -68 L14 -68 L14 -26 L0 -17Z',front,1.9)
 +artPath('M0 -17 L14 -26 L14 -68 L0 -58Z',side,1.5)
 +artPath('M-22 -66 L0 -101 L21 -66 L0 -55Z','#536f69',1.9)
 +details('M0 -101 L0 -116',INK,1.5)+path('M0 -116 Q7 -120 13 -114 L0 -110Z','#ad855b',INK,.8)
 +arched(-8,-46,.95)+arched(7,-50,.79)
 +ellipse(-2,-31,4.5,4.5,'#c9bd94',INK,1)+details('M-2 -34 V-31 L0 -30',INK,.9)
 +artPath('M-13 28 L-13 8 Q0 -11 13 8 L13 28 L0 34Z','#566a60',1.4)+details('M0 1 V31','#c7bea0',.9)
 +arched(-21,-8,.75)+arched(21,-11,.75)
 +path('M-15 32 L0 38 L16 33 L21 39 L0 46 L-20 39Z','#c3b18b','#8b8e72',1.1)
 +path('M-10 47 L0 44 L11 48 L0 51Z','#9fbaad','#697f71',.9)
 +tree(-94,31,.72,2)+tree(87,30,.67,2)
 +details('M-63 42 L-47 49 M46 50 L63 45','#b0a17e',1.1)
}
function observatory(){
 return path('M-44 25 Q6 34 43 26 Q47 34 0 38 Q-28 36 -46 30Z','#a6bf8b')+
 artPath('M-31 23 L-32 -14 Q-24 -28 2 -28 Q26 -26 31 -13 L30 24 Q1 35 -31 23Z','#eadcbb',1.9)+
 artPath('M-39 -12 Q-40 -45 -15 -57 Q3 -67 23 -49 Q38 -36 37 -13 Q0 -2 -39 -12Z','#718888',1.9)+
 details('M-20 -17 Q-25 -42 -11 -57 M1 -10 Q-4 -41 7 -60 M21 -15 Q23 -34 18 -50','#617d82',1.6)+
 artPath('M9 -51 L30 -64 L37 -54 L16 -41Z','#d1ac6e',1.8)+
 artPath('M28 -65 L36 -68 L43 -57 L37 -53Z','#7e8c82',1.5)+
 windowArt(-19,5,.83)+windowArt(20,4,.83)+door(1,14,1)+details('M-31 23 Q0 33 30 24','#a09c7b',1.2)+flowers(35,28,.7);
}
function workshop(){
 return path('M-62 27 Q-36 22 7 24 Q54 22 63 30 Q38 40 -24 37 Q-50 37 -62 31Z','#9eb382')+
 artPath('M-49 25 L-49 -13 Q-14 -19 6 -9 L6 27 Q-21 32 -49 25Z','#e2d2b0',1.8)+
 artPath('M6 27 L7 -12 Q31 -13 52 -7 L53 24 Q34 31 6 27Z','#cabc9b',1.7)+
 artPath('M-61 -13 Q-38 -24 -28 -47 Q-5 -48 11 -28 Q22 -16 29 -12 Q-6 -1 -61 -13Z','#936a53',2)+
 artPath('M11 -28 Q33 -38 49 -26 Q65 -14 65 -7 Q45 -5 7 -12Z','#976e59',1.8)+
 artPath('M38 -27 L39 -54 Q43 -56 49 -53 L49 -25Z','#a78b70',1.6)+details('M-49 -11 L-49 24 M-15 -6 L-15 26 M8 -10 L8 27 M28 -7 L28 25','#92785e',1.5)+
 artPath('M-38 28 L-38 7 Q-23 -2 -16 6 L-16 27Z','#837b65',1.5)+windowArt(19,3,.77)+
 group(43,15,.9,ellipse(0,0,13,13,'#b99461',INK,1.8)+ellipse(0,0,4,4,'#826f57',INK,1)+details('M-11 -1 L11 1 M0 -11 L0 11 M-8 -8 L8 8 M-8 8 L8 -8','#76694f',1.5))+
 details('M-48 -16 Q-22 -15 1 -12 M23 -22 Q42 -20 54 -14','#845e4f',1.1)+flowers(-53,29,.7);
}
function tower(){
 return path('M-36 29 Q-8 22 25 26 Q38 33 11 38 Q-23 40 -36 29Z','#a4bb8c')+
 artPath('M-18 27 Q-14 2 -12 -35 Q1 -41 15 -35 Q12 -4 19 27 Q3 35 -18 27Z','#e4d5b5',1.9)+
 artPath('M-25 -35 Q-12 -52 1 -69 Q16 -48 25 -35 Q7 -26 -25 -35Z','#a38455',1.9)+
 details('M1 -68 Q2 -81 0 -91 M0 -89 Q9 -87 18 -91','#766b50',1.8)+
 details('M-15 -84 Q-22 -90 -17 -97 M17 -84 Q22 -90 19 -97','#8b9873',1.2)+
 windowArt(1,-21,.6)+windowArt(2,-1,.66)+door(2,19,.75)+details('M-20 28 Q0 34 20 28','#a49a74',1.1)+shrub(-23,26,.65);
}
function windmill(){
 return path('M-38 26 Q-7 19 29 23 Q45 32 12 37 Q-27 39 -38 26Z','#a9bf89')+
 artPath('M-24 26 Q-16 1 -15 -33 Q-3 -39 15 -32 Q16 -4 25 26 Q2 34 -24 26Z','#e4d5b1',1.9)+
 artPath('M-24 -32 Q-13 -43 2 -56 Q18 -44 25 -32 Q0 -24 -24 -32Z','#a67d5f',1.9)+
 windowArt(2,0,.65)+door(3,20,.78)+
 group(0,-33,1,svg('g',{transform:'rotate(-16)'},[0,90,180,270].map(r=>svg('g',{transform:'rotate('+r+')'},artPath('M-1 -2 Q-2 -15 -10 -32 L-2 -37 Q8 -21 5 -4Z','#d8c7a1',1.7)+details('M-1 -30 L3 -10','#917d5e',1.1))).join('')+ellipse(0,0,4.5,4.5,'#886f57',INK,1.6)))+flowers(-29,28,.7);
}
function greenhouse(){
 return path('M-57 27 Q-24 20 39 22 Q60 30 34 38 Q-22 39 -57 27Z','#a2b986')+
 artPath('M-47 24 L-47 -13 Q-44 -41 -16 -47 Q8 -49 27 -34 Q43 -24 45 -8 L45 24 Q1 33 -47 24Z','#bcc8ad',1.9)+
 path('M-42 21 L-42 -9 Q-14 -21 15 -16 Q32 -12 40 -3 L40 22 Q6 31 -42 21Z','#9fbd9e')+
 [ -29,-10,8,26 ].map((x,i)=>group(x,18,.55,shrub(0,0,1)+flowers(2,-7,1.1))).join('')+
 details('M-47 -13 Q-4 -25 45 -8 M-31 27 L-30 -18 Q-30 -35 -17 -45 M-10 28 L-9 -20 Q-8 -36 0 -47 M11 29 L10 -17 Q11 -36 8 -43 M30 27 L29 -13 Q28 -29 18 -39','#809a85',1.6)+
 artPath('M-9 27 L-9 2 Q0 -3 9 1 L9 27Z','#a7bba5',1.5)+details('M0 1 L0 26','#839e89',1.1)+flowers(-46,29,1.05)+shrub(47,26,.6);
}
function archive(){
 return path('M-52 30 Q-25 23 30 25 Q59 32 24 41 Q-19 42 -52 30Z','#a6bc8a')+
 artPath('M-44 25 L-43 -25 Q0 -31 44 -24 L43 25 Q0 34 -44 25Z','#e3d4b6',1.8)+
 artPath('M-50 -24 Q-29 -38 -17 -51 Q2 -57 19 -49 Q30 -34 50 -25 Q9 -17 -50 -24Z','#8c7961',2)+
 artPath('M-17 -25 Q1 -43 19 -25 L18 27 L-18 28Z','#f0e6cd',1.6)+
 artPath('M-20 -28 Q0 -46 22 -28 Q0 -22 -20 -28Z','#b4a287',1.5)+
 door(0,17,1.05)+windowArt(-30,-4,.95)+windowArt(29,-2,.86)+
 details('M-16 -24 L-16 26 M16 -23 L16 27','#a79d7e',1.6)+
 path('M-23 28 Q0 32 23 28 L25 33 Q0 37 -26 34Z','#c6b595','#8a8b71',1.1)+flowers(-42,28,.8)+flowers(41,28,.7);
}
function laboratory(){
 return path('M-47 27 Q2 19 45 27 Q52 35 4 38 Q-27 39 -47 27Z','#acbf8a')+
 artPath('M-39 23 L-38 -20 Q-5 -30 31 -18 L34 24 Q1 33 -39 23Z','#eadfc1',1.9)+
 artPath('M-49 -20 Q-27 -34 -15 -51 Q7 -54 19 -38 Q26 -27 44 -19 Q6 -9 -49 -20Z','#a47763',2)+
 artPath('M26 -23 L27 -51 Q35 -54 42 -50 L40 -21Z','#b2a187',1.5)+details('M24 -50 L44 -47','#857861',1.6)+
 windowArt(-25,-3,.9)+door(-7,16,.9)+artPath('M11 -5 Q27 -10 30 -1 L30 20 L11 22Z','#938f71',1.4)+
 path('M18 4 L18 9 L13 15 Q15 20 25 16 L21 9 L21 4Z','#b5caa1','#697a60',1.1)+flowers(-35,27,.7)+shrub(37,25,.55);
}
const LAND_ART={start:mainCottage,math:observatory,mechanics:workshop,electric:tower,fluid:windmill,chem:laboratory,bio:greenhouse,human:archive,other:()=>littleHouse('#94876e'),flight:windmill,power:tower};
function landmark(f,tier=1){
 let a=LAND_ART[f.id]?.()||littleHouse();
 if(tier>=2)a=group(-52,7,.51,littleHouse('#a78a6c'))+a;
 if(tier>=3)a+=group(52,21,.46,littleHouse('#839b80'))+flowers(-42,35,1);
 return a;
}
// The atlas is composed as an illustrated copperplate map: one coherent landmass,
// differently shaped regions, purposeful clearings and a restrained coastal line.
function landscape(){
 let art=rect(-600,-600,2200,2200,WATER);
 // Surrounding sea, irregular ringing shoals with no gradients or filter effects.
 const land='M-32 138 Q-21 70 34 51 Q78 11 133 25 Q185 3 233 22 Q281 8 313 23 Q363 -3 398 17 Q449 30 481 11 Q545 8 577 33 Q627 32 665 59 Q684 88 672 130 Q649 174 666 205 Q672 225 644 245 Q611 268 625 300 Q642 326 615 354 Q579 393 612 434 Q640 461 621 488 Q599 511 570 534 Q534 566 555 605 Q581 641 549 658 Q515 686 497 721 Q485 757 506 792 Q514 821 468 836 Q388 866 332 847 Q290 832 252 849 Q192 870 151 837 Q114 815 74 814 Q16 809 -4 773 Q-24 739 1 700 Q20 671 0 645 Q-32 621 -18 590 Q11 552 -6 528 Q-38 498 -28 462 Q-8 441 -17 412 Q-43 373 -28 350 Q-8 319 -20 287 Q-45 256 -26 224 Q-3 193 -32 138Z';
 art+=path(land,'#ccc6a0','#9db8b1',23)+path(land,'#dcd6ae','#587d73',2.3)+path(land,'#dad8b3','#aab294',1);
 art+=svg('defs',{},svg('clipPath',{id:'atlas-landform'},path(land,'white')));
 const clippedStart=art.length;
 // North-west escarpment. Ridge silhouettes are intentionally uneven.
 art+=path('M-100 116 Q-12 61 13 7 L47 37 L83 -26 L123 12 L158 -38 L224 34 L250 11 L295 42 L319 1 L354 49 L392 11 L426 41 L450 20 L506 69 Q570 50 625 77 L639 118 Q570 137 505 111 Q442 135 380 117 Q316 158 256 122 Q199 155 143 136 Q67 176 -100 147Z','#9ba89c','#6b8176',1.4);
 art+=path('M-20 85 L13 7 L48 38 L83 -26 L111 14 L96 8 L84 -4 L64 42 L48 50 L24 29 L8 69Z M97 43 L158 -38 L211 23 L191 14 L166 -13 L159 4 L147 -11 L135 17Z M269 61 L319 1 L351 46 L328 31 L319 23 L307 41Z M358 60 L392 11 L423 40 L399 30 L391 26 L380 44Z','#d8decb');
 art+=path('M-25 116 L13 35 L47 77 L82 4 L119 65 L157 4 L194 67 L222 54 L255 101 L280 68 L316 36 L343 90 L388 41 L424 75 L450 32 L493 83 L543 73 L608 107 L591 142 L514 134 L470 155 L409 130 L355 165 L309 136 L242 157 L174 145 L90 174 L-25 159Z','#798f7e','#687f73',1.35);
 // Mountain faces, with deliberately spaced engraved strokes.
 ['M13 35 L22 72 L43 88','M54 84 L67 49 L82 4','M84 20 L91 66 L116 87','M157 4 L151 46 L174 77','M155 29 L134 90','M188 77 L208 67 L237 107','M316 36 L309 82 L331 109','M388 41 L374 89 L394 111','M450 32 L446 71 L475 100','M526 86 L509 118'].forEach(d=>art+=details(d,'#526f66',1.6));
 // Woodland plateau, South marshland and open farmland separated by terrain.
 art+=path('M-75 159 Q35 121 100 148 Q179 168 206 212 Q239 271 193 302 Q150 332 72 302 Q-13 274 -75 313Z','#a2b28a','#8da27e',1.1);
 art+=path('M-60 198 Q39 155 107 178 Q161 198 171 236 Q177 275 124 282 Q63 279 -60 299Z','#819972','#738b6c',1.2);
 art+=path('M376 140 Q469 159 535 141 Q597 127 650 158 L651 209 Q579 237 538 207 Q472 188 414 215 Q380 213 376 140Z','#a9b58d');
 art+=path('M400 258 Q484 228 548 260 Q583 291 610 305 L610 349 Q543 371 500 339 Q438 317 400 341 Q377 293 400 258Z','#bdc49a');
 art+=path('M-60 466 Q47 412 106 456 Q179 477 222 529 Q239 569 198 613 Q138 645 84 613 Q4 578 -60 606Z','#a5b38c','#8a9d78',1.05);
 art+=path('M-25 507 Q34 464 85 490 Q132 513 146 558 Q104 590 45 575 Q3 564 -25 590Z','#7e9b77','#738d70',1.05);
 art+=path('M378 485 Q436 452 495 476 Q537 487 562 508 L542 568 Q499 589 475 564 Q426 522 388 545Z','#a4b38a','#8c9e7c',1.1);
 art+=path('M-60 709 Q34 652 106 694 Q154 737 205 726 Q297 677 332 718 Q357 752 416 746 L497 721 Q485 756 506 792 Q514 821 468 849 Q368 883 270 874 L-60 875Z','#abb690','#8b9e7d',1.05);
 // River and lake: the form is irregularly wide rather than a uniform stripe.
 const river='M395 80 C396 111 366 127 375 163 C386 193 336 223 319 249 C294 274 264 278 260 313 C252 347 223 370 226 407 C230 441 273 449 294 478 C315 508 294 538 323 567 C351 593 385 597 391 627 C398 658 367 689 393 718 C421 745 464 759 485 813';
 art+=path(river,'none','#8ba591',24)+path(river,'none','#678d89',18)+path(river,'none','#91b0ab',14);
 art+=path('M260 298 C245 289 238 291 222 295 C210 298 197 304 194 316 Q188 330 202 340 Q215 347 215 354 Q219 363 237 363 Q262 359 265 344 Q270 333 275 327 C277 316 270 303 260 298Z','#8caba5','#688d85',1.25)
 +path('M251 306 Q224 295 208 312 Q197 319 206 338 M212 350 Q232 356 244 350','none','#c1d1ba',1.3);
 art+=details('M382 118 Q375 140 379 151 M310 254 Q294 269 283 277 M232 382 Q227 400 232 412 M274 454 L288 467 M324 558 Q340 581 358 586 M392 644 Q387 659 384 673 M422 739 Q445 751 459 768','#c3d1b8',1.3);
 // Fields below the university, distinct little terraces in a broad clearing.
 const field=(d,c)=>path(d,c,'#9ba17c',1.0);
 art+=field('M307 448 Q341 437 365 445 L389 468 Q351 480 324 471Z','#b6b486')
 +field('M328 476 Q360 486 390 472 L400 491 Q366 506 339 496Z','#c5bc88')
 +field('M350 504 Q383 513 404 494 L414 513 Q382 528 357 520Z','#aaad80')
 +details('M328 453 Q351 453 365 462 M340 450 Q360 450 376 461 M342 480 Q365 483 386 477 M351 487 Q372 487 392 484 M366 509 Q387 510 403 505','#919874',1.05);
 // Narrow lanes around the central study cloister.
 const road='M-30 382 Q58 368 106 393 Q165 427 218 404 Q253 392 281 403 Q307 422 351 418 Q399 415 424 399 Q474 368 510 401 Q567 446 613 416';
 art+=path(road,'none','#a8a17b',6.4)+path(road,'none','#eadab3',4.2);
 art+=group(227,401,1,svg('g',{transform:'rotate(14)'},artPath('M-18 -6 Q0 -12 18 -6 L18 7 Q0 1 -18 7Z','#bba98b',1.35)+details('M-13 -5 L-13 5 M-5 -7 L-5 3 M4 -7 L4 3 M13 -5 L13 5','#82775f',1)));

 // Clusters use many sizes and different silhouettes, focused ONLY on the forested land.
 const copses=[
 [29,165,.7,2],[48,153,.82,2],[62,175,.75,0],[80,169,.66,1],[102,184,.84,2],[121,190,.68,0],[35,204,.91,0],[62,209,.62,2],[76,216,.73,1],[109,224,.72,0],[134,235,.9,2],[139,258,.65,1],[110,252,.7,0],[68,254,.78,2],[44,243,.6,0],[23,259,.62,1],
 [184,147,.82,2],[200,165,.68,2],[215,148,.59,1],[276,142,.83,2],[295,162,.74,2],
 [466,173,.64,2],[481,185,.73,0],[495,162,.8,2],[514,180,.58,1],[571,171,.73,2],[588,184,.68,2],
 [73,462,.72,1],[89,471,.82,2],[105,483,.75,0],[29,497,.85,2],[43,515,.68,0],[63,525,.8,2],[84,516,.58,1],[105,536,.79,0],[120,554,.85,2],[90,560,.71,1],[55,557,.86,0],[34,579,.66,1],
 [157,600,.64,2],[171,591,.75,0],[183,614,.55,1],
 [441,490,.64,2],[457,483,.82,2],[472,500,.62,0],[484,513,.71,2],[493,493,.62,2],
 [27,692,.85,2],[48,707,.74,0],[65,692,.61,1],[85,717,.83,2],[99,738,.6,0],[145,766,.75,2],[160,780,.6,0],[303,757,.7,2],[322,773,.61,1],[347,749,.81,2],[370,768,.66,0],[438,765,.73,2],[457,784,.61,1]
 ];
 copses.sort((a,b)=>a[1]-b[1]).forEach(t=>art+=tree(...t));
 // A few isolated trees or exposed rocks. Empty meadows remain genuinely empty.
 [[163,341,.72,1],[171,351,.49,2],[322,365,.6,2],[445,368,.67,0],[451,380,.54,2],[520,433,.77,1],[535,446,.54,2],[249,624,.8,1],[266,640,.62,0]].forEach(t=>art+=tree(...t));
 [[154,193,.6],[302,216,.55],[569,295,.65],[165,476,.65],[212,549,.6],[556,638,.8],[386,804,.78]].forEach(t=>art+=rock(...t));
 // Fine contour marks in open ground, no repeating decorative scatter.
 ['M151 327 Q174 313 195 320','M154 334 Q174 324 190 327','M453 286 Q492 266 529 283','M468 296 Q502 280 524 289','M474 305 Q501 293 514 300','M178 444 Q201 437 217 444','M197 450 Q208 446 223 450','M431 568 Q457 552 479 561','M437 576 Q460 568 477 570','M138 664 Q171 648 198 654','M153 672 Q178 662 197 665','M305 702 Q337 685 356 700','M312 709 Q335 697 353 707'].forEach(d=>art+=details(d,'#a2ad88',1.15));
 // Sparse hill relief: interrupted pen strokes, placed only along slopes.
 const contours=[
 ['M243 206 Q273 186 299 192 Q314 195 327 203','#bfc4a1'],
 ['M247 217 Q280 199 307 204','#bfc4a1'],
 ['M318 173 Q332 158 355 157','#a5b394'],
 ['M324 181 Q339 169 352 169','#a5b394'],
 ['M402 252 Q430 233 461 240 Q474 243 489 250','#b1bb92'],
 ['M403 262 Q430 244 456 248','#aab58b'],
 ['M87 442 Q112 425 142 437','#bac49e'],
 ['M93 449 Q116 436 138 443','#bac49e'],
 ['M185 592 Q203 581 216 585','#9fae87'],
 ['M289 655 Q308 640 330 645 Q350 648 363 656','#bec5a1'],
 ['M294 665 Q319 650 345 658','#bec5a1'],
 ['M428 687 Q444 670 464 672','#a7b48d'],
 ['M432 697 Q444 686 462 685','#a7b48d']
 ];
 contours.forEach(([d,c])=>art+=details(d,c,1.7));
 // Cut only terrestrial features to the natural shore; sea details are outside.
 art=art.slice(0,clippedStart)+svg('g',{'clip-path':'url(#atlas-landform)'},art.slice(clippedStart));
 // A small stone quay at the university's road terminus; a boat gives the future islands
 // a geographical connection, not a reward badge. European print-style ink strokes.
 art+=group(610,428,.82,
    path('M-28 -9 L25 -18 L41 -8 L-15 5 L-15 12 L-28 6Z','#c5b99b','#6f806b',1.3)
   +path('M-15 5 L41 -8 L40 -1 L-15 12Z','#9ca189','#6f806b',1.1)
   +details('M-20 -4 L31 -14 M-8 2 L36 -8 M-5 5 V10 M11 0 V6 M28 -4 V1','#8c8c74',1.0)
   +path('M35 18 Q53 21 66 12 L61 23 Q47 30 34 21Z','#806b50','#536d61',1.4)
   +path('M49 18 V-15 L66 13 Q58 17 49 18Z','#e8dfbd','#536d61',1.2)
   +path('M46 17 V-9 L35 15 Q40 17 46 17Z','#c8d0ba','#536d61',1.1)
   +details('M34 27 Q51 32 69 23','#a9c0b5',1.3));
 // Coast and subtle, irregular short hatch marks in the ocean.
 [[665,163,22],[667,299,16],[647,390,24],[658,501,14],[612,600,18],[574,710,24],[534,805,20],[754,213,25],[816,150,14],[858,485,18],[754,696,25]].forEach(([x,y,w])=>{art+=details('M'+x+' '+y+' q'+w/2+' -5 '+w+' 0 m-'+(w*.25)+' 8 q'+w*.3+' -3 '+w*.55+' 0','#b2c8bc',1.5)});
 // Hills and cliff chisel lines give the coast a physical edge without glossy shading.
 ['M672 85 l-3 11 M676 92 l-3 12','M639 263 l-4 10 M646 269 l-6 10','M621 441 l4 10 M625 445 l4 9','M566 574 l3 12 M570 580 l3 9','M515 743 l-2 11 M520 750 l-2 10'].forEach(d=>art+=details(d,'#9e9c79',1.1));
 return art;
}
const TRAILS={other:'M103 179 Q122 211 163 233 Q206 261 207 313 Q202 362 204 399',math:'M245 190 Q268 216 284 241 Q307 275 291 310 Q280 345 310 382 Q324 400 347 418',mechanics:'M510 244 Q534 271 515 303 Q497 332 505 370 Q515 393 510 419',electric:'M584 391 Q579 417 610 429',fluid:'M526 584 Q474 568 464 532 Q453 489 425 412',bio:'M103 597 Q93 554 112 513 Q140 462 126 410',human:'M105 398 Q115 406 126 410',chem:'M267 720 Q248 666 270 623 Q288 591 307 548 Q319 499 347 418'};
function trail(f){
 const d=TRAILS[f.id];return d?path(d,'none','#b8b28b',6.6)+path(d,'none','#e8d7a9',4.3):'';
}
function label(text,y=53,muted=false){
 return svg('text',{x:0,y,'text-anchor':'middle','font-size':muted?17:20,'font-family':'Yu Mincho, Hiragino Mincho ProN, serif','font-weight':muted?'400':'600',fill:muted?'#435d4d':'#263f38','paint-order':'stroke','stroke':muted?'#d7d7b2':'#e0debc','stroke-width':muted?2.3:2.1,'stroke-linejoin':'round','pointer-events':'none','letter-spacing':muted?'.6':'.3'},text);
}
function mapSite(f,n,revealed,index=0){
 const tier=n>=6?3:n>=3?2:1;
 let art=revealed?group(0,0,f.id==='start'?1.02:.93,landmark(f,tier))+label(f.facility,f.id==='start'?66:48)+(f.id!=='start'?label(n+' 冊',64,true):''):'';
 // Unknown regions are named manuscript captions, not buttons disguised as buildings.
 if(!revealed)art=details('M-12 11 Q0 8 12 11','#9ca887',1.15)+label(f.name,0,true);
 const tap=svg('g',{'data-site':f.id,tabindex:0,role:'button','aria-label':revealed?f.facility:f.name+'の未踏地域',style:'cursor:pointer'},rect(-76,-110,152,192,'transparent',{'pointer-events':'all'}));
 return svg('g',{transform:'translate('+f.x+' '+f.y+')'},svg('g',{'aria-hidden':'true','pointer-events':'none'},art)+tap);
}
function island(f,n){
 let land=path('M-91 -4 Q-100 -37 -67 -53 Q-44 -70 -14 -63 Q21 -80 50 -60 Q79 -45 91 -15 Q106 18 76 46 Q44 66 10 57 Q-29 70 -60 47 Q-91 33 -91 -4Z','#e1d5ac','#8ca59b',1.8)+path('M-81 -3 Q-91 -32 -62 -45 Q-40 -61 -15 -54 Q20 -69 45 -51 Q71 -37 81 -13 Q95 17 67 40 Q40 57 10 49 Q-25 59 -55 40 Q-82 26 -81 -3Z',PALE,'#829b78',1.2)+tree(-57,19,.73,0)+tree(57,23,.65,2)+shrub(-38,35,.65)+flowers(39,38,.6);
 return svg('g',{transform:'translate('+f.x+' '+f.y+')','pointer-events':'none'},land)+mapSite(f,n,true);
}
function worldMarkup(counts={}){
 return landscape()+FIELDS.filter(f=>counts[f.id]).map(trail).join('')+
 activeCombos(counts).map(f=>island(f,f.needs.reduce((n,k)=>n+(counts[k]||0),0))).join('')+
 FIELDS.map((f,i)=>mapSite(f,counts[f.id]||0,!!counts[f.id],i)).join('')+mapSite(START,0,true);
}
function facilityArtwork(f,tier=1,muted=false){
 const art=path('M-100 12 Q-65 -10 -32 0 Q-5 16 28 3 Q62 -14 100 8 L100 54 Q49 72 -4 57 Q-50 70 -100 56Z',PALE)+tree(-73,19,.8,0)+tree(76,23,.7,1)+grasses(-58,43,.8)+grasses(57,44,.8)+flowers(35,43,.9)+(muted?label('未踏の地',2,true):group(0,4,1.12,landmark(f,tier)));
 return svg('svg',{viewBox:'-105 -103 210 174',preserveAspectRatio:'xMidYMid meet','aria-hidden':'true'},art);
}
