type Step={question:string;choices:[string,string][];correct:number};
type Argument={name:string;claim:string;steps:Step[];conclusion:string};

export const argumentsForSpaces:Argument[]=[
  {name:"Intersection",claim:"If U and W are subspaces of the same real vector space V, then U ∩ W is a subspace.",
    steps:[
      {question:"Why is U ∩ W nonempty?",correct:1,choices:[
        ["Each space has some member.","Two nonempty sets can be disjoint. Identify a specific common member."],
        ["The zero vector of V belongs to both.","Both subspaces inherit the same zero, so it lies in their intersection."],
        ["Their intersection must contain a nonzero vector.","The coordinate axes meet only at zero."]]},
      {question:"Let u and v be arbitrary members of U ∩ W. What follows for any real α and β?",correct:2,choices:[
        ["αu + βv must be in at least one space.","Membership in a union is too weak. We need membership in both."],
        ["Check only α = β = 1.","That covers sums. We also need all real scalar multiples."],
        ["Apply closure in U and in W separately.","Both inputs lie in each subspace, so their linear combination belongs to each."]]}
    ],conclusion:"Zero is in both spaces. Any linear combination of two vectors in the intersection remains in both spaces, hence in their intersection."},
  {name:"Union",claim:"For subspaces U and W of V, the union U ∪ W is a subspace exactly when one is contained in the other.",
    steps:[
      {question:"If U is contained in W, what is U ∪ W?",correct:0,choices:[
        ["W itself.","The same argument works with the roles reversed. This proves sufficiency."],
        ["U itself in every case.","A proper subset omits some members of W."],
        ["Only the zero vector.","A union contains all vectors in both sets."]]},
      {question:"Now suppose neither contains the other. Which vectors expose the problem?",correct:2,choices:[
        ["Choose u = v = 0.","The sum of two zeros always stays in the union."],
        ["Choose both vectors from U.","Closure in U already guarantees their sum stays in U."],
        ["Choose u in U outside W, and w in W outside U.","Noncontainment guarantees both choices. Each belongs to the union."]]},
      {question:"Why can u + w belong to neither subspace?",correct:1,choices:[
        ["It has to be longer than either input.","Subspaces have no upper length bound when they contain a nonzero vector."],
        ["Subtract u if the sum is in U, or w if it is in W.","The first possibility would put w in U. The second would put u in W. Both contradict the choices."],
        ["A sum of different vectors always leaves a subspace.","Distinct vectors in a single subspace always have their sum in it."]]}
    ],conclusion:"Without containment the two chosen members have a sum outside the union. With containment the union equals the larger subspace."},
  {name:"Homogeneous systems",claim:"For a fixed real m × n matrix A, the solutions of Ax = 0 form a subspace of ℝⁿ.",
    steps:[
      {question:"Why can the solution set never be empty?",correct:2,choices:[
        ["All systems have solutions.","Inconsistent systems exist. Use the special right-hand side here."],
        ["A must have an inverse.","A may be rectangular or singular."],
        ["A0 = 0 for every such A.","The zero vector of the domain is always a solution."]]},
      {question:"Suppose Au = Av = 0. Which calculation proves closure?",correct:0,choices:[
        ["A(αu + βv) = αAu + βAv = 0.","This works for every real α and β, by linearity of matrix multiplication."],
        ["A(u + v) = 0 for one numerical example.","A single pair cannot prove a universal claim."],
        ["A(αu + βv) = Au + Av for every u and v in ℝⁿ.","In general the scalar coefficients cannot be discarded."]]},
      {question:"What changes if the right-hand side is a fixed b ≠ 0?",correct:1,choices:[
        ["The set is a subspace if the system is consistent.","Even with solutions, zero cannot solve A0 = b for nonzero b."],
        ["The zero vector is excluded.","If p is any particular solution, the whole solution set is p plus the homogeneous solutions."],
        ["Only the number of solutions matters.","A singleton away from zero is not a subspace."]]}
    ],conclusion:"Ax = 0 contains zero and is closed under all linear combinations. A nonempty solution set for Ax = b ≠ 0 is a translate of that subspace."},
  {name:"Span",claim:"The span of a set S in V is the smallest subspace containing S.",
    steps:[
      {question:"What combinations define span(S)?",correct:1,choices:[
        ["Only sums with positive coefficients.","Negative coefficients and zero must also be allowed."],
        ["All finite real linear combinations, including the empty sum.","The empty sum is zero. A single coefficient 1 recovers any member of S."],
        ["Only combinations whose coefficients total 1.","That condition defines affine combinations. It need not give zero."]]},
      {question:"What makes the span a subspace?",correct:0,choices:[
        ["Combining two finite linear combinations gives another one.","Distribute the scalars and concatenate the two finite sums. Zero is already included."],
        ["Every subset containing zero is a subspace.","The union of the two coordinate axes contains zero and fails addition."],
        ["The generators have to point in different directions.","Repeated generators cause no problem for closure."]]},
      {question:"Which inclusion establishes minimality for any subspace W containing S?",correct:2,choices:[
        ["W ⊆ span(S).","W could be the whole plane when S contains just one nonzero vector."],
        ["S ⊆ W.","That was assumed. You must account for all linear combinations."],
        ["span(S) ⊆ W.","Repeated closure in W includes every finite linear combination of elements of S."]]}
    ],conclusion:"Span(S) is itself a subspace containing S and lies in every subspace that contains S. In particular, span(∅) = {0}."},
  {name:"Different operations",claim:"On ℝ, define x ⊕ y = x + y − 1 and c ⊙ x = 1 + c(x − 1). These operations make ℝ a real vector space.",
    steps:[
      {question:"Which number acts as the additive identity under ⊕?",correct:1,choices:[
        ["0","Here x ⊕ 0 = x − 1. The identity depends on the operation."],
        ["1","Indeed x ⊕ 1 = x and 0 ⊙ x = 1. The zero vector here is the real number 1."],
        ["−1","Here x ⊕ (−1) = x − 2."]]},
      {question:"What is the additive inverse of x?",correct:0,choices:[
        ["2 − x","The sum x ⊕ (2 − x) equals 1, the additive identity."],
        ["−x","This gives −1 under ⊕, not the identity 1."],
        ["1 − x","This gives 0 under ⊕. Here the zero vector equals 1."]]},
      {question:"How can one verify all the vector space laws at once?",correct:2,choices:[
        ["Check closure under the two new operations.","The subspace test presumes inherited operations. New operations require all the laws."],
        ["Verify several numerical examples.","Those can expose a failure, but cannot establish a law for every input."],
        ["Use the bijection f(x) = x − 1 to translate both operations into ordinary ones.","f(x ⊕ y) = f(x) + f(y) and f(c ⊙ x) = c f(x). Since f is bijective, the ordinary laws carry back."]]}
    ],conclusion:"The map x ↦ x − 1 identifies this structure with ordinary ℝ. Closure alone would not justify this conclusion."}
];
