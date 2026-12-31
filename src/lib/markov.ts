import {canonical,exact,type Grid} from "@/lib/linear";
import {column,dot,multiply} from "@/lib/matrices";

export const markovPath="/linear-algebra/markov-chains";
const {rational,display,plus,difference}=exact;
export type Model={fail:number;repair:number;online:number};
export const models:Record<string,Model>={
  "Service":{fail:2,repair:6,online:10},
  "Alternating":{fail:10,repair:10,online:10},
  "Absorbing outage":{fail:3,repair:0,online:10},
  "Frozen":{fail:0,repair:0,online:7},
  "Damped swings":{fail:8,repair:7,online:10}
};
export const horizon=16;
export function tenth(v:number) {
  if(!Number.isInteger(v)||v<0||v>10)throw new Error("Choose a whole number of tenths from 0 to 10.");
  return canonical(v+"/10");
}
export function distribution(raw:string[],size:number) {
  if(raw.length!==size)throw new Error("Use one probability per state.");
  const values=raw.map(canonical);
  if(values.some(s=>rational(s).n<0n))throw new Error("A probability cannot be negative.");
  const sum=values.reduce((total,s)=>plus(total,rational(s)),rational("0"));
  if(sum.n!==sum.d)throw new Error("Probabilities must sum to 1. This sum is "+display(sum)+".");
  return values;
}
export function transition(raw:Grid) {
  const n=raw.length;
  if(n<2||n>3||raw.some(row=>row.length!==n))throw new Error("Use a square matrix with two or three states.");
  for(let j=0;j<n;j++){
    try{distribution(column(raw,j),n)}
    catch(e){throw new Error("Column "+(j+1)+". "+(e as Error).message)}
  }
  return raw.map(r=>r.map(canonical));
}
export function evolution(raw:Grid,start:string[],steps:number) {
  if(!Number.isInteger(steps)||steps<0||steps>horizon)throw new Error("Select a step from 0 through "+horizon+".");
  const t=transition(raw);
  const states=[distribution(start,t.length)];
  for(let k=0;k<steps;k++)states.push(column(multiply(t,states[k].map(s=>[s])),0));
  return states;
}
export function chain({fail,repair,online}:Model) {
  const a=tenth(fail),b=tenth(repair);
  const t=[[tenth(10-fail),b],[a,tenth(10-repair)]];
  const initial=[tenth(online),tenth(10-online)];
  const states=evolution(t,initial,horizon);
  const total=fail+repair;
  const stationary=total?[canonical(repair+"/"+total),canonical(fail+"/"+total)]:null;
  const factor=display(difference(rational("1"),plus(rational(a),rational(b))));
  const fixed=states[0][0]===states[1][0];
  const behavior=!total?"Every distribution is stationary. Both states retain all their probability.":
    fixed?"The starting distribution is stationary. One step gives it back exactly.":
    total===20?"The states swap at each step. The probabilities alternate forever, even though a stationary distribution exists.":
    total===10?"Both columns are identical. Every starting distribution reaches the same stationary distribution in one step.":
    total>10?"The deviation changes sign and shrinks at each step. The distribution converges with alternating errors.":
    "The deviation shrinks without changing sign. The distribution converges monotonically.";
  return {a,b,t,initial,states,stationary,factor,fixed,behavior};
}
export function flow(t:Grid,state:string[]){
  return t.map(row=>dot(row,state));
}
