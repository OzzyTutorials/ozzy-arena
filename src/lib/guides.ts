import concepts from "@/content/concepts.json";
export const library="/linear-algebra/learn";
export const levels=["Foundations","Core mathematics","Applications","Challenges"];
export const paths=[
  ["Vectors and span","vectors","span"],
  ["Systems and elimination","elimination","free-variables","reconstruction"],
  ["Matrices and maps","matrix-multiplication","transpose","composition","inverses"],
];
const experiments:Record<string,[string,string,string,string]>={
  vectors:["vectors?points=4,-1,0,1,5,1,1,2&s=1&t=0","Change the starting point. Keep the command fixed and predict the endpoint.","span","vectors"],
  span:["vectors?mode=span&points=1,2,2,-1,4,3,0,0&s=2&t=1","Replace v with (2, 4). Can either coefficient rescue the target?","span","vectors"],
  elimination:["systems?matrix=1,2,7;2,5,16&mode=Guided","Clear the first column. Predict the second pivot before applying the operation.","repair","scanner"],
  "free-variables":["systems?matrix=1,3,6;2,6,12&mode=Guided","Reduce the rows, then change the final constant to 13 and compare the pivots.","count","scanner"],
  reconstruction:["scanner?source=5,4,2&rays=xy,yz,xz&offset=0","Remove the last sensor, then repeat the first. Does this restore uniqueness?","line","scanner"],
  "matrix-multiplication":["matrices?op=vector&a=2,1,0;1,3,2&b=1;-1;2","Trace the second score. Change the final weight and predict both new scores.","interview","vectors"],
  transpose:["matrices?op=rule&a=1,2,0;0,1,3&b=2;-1;1","Compare the transpose of the product with the product of transposes in reverse order.","zero","transformations"],
  composition:["transformations?view=composition&a=0,-1,1,0&b=1,1,0,1&x=1,0","Compare both final images. Switch the input to the origin, then to the second basis vector.","map","transformations"],
  inverses:["transformations?view=inverses&a=2,1,1,2&x=2,1","Construct the inverse by row reduction. Then choose Projection and find two inputs with the same output.","interview","transformations"],
};
export const guides=concepts.map((lesson,index)=>{
  const [target,experiment,task,lab]=experiments[lesson.slug];
  return {...lesson,index,path:library+"/"+lesson.slug,experiment,
    activity:"/linear-algebra/"+target,challenge:"/linear-algebra/challenges?task="+task,
    python:"/linear-algebra/python?lab="+lab};
});
export type Guide=typeof guides[number];
export const bySlug=(slug:string)=>guides.find(g=>g.slug===slug);
export const reviewKey="linear-algebra-guide-review-v1";
type Item={level:number;due:number};
export type RecordBook=Record<string,Item>;
export function readBook(raw:string|null):RecordBook{
  if(!raw)return {};
  try{
    const value=JSON.parse(raw);
    const entries:RecordBook={};
    for(const {slug} of guides){
      const item=value?.[slug];
      if(Number.isInteger(item?.level)&&item.level>=0&&item.level<=3&&
        Number.isSafeInteger(item.due)&&item.due>=0&&item.due<8640000000000000)
        entries[slug]={level:item.level,due:item.due};
    }
    return entries;
  }catch{return {}}
}
export function schedule(previous:Item|undefined,correct:boolean,now:number):Item{
  if(!correct)return {level:0,due:now};
  if(previous && previous.due>now)return previous;
  const level=Math.min(3,(previous?.level??0)+1);
  return {level,due:now+[0,1,3,7][level]*86400000};
}
