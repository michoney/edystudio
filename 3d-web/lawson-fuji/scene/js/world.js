/* Scene authored for the original Lawson miniature; native WebGL meshes. */
(function(){
'use strict';
window.makeLawson=function(gl){
 const groups={store:[],street:[],mountain:[],glass:[]}, signs=[];let group='store';
 const rng=mulberry32(228);
 const st=(color,rough=.7,emis=0,metal=0)=>({color:hexLin(color),rough,emis,metal});
 const cream=st('#c6c8bb'),blue=st('#0077b9',.34),metal=st('#9ba9a7',.3,0,.7),dark=st('#263640'),white=st('#f0eee0'),warm=st('#ffe6af',.35,.3);
 function put(mesh,pos,rot){groups[group].push(G.at(mesh,pos,rot||[0,0,0]));}
 function box(w,h,d,x,y,z,s=cream){put(G.box(w,h,d,s),[x,y,z]);}
 function cyl(r,h,x,y,z,s=metal){put(G.cylinder(r,r,h,16,{},s),[x,y,z]);}
 function rod(a,b,r=.018,s=dark){groups[group].push(G.rod(a,b,r,8,s));}
 function tube(path,r=.02,s=dark){groups[group].push(G.tube(path,{radius:r,seg:8,samples:30},s));}
 function sign(w,h,pos,draw,rot=[Math.PI/2,0,0]){
   const c=document.createElement('canvas');c.width=w/h<2?512:w/h>15?2048:1536;c.height=w/h<2?512:w/h>15?144:256;const q=c.getContext('2d');draw(q,c.width,c.height);
   const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   signs.push({gpu:GLU.uploadMesh(gl,G.plane(w,h,1,1,white)),model:M4.compose(M4.create(),pos,rot,null),tex,size:[w,h]});
 }
 function label(text,bg='#edf5ed',fg='#007dbb',size=100){return(q,w,h)=>{q.fillStyle=bg;q.fillRect(0,0,w,h);q.fillStyle=fg;q.font=`600 ${size}px Arial, sans-serif`;q.textAlign='center';q.textBaseline='middle';q.fillText(text,w/2,h/2);};}
 // Shell, open front and an interior that remains visible through the windows.
 box(11,.22,5.1,0,.18,-2.0,st('#b8b7a5'));
 box(10.7,3.35,.18,0,1.95,-4.45);box(.18,3.35,4.9,-5.35,1.95,-2);box(.18,3.35,4.9,5.35,1.95,-2);
 box(10.5,.08,4.7,0,.34,-2,warm);box(10.9,.23,5.0,0,3.7,-2,st('#777f7b'));
 box(11.05,.13,5.2,0,3.89,-2,white);box(11.1,.08,.6,0,3.81,.56,metal);
 box(11.04,.65,.48,0,3.28,.58,blue);box(11.13,.065,.5,0,3.64,.58,white);box(11.13,.065,.5,0,2.95,.58,white);
 sign(10.92,.51,[0,3.28,.827],(q,w,h)=>{q.fillStyle='#e8f1e8';q.fillRect(0,0,w,h);q.fillStyle='#0076b2';q.font='bold '+Math.round(h*1.1)+'px Arial';q.textBaseline='middle';q.fillText('LAWSON',w*.04,h*.51);q.font=Math.round(h*.72)+'px sans-serif';q.fillText('ローソン',w*.45,h*.52);q.font=Math.round(h*.47)+'px sans-serif';q.fillText('野菜 · くだもの',w*.73,h*.51);});
 box(11.13,.1,.9,0,2.89,.55,white);box(10.7,.035,.28,0,2.85,.72,st('#e8f8ff',.3,3.4));
 // Window frames and door handles; glass is drawn after the contents.
 for(let i=0;i<8;i++){let x=-5.18+i*1.48;box(.048,2.43,.07,x,1.66,.59,metal);}
 for(let y of [.45,2.8])box(10.56,.058,.1,0,y,.59,metal);
 for(let i=0;i<7;i++){let x=-4.45+i*1.48;group='glass';box(1.405,2.30,.014,x,1.66,.585,st('#aac6ce',.1));group='store';box(1.42,.33,.02,x,.69,.615,st('#cad6ce',.45));}
 for(let x of [-.76,.76]){box(.068,2.37,.085,x,1.65,.66,metal);rod([x+(x<0?.12:-.12),1.1,.74],[x+(x<0?.12:-.12),1.65,.74],.025,metal);}
 sign(1.1,.23,[0,2.53,.69],label('いらっしゃいませ','#d7e4db','#43716b',96));
 // Fluorescent ceiling fixtures.
 for(let z of [-.75,-2.1,-3.55]){box(8.7,.04,.12,0,3.53,z,st('#fff1ce',.3,3));box(8.8,.06,.24,0,3.58,z,metal);}
 const palette=['#f1bb54','#df8d65','#82ad88','#aad2d2','#e4d9ae','#e8574f','#eeebe0'];
 for(let row=0;row<3;row++){const z=-.65-row*1.38;for(let level=0;level<4;level++){const y=.68+level*.47;box(6.1,.07,.58,-.45,y,z,white);box(6.15,.08,.05,-.45,y+.01,z+.33,blue);for(let i=0;i<26;i++){let x=-3.32+i*.23;box(.14,.27+(i%3)*.025,.17,x,y+.18,z,st(palette[(i+row+level)%7],.48));if(i%4===0)cyl(.048,.038,x,y+.34,z,white);}}}
 for(let z of [-.7,-1.9,-3.1]){box(.2,2.0,.62,4.77,1.46,z,white);box(.09,1.8,.54,4.65,1.48,z,st('#c5e9e1',.22,.4));for(let j=0;j<4;j++)box(.11,.06,.48,4.58,.72+j*.43,z,metal);}
 box(1.6,.9,.65,-3.95,.92,-.02,white);box(1.7,.07,.78,-3.95,1.41,-.02,metal);box(.3,.25,.26,-3.95,1.57,-.02,dark);box(.24,.16,.015,-3.95,1.59,.12,st('#70cbd0',.4,.6));
 sign(1.05,.49,[3.7,1.56,.625],label('ATM','#e9eee4','#b64640',153));
 // Roof equipment with tiny repeated louvers.
 box(1.65,.6,.95,-3.0,4.23,-2.8,white);for(let i=0;i<12;i++)box(.06,.39,.025,-3.72+i*.13,4.23,-2.31,dark);
 box(1.1,.43,.8,3.42,4.15,-3.05,metal);cyl(.11,.75,2.7,4.22,-3.0,dark);box(.4,.03,.34,2.7,4.62,-3.0,metal);
 // Vending machine with actual bottle shapes and a glowing front.
 box(1.08,2.08,.8,-6.1,1.33,.12,white);box(.97,1.87,.042,-6.1,1.35,.543,blue);box(.82,1.12,.04,-6.1,1.61,.571,st('#cde9df',.2,.95));
 for(let r=0;r<3;r++)for(let i=0;i<5;i++){const x=-6.43+i*.165,y=1.26+r*.31;box(.10,.17,.08,x,y,.61,st(palette[(i+r)%7],.35));cyl(.024,.065,x,y+.11,.61,white);box(.085,.025,.014,x,y-.12,.671,st('#76dee0',.3,.8));}
 box(.43,.15,.05,-6.24,.69,.6,dark);box(.12,.28,.05,-5.77,.9,.6,metal);
 sign(.78,.12,[-6.1,2.3,.577],label('DRINKS','#007bb8','#ffffff',117));
 for(let i=0;i<2;i++){box(.53,.73,.5,-4.62+i*.62,.7,1.08,st(i?'#97bca8':'#8ab0c0'));box(.56,.1,.52,-4.62+i*.62,1.13,1.08,dark);box(.25,.035,.015,-4.62+i*.62,1.13,1.35,metal);}
 // Parking guard rails and sidewalk.
 group='street';box(15.8,.16,6.25,0,.12,-1.65,st('#858c86'));box(16,.25,.35,0,.12,1.51,st('#aaafa8'));
 for(let i=0;i<44;i++)box(.32,.27,.38,-7.75+i*.36,.14,1.52,st(i%3?'#b6b9aa':'#939e97'));
 for(let i=0;i<28;i++)box(.13,.04,.67,-3.1+i*.16,.232,1.08,st('#c9b466'));
 for(let i=0;i<9;i++)box(2.65,.018,.32,1.3,.04,2.35+i*.52,st('#c6d0c7',.48));
 box(50,.015,.1,0,.027,7.5,st('#b5ae8b'));box(50,.015,.08,0,.027,1.78,white);
 for(let x=-22;x<25;x+=4.0)box(2,.013,.085,x,.029,10.2,st('#c3b98e'));
 cyl(.38,.015,-3.2,.03,4.2,st('#3b4b50',.25,0,.7));for(let i=0;i<8;i++)box(.57,.01,.015,-3.2,.043,3.95+i*.065,metal);
 for(let x of [3.3,5.7])tube([[x,.25,1.04],[x,1.0,1.04],[x+.5,1.1,1.04],[x+.58,.25,1.04]],.047,metal);
 // Utility poles, ceramic insulators, catenary wires, street lamp.
 for(const [x,z,h] of [[-7.6,-.4,7.6],[7.6,-3.7,6.8]]){cyl(.115,h,x,h/2,z,st('#817c67'));box(1.8,.1,.11,x,h-.63,z,metal);for(const dx of [-.72,0,.72]){cyl(.065,.28,x+dx,h-.45,z,white);for(let j=0;j<3;j++)cyl(.10,.035,x+dx,h-.49+j*.07,z,white);}box(.48,.65,.35,x+.24,h-1.47,z,metal);}
 for(let i=0;i<3;i++)tube([[-8.32+i*.72,7.3,-.4],[-.3,6.2,-2.1],[6.88+i*.72,6.49,-3.7]],.018,dark);
 tube([[-7.6,6.3,-.4],[-4.7,4.6,-2.3],[1,4.5,-3.8]],.022,dark);
 cyl(.07,5.0,7.1,2.5,2.6,metal);tube([[7.1,4.9,2.6],[7.1,5.25,2.8],[7.1,5.25,3.5]],.06,metal);box(.65,.11,.37,7.1,5.21,3.5,st('#d2e5dc'));box(.56,.025,.30,7.1,5.15,3.5,st('#d1fff9',.3,4));
 cyl(.06,5.25,-7.05,2.6,-2.65,metal);box(1.35,1.50,.2,-7.05,5.35,-2.65,blue);
 sign(1.25,1.30,[-7.05,5.35,-2.54],(q,w,h)=>{q.fillStyle='#007cb6';q.fillRect(0,0,w,h);q.strokeStyle='#e4f5f0';q.lineWidth=8;q.strokeRect(w*.09,h*.05,w*.82,h*.90);q.fillStyle='#edf9f1';q.font='bold '+Math.round(w*.15)+'px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText('LAWSON',w/2,h*.42);q.font=Math.round(w*.08)+'px Arial';q.fillText('STATION',w/2,h*.70);});
 // Side planting and timber back fence.
 for(const x of [-8.7,8.7])for(let z=-6;z<1;z+=1.1){box(.62,.5,.62,x,.25,z,st('#69635b'));for(let j=0;j<5;j++)put(G.ellipsoid(.22,.28,.20,10,8,st(j%2?'#4d7054':'#668263')),[x+(rng()-.5)*.4,.65+rng()*.3,z+(rng()-.5)*.4]);}
 for(let x=-16;x<17;x+=.28)box(.20,1.3,.06,x,.65,-7.0,st('#667a74'));box(33,.07,.15,0,1.12,-7,metal);
 // Low town silhouettes, lit windows, distant forest.
 box(260,.025,110,0,-.01,-66,st('#304f49',.96));
 box(84,.018,38,-54,-.005,-2,st('#566663',.94));
 box(84,.018,38,54,-.005,-2,st('#566663',.94));
 for(let i=0;i<23;i++){let x=-45+i*4.2,z=-30-rng()*12,h=2+rng()*4;box(2.7,h,4,x,h/2,z,st('#607775'));box(3.0,.17,4.3,x,h,z,st('#425759'));for(let j=0;j<3;j++)box(.35,.56,.03,x-.8+j*.8,h*.58,z+2.02,st('#d9c495',.6,.5));}
 for(let i=0;i<70;i++){let x=-75+rng()*150,z=-55-rng()*27,h=2+rng()*7;put(G.cylinder(1.7,0,h,9,{},st('#415c5d')),[x,h/2,z]);}
 // A broad volcanic cone with eroded ridges and an irregular snow line.
 group='mountain';const mountain=G.empty(),sectors=180,rings=75;
 for(let j=0;j<=rings;j++){let t=j/rings,r=2+82*t;for(let i=0;i<=sectors;i++){let a=i/sectors*TAU;let ridge=Math.sin(a*23+.5)*.32+Math.sin(a*43+t*6)*.16;let y=34*Math.pow(1-t,1.34)+ridge*Math.sin(t*Math.PI)*1.5;let x=Math.cos(a)*r,z=Math.sin(a)*r;G.vert(mountain,x,y,z,0,1,0);}}
 for(let j=0;j<rings;j++)for(let i=0;i<sectors;i++){let a=j*(sectors+1)+i;G.quad(mountain,a,a+sectors+1,a+sectors+2,a+1);}
 G.computeNormals(mountain);G.style(mountain,{color:(p)=>{let snow=p[1]>24+Math.sin(Math.atan2(p[2],p[0])*19)*2.1+fbm2(p[0]*.09,p[2]*.09)*4;return hexLin(snow?'#d7e5e7':'#687c88');},rough:.96});put(mountain,[0,-1,-157]);
 return {opaque:Object.entries(groups).filter(([k])=>k!=='glass').map(([name,ms])=>({name,gpu:GLU.uploadMesh(gl,G.merge(ms))})),glass:GLU.uploadMesh(gl,G.merge(groups.glass)),signs,ground:GLU.uploadMesh(gl,G.plane(260,230,1,1,st('#263b46')))};
};
})();
