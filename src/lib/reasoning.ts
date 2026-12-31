import {canonical, checkPoint, inspect, perform, describeMove, checkRow, type Move, type Grid} from "@/lib/linear";
import {column, dot, grid, multiply, same} from "@/lib/matrices";
import {analyzeMap, imageOf, tuple} from "@/lib/transformations";

export const topics=["vectors","systems","transformations"] as const;
export const collection=[
  {id:"span",topic:0,title:"An unreachable target",level:2,kind:"Counterexample"},
  {id:"line",topic:1,title:"Design a solution line",level:3,kind:"Construction"},
  {id:"count",topic:1,title:"Can there be just two?",level:2,kind:"Concept"},
  {id:"repair",topic:1,title:"Find the first error",level:2,kind:"Debugging"},
  {id:"proof",topic:1,title:"Prove row equivalence",level:3,kind:"Proof"},
  {id:"map",topic:2,title:"Recover a hidden map",level:3,kind:"Transfer"},
  {id:"zero",topic:2,title:"Vanishing products",level:4,kind:"Counterexample"},
  {id:"interview",topic:2,title:"Reverse the product",level:4,kind:"Interview"},
] as const;
export type TaskId=typeof collection[number]["id"];
export type Selection={id:TaskId;variant:number};
export function readChallenge(params:URLSearchParams):Selection|null{
  const match=collection.find(c=>c.id===(params.get("task")??"span"));
  const v=params.get("case")??"1";
  return match && /^[123]$/.test(v)?{id:match.id,variant:Number(v)-1}:null;
}
export function challengePath({id,variant}:Selection,stage:boolean){
  return "/linear-algebra/challenges?task="+id+"&case="+(variant+1)+(stage?"&stage=1":"");
}
type Option={label:string;feedback:string;correct:boolean};
export type Step={prompt:string;options:Option[]};
type Pair=[string,string];
function step(prompt:string,slot:number,right:Pair,...others:Pair[]):Step{
  const options=others.map(([label,feedback])=>({label,feedback,correct:false}));
  options.splice(slot,0,{label:right[0],feedback:right[1],correct:true});
  return {prompt,options};
}
type Field={label:string; rows:number;cols:number;augmented?:boolean};
type Result={ok:boolean;text:string};
export type Challenge={
  prompt:string;given:string[];steps:Step[];fields:Field[];
  verify?:(matrices:Grid[])=>Result;example:Grid[];
  hints:string[];write:string;solution:string[];rubric:string[];
};
const field=(label:string,rows:number,cols:number,augmented=false):Field=>({label,rows,cols,augmented});
const yes=(text:string)=>({ok:true,text});
const no=(text:string)=>({ok:false,text});
const zero=(g:Grid)=>g.every(row=>row.every(value=>value==="0"));
const show=(a:Grid)=>a.map(r=>"["+r.join(", ")+"]").join(" ");
const aug=(a:Grid)=>a.map(row=>"["+row.slice(0,-1).join(", ")+" | "+row.at(-1)+"]").join(" ");
const nums=(a:number[][])=>a.map(row=>row.map(String));

export function checkConstruction(task:Challenge,inputs:Grid[]):Result{
  if(!task.verify || inputs.length!==task.fields.length)return no("Complete the requested construction.");
  try{
    const clean=task.fields.map(({label,rows,cols},i)=>{
      const m=inputs[i];
      if(!m||m.length!==rows||m.some(row=>row.length!==cols))throw new Error("Check the dimensions of "+label+".");
      return grid(rows,cols,(r,c)=>{
        try{
          if(m[r][c].length>16)throw new Error("Use at most 16 characters.");
          return canonical(m[r][c]);
        }catch(e){throw new Error(label+" · row "+(r+1)+", column "+(c+1)+". "+(e as Error).message)}
      });
    });
    return task.verify(clean);
  }catch(e){return no((e as Error).message)}
}

