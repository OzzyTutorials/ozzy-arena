import lessons from "@/content/applications.json";
import {canonical} from "@/lib/linear";
import {factor,solveFactors} from "@/lib/factorization";
import {evolution} from "@/lib/markov";
import {tuple} from "@/lib/bases";

export const applicationsPath="/linear-algebra/applications";
export const books=[
  {id:"geometry",title:"Geometry and signal codes"},
  {id:"networks",title:"Circulations and sensor checks"},
  {id:"features",title:"Predictions and redundancy"},
  {id:"computing",title:"Ranking and numerical sensitivity"}
];
type Model={label:string;min:number;max:number;start:number;lab:string;pause:string;
  run:(k:number)=>{value:string;reason:string;values:number[];labels:string[]}};
const models:Record<string,Model>={
  graphics:{label:"Vertical scale k",min:-3,max:3,start:-2,lab:"determinants",
    pause:"Pause before mapping the third vertex. Predict the winding when k crosses zero.",
    run:k=>({value:k===0?"Collapsed to a line":k<0?"Clockwise":"Counterclockwise",
      reason:"The edge (0, 1) becomes (1, "+k+"). Signed area = "+k+". Ordinary area = "+Math.abs(k)+".",
      values:[k],labels:["Signed area"]})},
  compression:{label:"Third reading",min:-1,max:7,start:3,lab:"bases",
    pause:"Predict which third readings the decoder can recover with the first two fixed.",
    run:k=>({value:k===3?"Exact reconstruction":"Residual = (0, 0, "+(k-3)+")",
      reason:"The code (4, -1) always decodes to (4, -1, 3). A different third reading lies outside the decoder plane.",
      values:[k,3],labels:["Reported","Decoded"]})},
  flow:{label:"Added circulation t",min:-3,max:4,start:0,lab:"fundamental-subspaces",
    pause:"Pause at the cycle. Predict when adding a common change first violates nonnegativity.",
    run:k=>({value:k< -1?"Infeasible directed flow":"Feasible directed flow",
      reason:"Balances stay (-2, 1, 1). "+(k< -1?"At least one edge is negative. Conservation alone is insufficient.":"Every edge is nonnegative and there is no upper capacity."),
      values:[3+k,2+k,1+k],labels:["A → B","B → C","C → A"]})},
  sensors:{label:"Sum sensor",min:5,max:11,start:9,lab:"fundamental-subspaces",
    pause:"Before revealing the third reading, predict the one value compatible with the first two.",
    run:k=>({value:k===8?"Unique solution (3, 5)":"Inconsistent readings",
      reason:"The dot product with (-1, -1, 1) is -3 - 5 + "+k+" = "+(k-8)+". "+(k===8?"The compatibility condition holds.":"A nonzero result rules out every exact solution."),
      values:[k,8],labels:["Reported","Predicted"]})},
  recommendations:{label:"Measured score",min:1,max:10,start:6,lab:"determinants",
    pause:"Cover the bottom right score. What assumption makes the missing entry predictable?",
    run:k=>({value:k===6?"Rank 1":"Rank 2",reason:"The determinant of [[2, 4], [3, "+k+"]] is "+(2*k-12)+". "+(k===6?"The second column is twice the first.":"A single outer product cannot fit these four scores."),
      values:[k,6],labels:["Observed","One factor"]})},
  redundancy:{label:"Weight shift t",min:-3,max:3,start:1,lab:"bases",
    pause:"Predict which rows can distinguish two models before you compare their predictions.",
    run:k=>({value:"Weights "+tuple([2-k,3-k,k].map(String)),
      reason:"Shift (2, 3, 0) by t(-1, -1, 1). On (4, 1, 5) the shift cancels. On (4, 1, 6) the prediction changes by "+k+".",
      values:[11,11+k],labels:["Valid total","Total + 1"]})},
  ranking:{label:"Transitions",min:0,max:10,start:2,lab:"markov-chains",
    pause:"Stop after one transition. Predict the next distribution and decide whether it is stationary.",
    run:k=>{
      const pair=evolution([["0","1/2"],["1","1/2"]],["1","0"],k)[k];
      return {value:"(A, B) = "+tuple(pair),reason:"Each step sends half of B to A. The distance of A's share from 1/3 halves and the sign of the difference alternates.",
        values:pair.map(s=>{const [n,d=1]=s.split("/").map(Number);return n/d}),labels:["Page A","Page B"]};
    }},
  sensitivity:{label:"Gap in thousandths",min:0,max:20,start:10,lab:"factorization",
    pause:"Pause before the last division. Predict the solution change as the final pivot approaches zero.",
    run:k=>{
      const a=[["1","1"],["1",canonical((1000+k)+"/1000")]];
      const b=["2",canonical((2001+k)+"/1000")];
      const result=solveFactors(factor(a,false),b);
      if(!result.back){
        return {value:"No solution after perturbation",reason:"At zero gap both rows agree, but 2 and 2.001 differ. The unperturbed system had infinitely many solutions.",
          values:[],labels:[]};
      }
      return {value:"New solution "+tuple(result.back.x),
        reason:"With gap "+canonical(k+"/1000")+", the last equation divides the error 1/1000 by that gap. The change in y is "+canonical("1/"+k)+". The sum stays 2.",
        values:[1-1/k,1+1/k],labels:["New x","New y"]};
    }}
};

export const cases=lessons.map((lesson,i)=>({...lesson,model:models[lesson.slug],book:books[Math.floor(i/2)]}));
export function trial(slug:string,k:number){
  const model=models[slug];
  if(!Object.hasOwn(models,slug)||!Number.isInteger(k)||k<model.min||k>model.max)throw new Error("Choose a displayed setting.");
  return model.run(k);
}
