// Pure SVG primitives. Only numeric model values and fixed labels enter the markup.
import { quadraticLoss, rssContourGeometry } from "@/lib/regularization";
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),abs=Math.abs,sgn=Math.sign,clean=x=>abs(x)<1e-11?0:x;
const fmt=x=>clean(x)===0?"0.00":abs(x)<.005?(x<0?"−":"+")+abs(x).toPrecision(2):x.toFixed(2).replace("-","−");
const pair=x=>`(${x.map(fmt).join(", ")})`, num=x=>String(+x.toFixed(6)), sub=["β₁","β₂","Both"];
const C="var(--ridge)",G="var(--lasso)",P="var(--ols)",I="var(--reference)",M="var(--math)",A="var(--axis)",T="var(--label)",BG="var(--stage)",grid="var(--grid)";
const path=(pts,c,w=2.5,dash="",fill="none",extra="")=>`<path d="M${pts.map(p=>p.map(x=>x.toFixed(3)).join(" ")).join("L")}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${dash?`stroke-dasharray="${dash}"`:""} fill="${fill}" ${extra}/>`;
const line=(x,y,X,Y,c,w=1.75,dash="")=>path([[x,y],[X,Y]],c,w,dash);
const txt=(x,y,str,c=T,size=13,anchor="start",cls="")=>`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size+.05}" class="${cls}" font-weight="${size>=14?700:400}">${str}</text>`;
function dot(x,y,method,r=5){
 return method===0?`<circle cx="${x}" cy="${y}" r="${r}" fill="${C}" stroke="${BG}" stroke-width="2"/>`:path([[x,y-r-1],[x+r+1,y],[x,y+r+1],[x-r-1,y],[x,y-r-1]],BG,1.8,"",G)
}
export function geometry(m,r,b,w,h,Q,a,l,spot,locked){
 const small=w<460,rad=Math.hypot(...r),tax=b.reduce((t,x)=>t+abs(x),0);
  const scale=Math.min((h/2-32)/Math.max(1.8,...a.map(abs)),(.43*w-23)/Math.max(1.8,...a.map(abs)),(.49*h-8)/Math.max(1.8,abs(a[0])+abs(a[1])));
 const [ox,oy,s]=locked??[Math.round(w*(small?.43:.46)),Math.round(h/2),scale];
  const xy=([x,y])=>[ox+x*s,oy-y*s],o=xy(a),R=xy(r),L=xy(b);
 let htm="";
 for(let i=-20;i<=20;i++)if(i){
 const x=ox+i*s,y=oy-i*s;
 if(x>10&&x<w-10)htm+=line(x,12,x,h-12,grid,1);
 if(y>10&&y<h-10)htm+=line(12,y,w-12,y,grid,1);
 }
 htm+=line(12,oy,w-12,oy,A)+line(ox,12,ox,h-12,A);
 for(let i=-3;i<=3;i++)if(i&&(!small||!(i%2))){
 const x=ox+i*s,y=oy-i*s;
 if(x>18&&x<w-32&&abs(abs(i)-tax)*s>15&&abs(abs(i)-rad)*s>13&&abs(x-R[0])>12&&abs(x-L[0])>12)htm+=txt(x,oy+17,i,T,12,"middle");
 if(y>34&&y<h-14&&abs(abs(i)-tax)*s>15&&abs(abs(i)-rad)*s>13)htm+=txt(ox-8,y+4,i,T,12,"end");
 }
 htm+=txt(w-12,oy-8,"β₁",T,14,"end")+txt(ox+8,21,"β₂",T,14);
 function contour(v,col,dash){
 const g=rssContourGeometry(a,...Q,quadraticLoss(a,...Q,v),128);
 if(g.kind==="empty")return "";
 return (g.kind==="ellipse"?[g.points]:g.lines).map(pts=>path(pts.map(xy),col,1.75,dash)).join("");
 }
 htm+=contour(r,T,"2 5")+contour(b,I,"7 5");
 if(rad>0)htm+=`<circle cx="${ox}" cy="${oy}" r="${s*rad}" fill="${C}" fill-opacity=".045" stroke="${C}" stroke-width="2.6"/>`;
 if(tax>0)htm+=path([[tax,0],[0,tax],[-tax,0],[0,-tax],[tax,0]].map(xy),G,2.6,"",G,'fill-opacity=".04"');
 const n=b.filter(x=>x!==0).length;
 if(spot&&l>0){
 let [x,y]=spot==="normal"?R:L,v=spot==="normal"?r:m.neg(b),len=Math.hypot(...v),z=Math.min(48,h*.15);
 if(spot==="cone"&&n===1){
 let e=[sgn(b[0]),-sgn(b[1])],f=[-e[1],e[0]],at=(t,k)=>[x+k*(e[0]+t*f[0]),y+k*(e[1]+t*f[1])];
 htm+=path([at(-1,z*1.35),[x,y],at(1,z*1.35)],I,1.8,"4 3",I,'fill-opacity=".13"')+path([at(-1,z*.82),at(1,z*.82)],I,3);
 let j=b[0]?0:1;z=z*.82*len/abs(v[j])
 }
 if(spot==="cone"&&n===0){htm+=`<rect x="${x-z}" y="${y-z}" width="${2*z}" height="${2*z}" fill="none" stroke="${I}" stroke-width="2"/>`;z=z*len/l}
 if(len>1e-9){
 let dx=v[0]/len,dy=-v[1]/len,X=x+z*dx,Y=y+z*dy;
 htm+=line(x,y,X,Y,I,2.5)+path([[X-7*dx-4*dy,Y-7*dy+4*dx],[X,Y],[X-7*dx+4*dy,Y-7*dy-4*dx]],I,2.4)
 }
 }
 // Route the three labels to separate positions even when solutions coincide.
 let used=[o,R,L].map(([x,y])=>[x-9,y-10,x+9,y+10]);
 used.push([ox+5,5,ox+36,25],[w-38,oy-24,w,oy]);
 function label(pos,name,col,vdir,side){
 let [x,y]=pos,k=name==="Lasso"?40:41,choice;
 for(let d of (small?[31,45,60,90]:[48,68,90,120]))for(let [i,j] of [[side,vdir],[-side,vdir],[side,-vdir],[-side,-vdir]]){
 let X=clamp(x+i*(d-4),i<0?k+6:6,i<0?w-6:w-k-6),Y=clamp(y+j*d,16,h-10),p=i<0?X-k:X;
 let bb=[p-4,Y-13,p+k+4,Y+5];
 if(!choice&&!used.some(t=>bb[0]<t[2]&&t[0]<bb[2]&&bb[1]<t[3]&&t[1]<bb[3]))choice=[X,Y,i,bb]
 }
 if(!choice)return;
 const [X,Y,i,bb]=choice;used.push(bb);
 htm+=line(x,y,X,Y-4,col,1.75)+txt(X,Y,name,col,14,i<0?"end":"start");
 }
 label(o,"OLS",P,-1,1);label(R,"Ridge",C,-1,-1);label(L,"Lasso",G,1,1);
 htm+=dot(...R,0,7)+dot(...L,1,6);
 if(locked)htm+=txt(clamp(o[0],66,w-66),o[1]>48?o[1]-28:o[1]+36,pair(a),M,14,"middle","v");
 return {html:htm,o,map:[ox,oy,s]};
}
export function drawPath(m,r,b,w,h,full,l){
 let small=w<460,left=full?42:small?36:64,right=w-(full?20:24),wid=right-left,X=t=>left+wid*t/m.cap;
 let v=`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="${T}" stroke-width="1.75"/></pattern></defs>`+line(10,1,w-10,1,grid,1);
 const samples=[...new Set([...Array.from({length:65},(_,j)=>m.end*j/64),...Array.from({length:161},(_,j)=>m.cap*j/160),...m.knots,m.end,l,...m.roots.filter(x=>x&&x<=m.cap)])].sort((x,y)=>x-y);
 let rows=samples.map(t=>[t,m.ridge(t),m.lasso(t)]);
 function lane(indices,top,bottom){
 const values=rows.flatMap(p=>indices.flatMap(i=>[p[1][i],p[2][i]]));
 let lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
 lo-=span*.13;hi+=span*.13;
 let Y=t=>bottom-(bottom-top)*(t-lo)/(hi-lo);
 if(full){
 let i=indices[0];
 v+=txt(10,top-12,sub[i],M,16)+txt(43,top-12,small&&w<330?(i?"– –":"—"):(i?"Dashed":"Solid"),T,13);
 let gap=small?Math.min(100,(w-85)/2):119;
 for(let j=0;j<2;j++){
 const x=right-(2-j)*gap+12;
 v+=dot(x,top-17,j,5)+txt(x+10,top-12,(j?"Lasso":"Ridge")+" "+(abs(j?b[i]:r[i])>=1e-11&&abs(j?b[i]:r[i])<.005?( (j?b[i]:r[i])<0?"−ε":"+ε"):fmt(j?b[i]:r[i])),j?G:C,14)
 }
 v+=line(left,top,left,bottom,A)+txt(left-6,Y(0)+4,"0",T,12,"end");
 const peak=abs(lo)>abs(hi)?lo+span*.13:hi-span*.13;
 if(abs(peak)>1e-8)v+=txt(left-6,Y(peak)+4,+peak.toFixed(2),T,12,"end")+line(left,Y(peak),right,Y(peak),grid,1);
 for(const [lo,hi] of m.off[i]){
 const x=X(lo);
  v+=`<rect data-off="${i}" x="${x}" y="${Y(0)-6}" width="${X(hi)-x}" height="12" fill="url(#hatch)"/>`;
 }
 }else v+=txt(7,Math.max(16,(top+bottom)/2+4),"β(λ)",T,13);
 v+=line(left,Y(0),right,Y(0),A)+line(X(m.end),top,X(m.end),bottom,I,1.8,"2 4");
 if(full)for(const t of m.knots)v+=line(X(t),top,X(t),bottom,I,1.8,"6 4");
 for(let i of indices){
 for(let j of [0,1]){
 const pts=rows.map(p=>[X(p[0]),Y(p[j+1][i])]);
 v+=path(pts,j?G:C,2.4,i?"6 5":"","none",`data-series="${j?"lasso":"ridge"}${i+1}"`);
 if(full)for(let f of [0.14+j*.09,.61+j*.08]){const t=m.cap*f;v+=dot(X(t),Y((j?m.lasso(t):m.ridge(t))[i]),j,4)}
 }
 if(full){
 const y=Y(0);
 for(const t of new Set(m.off[i].flat().filter(t=>t>0&&t<m.cap))){
 const x=X(t);
  v+=`<rect data-kink="${num(t)}" x="${x-4}" y="${y-4}" width="8" height="8" transform="rotate(45 ${x} ${y})" fill="${BG}" stroke="${I}" stroke-width="2"/>`;
 }
 if(m.roots[i]&&m.roots[i]<=m.cap)v+=`<circle data-cross="${num(m.roots[i])}" cx="${X(m.roots[i])}" cy="${y}" r="9" stroke="${I}" stroke-width="2" fill="none"/>`
 }
 }
 v+=line(X(l),top,X(l),bottom,I,1.9);
 for(let i of indices)for(let j of [0,1])v+=dot(X(l),Y((j?b:r)[i]),j,full?5:4)
 }
 if(full){
 const mid=(h-32)/2;
 lane([0],36,mid-7);lane([1],mid+36,h-36);
 v+=line(left,h-31,right,h-31,A);
 const count=small?3:6;
 for(let i=0;i<=count;i++){let t=i*m.cap/count;v+=txt(X(t),h-12,i===count?"λ "+num(m.cap):+t.toFixed(2),T,12,i===count?"end":"middle")}
 }else{
 lane([0,1],9,h-9);v+=txt(w-7,h-9,"λ",T,13,"end")
 }
 return {html:v,left,wid}
}
