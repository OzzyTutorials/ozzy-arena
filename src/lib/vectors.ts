// Coordinates are integers in [-20,20]. Coefficients have |n| <= 10^6,
// d <= 10^4. Even cross-multiplied sums stay below 4.1e11 (safe integers).
export type V = [number,number];
export type Q = { n:number, d:number };
export type Problem = {u:V,v:V,b:V};

function gcd(a:number,b:number):number {
  return b ? gcd(b,a%b) : Math.abs(a);
}
function ratio(n:number,d:number):Q {
  const g = gcd(n,d) * Math.sign(d);
  return {n:n/g || 0,d:d/g};
}
export function coefficient(raw:string):Q|null {
  const str=raw.trim();
  if (!/^[+-]?(?:\d{1,7}(?:\/\d{1,5}|\.\d{1,4})?|\.\d{1,4})$/.test(str)) return null;
  const [numerator,denominator="1"]=str.split("/");
  const decimals=numerator.split(".")[1]?.length ?? 0;
  const n=Number(numerator.replace(".","")), d=Number(denominator)*10**decimals;
  return d && d<=10000 && Math.abs(n)<=1e6 ? ratio(n,d) : null;
}
export const show = (q:Q)=>q.d===1 ? String(q.n) : q.n+"/"+q.d;
export const value = (q:Q)=>q.n/q.d;
export function coordinate(raw:string) {
  return /^-?\d{1,2}$/.test(raw) && Math.abs(Number(raw))<=20 ? Number(raw) : null;
}
export const pair = (v:V)=>"("+v.join(", ")+")";
export function combine(u:V,v:V,s:Q,t:Q,start:V=[0,0]) {
  const at=(i:number)=>ratio(start[i]*s.d*t.d+u[i]*s.n*t.d+v[i]*t.n*s.d,s.d*t.d);
  const x=at(0), y=at(1);
  return {
    point:[value(x),value(y)] as V,
    text:"("+show(x)+", "+show(y)+")",
    matches:(b:V)=>x.n===b[0]*x.d && y.n===b[1]*y.d
  };
}
const cross=(a:V,b:V)=>a[0]*b[1]-a[1]*b[0];
const nonzero=(a:V)=>a[0]!==0 || a[1]!==0;

// Extended Euclidean algorithm gives an integer witness on a common line.
function bezout(a:number,b:number):V {
  if (!b) return [Math.sign(a),0];
  const [x,y]=bezout(b,a%b);
  return [y,x-Math.trunc(a/b)*y];
}
export function analyze({u,v,b}:Problem) {
  const det=cross(u,v);
  const direction=nonzero(u)?u:v;
  const dimension=det ? 2 : nonzero(direction) ? 1 : 0;
  let real:[Q,Q]|null=null;
  let integer:V|null=null;
  let reason:string;
  if (det) {
    real=[ratio(cross(b,v),det),ratio(cross(u,b),det)];
    if (real.every(q=>q.d===1)) integer=[real[0].n,real[1].n];
    reason="The signed area is "+det+", so the two directions span the plane. Solving both coordinates gives a unique pair. "+(integer?"Both coefficients are integers.":"At least one coefficient is fractional, so integer moves cannot work.");
  } else if (!dimension) {
    if (!nonzero(b)) {
      real=[ratio(0,1),ratio(0,1)];
      integer=[0,0];
    }
    reason="Both vectors are zero. Every choice gives the origin.";
  } else if (cross(direction,b)) {
    reason="Both controls stay on the line through "+pair(direction)+" and the origin. The target is off that line because the signed area with it is "+cross(direction,b)+".";
  } else {
    const i=direction[0]?0:1;
    const a=u[i], c=v[i], k=b[i], g=gcd(a,c);
    real=a ? [ratio(k,a),ratio(0,1)] : [ratio(0,1),ratio(k,c)];
    if (k%g===0) {
      const [x,y]=bezout(a,c);
      integer=[x*k/g || 0,y*k/g || 0];
    }
    reason="The target lies on the same line. One equation remains, "+a+"s + ("+c+")t = "+k+". Integer moves give exactly the multiples of "+g+" in this coordinate. "+(integer?"That includes "+k+".":"That excludes "+k+".");
  }
  return {dimension,direction,real,integer,reason};
}

export const examples:Record<string,Problem>={
  "Robot":{u:[2,1],v:[-1,2],b:[3,4]},
  "Fractional":{u:[2,0],v:[0,3],b:[1,1]},
  "Parallel":{u:[2,1],v:[4,2],b:[3,4]},
  "Many answers":{u:[2,1],v:[4,2],b:[6,3]},
  "Zero controls":{u:[0,0],v:[0,0],b:[0,0]},
  "Nearly parallel":{u:[10,9],v:[11,10],b:[1,0]}
};

// Vary signs, axes and scale while rotating through different solution types.
export function challenge(seed:number):Problem {
  const a=seed%3+1, c=Math.floor(seed/3)%3+1;
  const change=([x,y]:V):V=>seed%2 ? [-y,x] : [x,-y];
  const patterns:Problem[]=[
    {u:[a,1],v:[-1,c],b:[2*a-1,2+c]},
    {u:[a,1],v:[2*a,2],b:[a+1,1]},
    {u:[2*a,0],v:[0,c],b:[a,c]},
    {u:[0,0],v:[c,1],b:[-c,-1]},
    {u:[2*a,2],v:[4*a,4],b:[a,1]},
    {u:[0,0],v:[0,0],b:[c,0]},
    {u:[a,1],v:[-a,-1],b:[3*a,3]}
  ];
  const {u,v,b}=patterns[seed%patterns.length];
  return {u:change(u),v:change(v),b:change(b)};
}