function span(v:number):Challenge{
  const [u,target]=nums([[[2,1],[3,4]],[[0,3],[2,6]],[[-1,2],[1,2]]][v]);
  const answer=u.map(s=>[String(-2*Number(s))]);
  return {
    prompt:"Choose a nonzero second vector v, different from u, so the target b is outside span{u, v} over the reals.",
    given:["u = "+tuple(u)+"     b = "+tuple(target)],steps:[],fields:[field("v",2,1)],example:[answer],
    verify:([m])=>{
      const w=column(m,0);
      if(zero(m))return no("The zero vector adds no direction, but this challenge requires a nonzero vector.");
      if(tuple(w)===tuple(u))return no("That repeats u. Choose a different vector along its line.");
      const det=analyzeMap(u.map((s,i)=>[s,w[i]])).determinant;
      if(det!=="0")return no("det[u v] = "+det+". Independent columns reach every point of the plane, including b.");
      return yes("Both vectors lie on one line. det[u b] = "+analyzeMap(u.map((s,i)=>[s,target[i]])).determinant+" is nonzero, so b is off that line.");
    },
    hints:["Two independent vectors span the plane. What must fail?","Try a negative multiple of u. Then test whether b is also a multiple."],
    write:"Why does this rule out every pair of real coefficients?",
    solution:["One choice is v = −2u = "+tuple(column(answer,0))+". Then su + tv = (s − 2t)u.",
      "All outputs lie on the line through u. The determinant of [u b] is "+analyzeMap(u.map((s,i)=>[s,target[i]])).determinant+", so b lies outside it."],
    rubric:["Check the nonzero and distinct conditions.","Describe every combination, including arbitrary real coefficients.","Show that b is off the line."],
  };
}

function line(v:number):Challenge{
  const [[x,y,z],[a,b,c]]=[[[1,2,0],[1,-1,1]],[[-2,0,3],[0,1,1]],[[0,1,-1],[2,1,-1]]][v];
  const p=[x,y,z].map(String),d=[a,b,c].map(String);
  // Here b = ±1, so eliminating the middle coordinate gives two independent normals.
  const answer=nums([[b,-a,0,b*x-a*y],[0,-c,b,b*z-c*y]]);
  return {
    prompt:"Construct two equations in x, y, z whose entire solution set is this line. Enter [A | b] with one equation per row.",
    given:["(x, y, z) = "+tuple(p)+" + t"+tuple(d)+"     t ∈ ℝ"],steps:[],fields:[field("System",2,4,true)],example:[answer],
    verify:([g])=>{
      const missed=checkPoint(g,p);
      if(missed)return no("At t = 0 the line passes through "+tuple(p)+". "+missed);
      for(const [i,row] of g.entries()){
        const val=dot(row.slice(0,3),d).value;
        if(val!=="0")return no("R"+(i+1)+" works at t = 0, but the coefficient of t is "+val+". The direction must satisfy Ad = 0.");
      }
      if(inspect(g).rank!==2)return no("Every point on the line fits, but the equations leave extra freedom. Choose two independent coefficient rows.");
      return yes("Ap = b and Ad = 0. Two independent rows leave one free direction, so the line is the full solution set.");
    },
    hints:["Write the line as p + td. Substitute into A(p + td) = b and compare the constant and t terms.",
      "Choose two independent rows perpendicular to the direction. Dot each with p for its right-hand side."],
    write:"How do you know your system contains no points outside the line?",
    solution:["One possible augmented matrix is "+aug(answer)+". Its rows use the first and third coordinates to eliminate t against the middle coordinate.",
      "The coefficient rows annihilate the direction d and give the specified constants at p. They are independent, so nullity is 3 − 2 = 1. The nonzero vector d spans the kernel and the solutions are exactly p + td."],
    rubric:["Verify the base point.","Check the direction in the homogeneous equations.","Use independence and nullity to prove equality of the sets."],
  };
}

