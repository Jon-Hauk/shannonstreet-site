// Separate re-implementation of the zero-field ODMR strain fit (Alam et al. 2024, arXiv:2402.06422, SI Table II no. 23).
// Usage: node nv-fit.mjs Preprocessed_data.txt   (data: doi.org/10.5281/zenodo.10629041)
import { readFileSync, writeFileSync } from "node:fs";
const [h43,h41,h25,h26,h15,h16]=[2.3,-6.42,-2.6,-2.83,5.7,19.66], G=0.0025;
const r=1/Math.SQRT2;
const mul=(A,B)=>A.map((_,i)=>B[0].map((_,j)=>A[i].reduce((s,_,k)=>s+A[i][k]*B[k][j],0)));
const tr=A=>A[0].map((_,j)=>A.map(x=>x[j]));
const T1=[[-1/Math.sqrt(6),r,1/Math.sqrt(3)],[-1/Math.sqrt(6),-r,1/Math.sqrt(3)],[Math.sqrt(2/3),0,1/Math.sqrt(3)]];
const axes=[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].map(s=>T1.map((row,i)=>row.map(v=>v*s[i])));
// Work in the real basis |x>,|y>,|z> of spin 1, where S_k = -i eps_kij: H is real symmetric and |0> is |z>.
const jacobi=A=>{A=A.map(x=>[...x]);let V=[[1,0,0],[0,1,0],[0,0,1]];for(let n=0;n<60;n++){let o=0;for(const[p,q]of[[0,1],[0,2],[1,2]]){o+=A[p][q]**2;if(Math.abs(A[p][q])<1e-18)continue;
 const t=.5*Math.atan2(2*A[p][q],A[q][q]-A[p][p]),c=Math.cos(t),s=Math.sin(t),J=[[1,0,0],[0,1,0],[0,0,1]];J[p][p]=J[q][q]=c;J[p][q]=s;J[q][p]=-s;A=mul(tr(J),mul(A,J));V=mul(V,J);}if(o<1e-30)break;}
 return [0,1,2].map(i=>({w:A[i][i],v:V.map(x=>x[i])})).sort((a,b)=>a.w-b.w);};
const lines=(tt,vv,tv,D)=>axes.flatMap(T=>{
  const e=mul(tr(T),mul([[tt,0,tv],[0,0,0],[tv,0,vv]],T)), d=e[0][0]-e[1][1];
  const Mz=h41*(e[0][0]+e[1][1])+h43*e[2][2], Mx=.5*(h16*e[0][2]-.5*h15*d), My=.5*(h16*e[1][2]+h15*e[0][1]);
  const Nx=.5*(h26*e[0][2]-.5*h25*d), Ny=.5*(h26*e[1][2]+h25*e[0][1]);
  // S_a S_b + S_b S_a = 2 delta_ab - (|a><b| + |b><a|);  Sy^2 - Sx^2 = |x><x| - |y><y|
  const H=[[D+Mz+Mx,-My,-Nx],[-My,D+Mz-Mx,-Ny],[-Nx,-Ny,0]], E=jacobi(H), b=T[2]; // drive along vertical (V)
  const amp=(u,v)=>(b[0]*(u[1]*v[2]-u[2]*v[1])+b[1]*(u[2]*v[0]-u[0]*v[2])+b[2]*(u[0]*v[1]-u[1]*v[0]))**2;
  return [1,2].map(k=>[E[k].w-E[0].w,amp(E[0].v,E[k].v)]);});
const model=(nu,p)=>{const L=lines(p[0]*1e-5,p[1]*1e-5,p[2]*1e-5,p[3]);return nu.map(f=>1+4e-3*p[4]*(f-2.87)+4e-5*p[5]-p[6]*1e-5*L.reduce((s,[c,a])=>s+a*G/((f-c)**2+G*G),0));};
const solve=(A,b)=>{const n=b.length,M=A.map((x,i)=>[...x,b[i]]);for(let i=0;i<n;i++){let p=i;for(let j=i+1;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[p][i]))p=j;[M[i],M[p]]=[M[p],M[i]];for(let j=0;j<n;j++)if(j!==i){const f=M[j][i]/M[i][i];for(let k=i;k<=n;k++)M[j][k]-=f*M[i][k];}}return M.map((x,i)=>x[n]/x[i]);};
const rows=readFileSync(process.argv[2],"utf8").trim().split("\n"), col=rows[0].replace(/^#/,"").split("\t").findIndex(h=>h.trim()==="Position 24");
const d=rows.slice(1).map(l=>l.split("\t").map(Number)).filter(x=>x[0]>=2.84-1e-9&&x[0]<=2.9+1e-9), nu=d.map(x=>x[0]), y=d.map(x=>x[col]);
let p=[-100,-25,.1,2.87,0,0,5]; const sc=[10,10,5,1e-3,10,50,1]; // start: the paper's Table I values
const ssr=q=>model(nu,q).reduce((s,m,i)=>s+(m-y[i])**2,0);
const JJ=()=>{const m=model(nu,p),J=sc.map((s,k)=>{const a=[...p],b=[...p];a[k]+=1e-5*s;b[k]-=1e-5*s;const A=model(nu,a),B=model(nu,b);return A.map((v,i)=>(v-B[i])/2e-5);});return{g:J.map(j=>-j.reduce((s,v,i)=>s+v*(m[i]-y[i]),0)),H:J.map(a=>J.map(b=>a.reduce((s,v,i)=>s+v*b[i],0)))};};
let lam=1e-3,c=ssr(p),{g,H}=JJ();
for(let it=0;it<500&&lam<1e12;it++){const st=solve(H.map((x,i)=>x.map((v,j)=>i===j?v*(1+lam):v)),g),q=p.map((v,i)=>v+st[i]*sc[i]),n=ssr(q);if(n<c){const done=(c-n)/c<1e-14;p=q;c=n;lam/=3;({g,H}=JJ());if(done)break;}else lam*=4;}
const s2=c/(nu.length-7),sig=sc.map((s,k)=>s*Math.sqrt(s2*solve(H,sc.map((_,i)=>+(i===k)))[k]));
["eps_TT (1e-5)","eps_VV (1e-5)","eps_TV (1e-5)","D (GHz)","m","b","A"].forEach((n,i)=>console.log(n,p[i].toFixed(i===3?6:3),"+-",sig[i].toFixed(i===3?6:3)));
console.log("points",nu.length,"rms",Math.sqrt(c/nu.length).toFixed(5),"dip depth",(1-Math.min(...y)).toFixed(4));
writeFileSync(process.argv[3]||"fit.json",JSON.stringify({nu,y,p,fine:Array.from({length:601},(_,i)=>2.84+i*1e-4).map(f=>[f,model([f],p)[0]])}));
