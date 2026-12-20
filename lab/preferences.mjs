// Pairwise logistic utility with a unit Gaussian penalty. Identities and
// group IDs affect splitting and aggregation only. No intercept or side bias.
const guard=(x,why)=>{if(!x)throw new Error(why)}
const slug=v=>typeof v==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(v)
const dot=(a,b)=>a.reduce((t,x,i)=>t+x*b[i],0)
const sum=a=>a.reduce((s,x)=>s+x,0)
const minus=(a,b)=>a.map((x,i)=>x-b[i])
const p=x=>1/(1+Math.exp(-x))
const hits=(a,b)=>a.some(x=>b.has(x))

export function axis({domain,features}) {
  guard(slug(domain) && Array.isArray(features) && features.length>0 && features.length<=32 &&
    features.every(slug) && new Set(features).size===features.length,'Expected domain and distinct feature names.')
  return {domain,features}
}

export function study(data) {
  const {domain,features}=axis(data)
  const {items,pairs}=data
  guard(Array.isArray(items) && items.length<=4096 && Array.isArray(pairs) && pairs.length<=4096,
    'Use arrays of up to 4096 items and pairs.')
  const index=new Map()
  for(const {id,values,groups=[]} of items) {
    guard(slug(id) && !index.has(id) && Array.isArray(values) && values.length===features.length &&
      values.every(x=>Number.isFinite(x)&&x>=0&&x<=1) && Array.isArray(groups) &&
      groups.length<=32 && groups.every(slug),'Use unique item IDs, [0,1] values and optional group IDs.')
    index.set(id,{values,groups:['id/'+id,...groups.map(g=>'group/'+g)]})
  }
  const map=new Map(), excluded={tie:0,neither:0,skip:0,unanswered:0}
  for(const {a,b,choice} of pairs){
    guard(index.has(a)&&index.has(b)&&a!==b,'Pair needs two different known items.')
    if(choice==null){excluded.unanswered++;continue}
    if(['tie','neither','skip'].includes(choice)){excluded[choice]++;continue}
    guard(choice==='a'||choice==='b','Choose a, b, tie, neither, skip or null.')
    const [left,right]=[a,b].sort()
    const key=left+'/'+right
    if(!map.has(key)){
      const l=index.get(left), r=index.get(right)
      map.set(key,{left,right,groups:[...l.groups,...r.groups],x:minus(l.values,r.values),wins:0,n:0})
    }
    const row=map.get(key)
    row.n++
    row.wins+=Number((choice==='a'?a:b)===left)
  }
  const rows=Array.from(map.values(),r=>({...r,y:r.wins/r.n}))
  return {domain,features,rows,excluded,choices:sum(rows.map(r=>r.n)),
    disagreements:rows.filter(r=>r.y!==0&&r.y!==1).length}
}

function solve(A) {
  // The unit penalty keeps the Hessian positive definite even when
  // demonstrations are sparse or two descriptors always move together.
  for(let i=0;i<A.length;i++) {
    const pivot=A[i][i]
    for(let k=i;k<=A.length;k++)A[i][k]/=pivot
    for(let j=0;j<A.length;j++)if(i!==j){
      const mult=A[j][i]
      for(let k=i;k<=A.length;k++) A[j][k]-=mult*A[i][k]
    }
  }
  return A.map(r=>r.at(-1))
}

function fit(rows,d) {
  let w=Array(d).fill(0)
  const loss=v=>dot(v,v)/2+sum(rows.map(({x,y})=>{
    const z=dot(v,x)
    return Math.max(z,0)+Math.log1p(Math.exp(-Math.abs(z)))-y*z
  }))
  for(let step=0;step<50;step++){
    const A=w.map((v,i)=>[...w.map((_,j)=>Number(i===j)),-v])
    for(const {x,y} of rows) {
      const q=p(dot(w,x))
      for(let i=0;i<d;i++){
        A[i][d]+=(y-q)*x[i]
        for(let j=0;j<d;j++) A[i][j]+=q*(1-q)*x[i]*x[j]
      }
    }
    const update=solve(A)
    if(Math.max(...update.map(Math.abs))<1e-9)return w
    const start=loss(w)
    let scale=1,next
    do{
      next=w.map((v,i)=>v+scale*update[i])
      scale/=2
    }while(scale>1e-10 && loss(next)>start+1e-12)
    guard(loss(next)<=start+1e-12,'No convergent update.')
    w=next
  }
  throw new Error('Preference fit did not converge.')
}

export function learn(dataset) {
  const {rows,domain,features,choices,disagreements}=study(dataset)
  guard(rows.length,'No directional choices yet. Keep tie, neither and skipped answers for review.')
  return {format:'genesis-preference/1',domain,features,comparisons:rows.length,choices,disagreements,
    weights:fit(rows,features.length)}
}

export function predict(model,data){
  const {domain,features}=axis(data)
  guard(domain===model.domain && JSON.stringify(features)===JSON.stringify(model.features),'Use the same domain and ordered features.')
  guard(data.pairs.every(r=>r.choice==null),'Predict only unanswered pairs.')
  study(data)
  const inputs=new Map(data.items.map(({id,values})=>[id,values]))
  return data.pairs.map(({a,b})=>{
    const x=minus(inputs.get(a),inputs.get(b))
    const probability=p(dot(x,model.weights))
    const effects=features.map((feature,i)=>({feature,logOdds:x[i]*model.weights[i]}))
      .filter(row=>row.logOdds!==0).sort((a,b)=>Math.abs(b.logOdds)-Math.abs(a.logOdds))
    return {a,b,probabilityA:probability,effects}
  })
}

function report(scores) {
  if(!scores.length) return {pairs:0}
  const mean=fn=>sum(scores.map(fn))/scores.length
  return {pairs:scores.length,brier:mean(r=>r.y*(1-r.probabilityLeft)**2+(1-r.y)*r.probabilityLeft**2),
    neutralBrier:0.25,agreement:mean(r=>r.probabilityLeft === .5 ? .5 : r.probabilityLeft > .5 ? r.y : 1-r.y),
    trainingPairs:{min:Math.min(...scores.map(r=>r.n)),mean:mean(r=>r.n),max:Math.max(...scores.map(r=>r.n))}}
}

export function compare(train,test) {
  const a=study(train),b=study(test)
  guard(a.domain===b.domain && JSON.stringify(a.features)===JSON.stringify(b.features),'Different tasks or features.')
  const known=new Set(a.rows.flatMap(r=>r.groups))
  const w=fit(a.rows,a.features.length)
  const rows=b.rows.map(r=>({left:r.left,right:r.right,seen:hits(r.groups,known),
    y:r.y,probabilityLeft:p(dot(w,r.x)),n:a.rows.length}))
  return {overall:report(rows),disjoint:report(rows.filter(r=>!r.seen)),seen:report(rows.filter(r=>r.seen)),rows}
}

export function audit(data) {
  const {rows,domain,features,excluded,choices,disagreements}=study(data)
  guard(rows.length<=256,'Use separate training and evaluation sets for large studies.')
  const scores=rows.map(r=>{
    const banned=new Set(r.groups)
    const train=rows.filter(t=>!hits(t.groups,banned))
    const w=fit(train,features.length)
    return {left:r.left,right:r.right,probabilityLeft:p(dot(w,r.x)),y:r.y,n:train.length}
  })
  return {domain,choices,disagreements,excluded,leaveBothOut:report(scores),rows:scores,
    scope:'Leave both items and their listed groups out. Pairs can share training data. Descriptive only.'}
}