function count(v:number):Challenge{
  const [p,q]=nums([[[1,2],[3,0]],[[0,2],[-1,1]],[[2,-1],[0,3]]][v]);
  const t=[2,-1,0.5][v];
  const third=p.map((s,i)=>String(Number(s)+t*(Number(q[i])-Number(s))));
  return {
    prompt:"Suppose p and q are distinct solutions of the same real linear system Ax = b. Can this system have exactly two solutions?",
    given:["p = "+tuple(p)+"     q = "+tuple(q)],fields:[field("Third solution",2,1)],example:[third.map(s=>[s])],
    steps:[step("What follows from Ap = Aq = b?",1,
      ["A(q − p) = 0","Subtract the equations. The nonzero difference is a kernel vector."],
      ["A(p + q) = b","The sum gives 2b, which need not equal b."],
      ["Aq = 0","Aq equals the given right-hand side. It need not vanish."]),
      step("Which expression is guaranteed to solve the system for every real t?",v,
        ["p + t(q − p)","Its image is b + t·0 = b for all real t."],
        ["t(q − p)","This solves the homogeneous system, which may have a different right-hand side."],
        ["p + tq","Its image is (1 + t)b. That can change with t."])],
    verify:([m])=>{
      const r=column(m,0);
      if([tuple(p),tuple(q)].includes(tuple(r)))return no("You repeated a given point. Use t other than 0 or 1.");
      const val=(i:number)=>dot(["1","-1"],[q[i],p[i]]).value;
      const check=analyzeMap(r.map((s,i)=>[val(i),dot(["1","-1"],[s,p[i]]).value]));
      return check.rank===1?yes("That point lies on the line and differs from both given solutions. There must be infinitely many."):
        no("The displacement from p must be parallel to q − p to be guaranteed by the two given solutions.");
    },
    hints:["Subtract the two equations.","Choose a real parameter other than 0 or 1, for example 1/2."],
    write:"Explain why there are infinitely many distinct solutions, even if b is nonzero.",
    solution:["No. For every real t, A(p + t(q − p)) = b. Taking t = "+t+" gives "+tuple(third)+".",
      "If two parameter values give the same point, their difference times q − p is zero. Since p ≠ q, the parameters coincide. Thus infinitely many real parameters give infinitely many distinct solutions."],
    rubric:["Identify a nonzero kernel vector.","Verify the entire affine family.","Prove that different parameters give distinct points."],
  };
}

function repair(v:number):Challenge{
  const start=nums([[1,2,3+v],[-2,-4,-2*(3+v)+(v===1?0:1)]]);
  const moves:Move[]=[
    {kind:"scale",to:0,from:0,factor:"2"},
    {kind:"swap",to:1,from:0,factor:"1"},
    {kind:"add",to:1,from:0,factor:"1"},
  ];
  // Introduce exactly one arithmetic error. Later operations use the displayed rows.
  let current=start;
  const lines=["Start   "+aug(start)];
  let before=start,after=start;
  moves.forEach((m,i)=>{
    const next=perform(current,m);
    if(i===v){
      before=current;after=next;
      current=next.map(row=>row.slice());
      current[m.to][2]=i===0?String(-Number(start[1][2])):i===1?"9":"0";
    }else current=next;
    lines.push((i+1)+".  "+describeMove(m)+"   →   "+aug(current));
  });
  const move=moves[v];
  const correction=after[move.to];
  const actual=inspect(start),claimed=inspect(current);
  const issue=["A scale must multiply the constant as well.","A swap must move the constant with its row.","Row addition also adds the constants."][v];
  const verdict=(type:string)=>type==="0"?"No solution":"Infinitely many solutions";
  const right=verdict(actual.solutionType),wrong=verdict(claimed.solutionType);
  const others=[0,1,2].filter(i=>i!==v).map((i):Pair=>["Step "+(i+1),i<v?"This step correctly updates the entire augmented row. Continue.":"An earlier displayed row is already incorrect. Check the constants first."]);
  return {
    prompt:"Audit the proposed elimination. Locate the first arithmetic error, correct the affected row and reconsider the conclusion.",
    given:[...lines,"Claim   "+wrong],fields:[field("Correct R"+(move.to+1),1,3,true)],example:[[correction]],
    steps:[
      step("Where does the work first go wrong?",v,["Step "+(v+1),"The operation is legal. Inspect its last entry."],...others),
      step("Which rule explains the error?",(v+1)%3,
        [issue,"Apply the operation to the whole augmented row."],
        ["A row swap changes the set of solutions.","Reordering equations leaves every constraint in place."],
        ["Scaling a row by 2 is forbidden.","The scale is nonzero. Dividing by 2 reverses it."]),
      step("What conclusion follows from the original equations?",v,
        [right,actual.solutionType==="0"?"The left sides are proportional but the constants fail the same ratio.":"The second equation duplicates the first, leaving one free variable."],
        [wrong,"That conclusion uses the incorrect row. Compare the original constants."],
        ["One solution","The coefficient rows are proportional, so there cannot be two coefficient pivots."])],
    verify:([g])=>{
      const message=checkRow(before,move,after,g[0]);
      return message?no(message):yes("The entire corrected row agrees, including its right-hand side.");
    },
    hints:["Separate a legal operation from an incorrect calculation.","Track the augmented column from the start. Compare each displayed value with the result of that one operation."],
    write:"Explain why the corrected row changes the conclusion.",
    solution:["Step "+(v+1)+" is the first error. "+issue+" The corrected matrix at this step is "+aug(after)+".",
      "From the original equations, R2 + 2R1 gives [0, 0 | "+(v===1?"0":"1")+"]. The correct conclusion is “"+right+"”."],
    rubric:["Identify the earliest error.","Give the corrected entry and the rule.","Use the corrected system to justify the solution count."],
  };
}

