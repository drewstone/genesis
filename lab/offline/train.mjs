import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {forecastCheck} from './predict.mjs'

export function fitForecastTargets(rows,parameters){
  const program=fileURLToPath(new URL('./fit.py',import.meta.url))
  const input=JSON.stringify({rows,parameters})
  const model=JSON.parse(execFileSync('python3',['-B',program],{
    input,encoding:'utf8',maxBuffer:4*1024*1024,
    env:{...process.env,OMP_NUM_THREADS:'1',OPENBLAS_NUM_THREADS:'1',MKL_NUM_THREADS:'1'}}))
  // Check the portable scorer against the corresponding native training predictions.
  for(const [i,event]of rows.slice(0,40).entries()){
    const p=forecastCheck(model,event)
    for(const [label,m]of Object.entries(model.models)){
      const expected=label==='risk'?m.check[i]:Math.max(1,m.check[i])
      if(!Number.isFinite(p[label])||Math.abs(p[label]-expected)>1e-7)throw new Error('Portable predictor disagrees with native scoring.')
    }
  }
  for(const m of Object.values(model.models))delete m.check
  return model
}
