// Independent teacher fits with fresh exam students. Each seed block pairs
// policies on the same student draws. Report variation across those blocks.
import {exam,fit} from './classroom.mjs'
const blocks=[]
for(let i=0;i<8;i++){
  const practiceSeed=151+i, examSeed=321+i
  for(const mode of ['full','bit']) {
    const teacher=fit(practiceSeed,mode)
    for(const family of ['courier','belief']){
      const result=exam(teacher,examSeed,family,mode)
      blocks.push({practiceSeed,examSeed,mode,family,students:result.students,
        observations:teacher.observations,...result.scores})
    }
  }
}
const results=[]
for(const family of ['courier','belief']) for(const mode of ['full','bit']) {
  const rows=blocks.filter(row=>row.family===family&&row.mode===mode)
  const spread=f=>{
    const v=rows.map(f)
    return {mean:v.reduce((a,b)=>a+b,0)/v.length,min:Math.min(...v),max:Math.max(...v)}
  }
  results.push({family,mode,fits:rows.length,studentsPerFit:rows[0].students,
    first:spread(r=>r.first),learned:spread(r=>r.learned),information:spread(r=>r.information),
    pairedLearnedMinusFirst:spread(r=>r.learned-r.first),pairedLearnedMinusInformation:spread(r=>r.learned-r.information)})
}
console.log(JSON.stringify({results,blocks},null,2))