function proof(v:number):Challenge{
  const action=["swap two rows","multiply one row by a real number c ≠ 0","replace row i by row i + c times row j, with i ≠ j"][v];
  const forward=["The same equations appear in a different order.","Multiplying both sides of a true equality by c preserves equality.","Adding c times the unchanged equation j to equation i preserves equality."][v];
  const reverse=["Swap the same pair again.","Multiply the changed row by 1/c.","Subtract c times unchanged row j from the new row i."][v];
  const trap=["Drop one of the swapped equations.","Multiply by −c.","Subtract c times the new row i from row j."][v];
  return {
    prompt:"Prove that this elementary operation preserves the entire solution set of Ax = b.",
    given:["Operation   "+action+".","Apply the operation to [A | b]."],fields:[],example:[],
    steps:[step("Why does every old solution still satisfy the new system?",v,
      [forward,"This proves one inclusion of solution sets."],
      ["Only the coefficient matrix matters.","The constants also constrain a solution. Work with the augmented rows."],
      ["The system must have a unique solution.","There can be zero or infinitely many solutions. Reason about any vector satisfying the equations."]),
      step("How can you reverse the operation?",(v+1)%3,
        [reverse,"Reversibility rules out extra solutions."],
        [trap,"Try that on symbolic rows. It does not restore the original equations in general."],
        ["Set the changed row to zero.","Erasing a constraint may add solutions."]),
      step("What completes the proof?",2,
        ["Every new solution is an old solution by the inverse operation. Both inclusions imply equality.","This reasoning even covers an inconsistent system."],
        ["One shared solution suffices.","Two distinct lines can have a point in common."],
        ["A forward implication alone suffices.","It leaves open the possibility of new solutions."])],
    hints:["Start with an arbitrary vector satisfying every original row.","To rule out additional solutions, find the exact inverse operation."],
    write:"Give both inclusions and explain the hypotheses needed to reverse the operation.",
    solution:["Take any original solution. "+forward+" Unaffected equations still hold. Thus every original solution satisfies the new system.",
      "Now start with any solution of the new system. "+reverse+" Each restored equality holds, so this solution belongs to the original set. Thus the two sets coincide.",
      ["Swapping only the coefficients could pair an equation with the wrong constant.","The assumption c ≠ 0 makes 1/c available. Scaling by zero could erase a constraint.","The rows are distinct, so row j remains available to reverse the addition."][v]],
    rubric:["Start with an arbitrary solution.","Check the forward direction including constants.","Give a legal inverse and apply it to an arbitrary new solution.","Conclude equality of both sets."],
  };
}

function recover(v:number):Challenge{
  const [u,w]=nums([[[1,1],[1,-1]],[[2,1],[-1,1]],[[1,2],[2,4]]][v]);
  if(v===2)return {
    prompt:"Can a linear transformation of the plane realize both observations?",
    given:["T(1, 2) = (3, −1)","T(2, 4) = (6, −1)"],fields:[],example:[],
    steps:[step("Choose the strongest conclusion.",2,
      ["No such map exists.","The second input is twice the first, so its entire image must double."],
      ["Exactly one map fits.","The inputs are dependent and do not determine two independent columns."],
      ["Infinitely many maps fit.","Dependent inputs allow freedom only when the prescribed outputs respect the same dependence."]),
      step("Which equation must a linear map satisfy here?",0,
        ["T(2, 4) = (6, −2)","Linearity gives T(2u) = 2T(u). The second coordinate contradicts the data."],
        ["T(2, 4) = (6, −1)","That is the observation. Compare both coordinates with twice the first output."],
        ["T(2, 4) = (3, −2)","Scaling a vector multiplies both coordinates by the same factor."])],
    hints:["Compare the input vectors before solving.","Apply T(2u) = 2T(u) and check the second coordinate."],
    write:"Prove impossibility. If the second image were corrected, would the map be unique?",
    solution:["Linearity forces T(2, 4) = 2T(1, 2) = (6, −2), contradicting (6, −1).",
      "Correcting that entry leaves only one independent input. We could assign any image to (0, 1), which forms a basis with (1, 2), giving infinitely many linear maps."],
    rubric:["Identify the dependence.","Compute the forced output.","Distinguish inconsistent data from insufficient consistent data."],
  };
  const a=v===0?nums([[2,1],[-1,1]]):[["1/3","1/3"],["-1","2"]];
  const y=imageOf(a,u),z=imageOf(a,w);
  const X=u.map((s,i)=>[s,w[i]]),Y=y.map((s,i)=>[s,z[i]]);
  return {
    prompt:"Recover the unique 2 × 2 matrix T of this linear map. The inputs are column vectors.",
    given:["T"+tuple(u)+" = "+tuple(y),"T"+tuple(w)+" = "+tuple(z)],fields:[field("T",2,2)],example:[a],steps:[],
    verify:([m])=>{
      for(const [input,target] of [[u,y],[w,z]]){
        const actual=imageOf(m,input);
        if(tuple(actual)!==tuple(target))return no("Your matrix sends "+tuple(input)+" to "+tuple(actual)+" instead of "+tuple(target)+". "+(same(m,Y)?"The given inputs are not the standard basis.":"Check each row against this input."));
      }
      return yes("Both images match. The inputs form a basis, so agreement there determines T on the entire plane.");
    },
    hints:["Put the input vectors into the columns of X and their matching outputs into Y.","Solve TX = Y by multiplying on the right by X⁻¹."],
    write:"Why do the two tests determine the map on every vector?",
    solution:["X = "+show(X)+" has determinant "+analyzeMap(X).determinant+". With Y = "+show(Y)+", we need TX = Y.",
      "Right multiplication gives T = YX⁻¹ = "+show(a)+". Every input has a unique expansion in the two given vectors, so linearity fixes its image."],
    rubric:["Match each input column with its output.","Check independence and multiply on the correct side.","Verify both images and justify uniqueness."],
  };
}

function vanish(v:number):Challenge{
  const a=nums([[1,0],[0,0]]),b=nums([[0,0],[0,1]]),n=nums([[0,1],[0,0]]);
  const example=v===0?[a,b]:v===1?[a,nums([[0,0],[1,0]])]:[n];
  return {
    prompt:["Refute the claim that AB = 0 forces A = 0 or B = 0. Construct two nonzero 2 × 2 matrices.",
      "Construct nonzero 2 × 2 matrices with AB = 0 but BA ≠ 0.",
      "Find a nonzero 2 × 2 matrix A with A² = 0."][v],
    given:["Here 0 denotes the zero matrix. A nonzero matrix needs at least one nonzero entry."],
    fields:v===2?[field("A",2,2)]:[field("A",2,2),field("B",2,2)],steps:[],example,
    verify:([left,right=left])=>{
      if(zero(left)||zero(right))return no((zero(left)?"A":"B")+" is zero. This makes the product vanish trivially and violates the nonzero condition.");
      const ab=multiply(left,right);
      for(let i=0;i<2;i++)for(let j=0;j<2;j++)if(ab[i][j]!=="0"){
        const terms=dot(left[i],column(right,j)).terms;
        return no("Row "+(i+1)+" times column "+(j+1)+" gives "+terms[0]+" + ("+terms[1]+") = "+ab[i][j]+". Each column of "+(v===2?"A":"B")+" must lie in the kernel of A.");
      }
      const ba=multiply(right,left);
      if(v===1&&zero(ba))return no("AB vanishes, but BA also vanishes. Choose B that sends some output of A to a nonzero vector.");
      return yes(v===2?"A is nonzero and every column of A lies in its kernel. Hence A² = 0.":"Both factors are nonzero and AB = 0. In reverse order BA = "+show(ba)+".");
    },
    hints:["Think about the action on each column of the right factor.",
      v===2?"Try sending e₂ to e₁ and e₁ to zero.":"Let A keep the first coordinate and erase the second. What must the first row of B be?"],
    write:"Explain your construction using the image and kernel of a linear map.",
    solution:["One example uses A = "+show(example[0])+(v===2?".":" and B = "+show(example[1])+"."),
      v===2?"The image of A is the first coordinate axis, which A sends to zero. Thus A² = 0, even though Ae₂ = e₁.":
      "Every output of B lies on the second coordinate axis. A kills this axis, so AB = 0. "+(v===1?"BA sends e₁ to e₂, proving BA ≠ 0.":"A and B each fix a different basis vector and are therefore nonzero.")],
    rubric:["Check the nonzero requirement.","Verify the product on both basis vectors.",v===1?"Exhibit a nonzero output for BA.":"Explain why the image lies in the kernel."],
  };
}

function interview(v:number):Challenge{
  const [m,n]=[[1,2],[2,3],[2,2]][v];
  if(m===n)return {
    prompt:"For square 2 × 2 matrices A and B, can AB be invertible while BA is singular?",
    given:["Assume AB is invertible."],fields:[],example:[],
    steps:[step("What can you deduce about the factors?",1,
      ["Both are invertible.","det(AB) = det(A)det(B) is nonzero, so both factors have nonzero determinant."],
      ["They must commute.","Invertibility alone gives no reason for AB = BA."],
      ["At least one may be singular.","A singular square factor makes the product determinant zero."]),
      step("Which formula is valid for every such pair?",0,
        ["(BA)⁻¹ = A⁻¹B⁻¹","Multiplication on either side cancels the inner pair of inverse factors first."],
        ["(BA)⁻¹ = B⁻¹A⁻¹","That is the inverse of AB and need not undo BA."],
        ["BA is singular.","Multiplicativity of determinants applies in either order."])],
    hints:["Use multiplicativity of determinants for square factors.","Write down the matrix that undoes B after A."],
    write:"Explain why equal square dimensions change the conclusion from the rectangular case.",
    solution:["No. det(BA) = det(B)det(A) = det(AB) ≠ 0. Equivalently, (BA)⁻¹ = A⁻¹B⁻¹.",
      "For rectangular factors the individual determinants are undefined. For example [1, 0] and its transpose give the products [1] and a singular projection."],
    rubric:["State the square hypothesis.","Explain why both determinants are nonzero.","Give a valid inverse or determinant proof and discuss the rectangular limitation."],
  };
  const A=grid(m,n,(i,j)=>i===j?"1":"0"),B=grid(n,m,(i,j)=>i===j?"1":"0");
  return {
    prompt:"Can AB be invertible while BA is singular? Construct an example and justify why the larger product must be singular.",
    given:["A is "+m+" × "+n+".    B is "+n+" × "+m+"."],fields:[field("A",m,n),field("B",n,m)],example:[A,B],
    steps:[step("What is the strongest universal rank bound for BA?",v,
      ["rank(BA) ≤ "+m,"The map acts through a space of dimension "+m+". Its image cannot have larger dimension."],
      ["rank(BA) ≤ "+n,"True but weaker. Look at the intermediate space after applying A."],
      ["rank(BA) = "+n,"The image is contained in the column space of B. How many columns does B have?"])],
    verify:([a,b])=>{
      const ab=multiply(a,b),ba=multiply(b,a);
      const det=m===1?ab[0][0]:analyzeMap(ab).determinant;
      if(det==="0")return no("AB = "+show(ab)+" has determinant 0. Make the smaller product invertible. Try preserving the first "+m+" coordinate"+(m===1?"":"s")+".");
      return yes("AB = "+show(ab)+" has determinant "+det+". BA = "+show(ba)+" has rank at most "+m+" < "+n+", so it is singular.");
    },
    hints:["The rightmost matrix acts first. Make B append a zero coordinate.","Choose A to discard the final coordinate. Which product acts as the identity?"],
    write:"Explain the dimension obstruction for BA and check why AB escapes it.",
    solution:["Let A = "+show(A)+" and B = "+show(B)+". Then AB is the "+m+" × "+m+" identity, while BA kills the last basis vector.",
      "In general the image of BA lies in the column space of B, whose dimension is at most "+m+". An invertible "+n+" × "+n+" matrix needs rank "+n+"."],
    rubric:["Give compatible dimensions.","Verify the smaller product is invertible.","Justify singularity by rank or a nonzero kernel vector."],
  };
}

const tasks={span,line,count,repair,proof,map:recover,zero:vanish,interview};
export function makeChallenge({id,variant}:Selection):Challenge{
  if(!Number.isInteger(variant)||variant<0||variant>2)throw new Error("Choose case 1, 2 or 3.");
  return tasks[id](variant);
}
