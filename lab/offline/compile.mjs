import {fitForecastTargets} from './train.mjs'

// Picked on the development period. Fit three targets in one pass over the features.
const parameters={risk:[4,36],typical:[12,100],mean:[7,60]}
export function compile(rows){
  const {fields,models,version}=fitForecastTargets(rows,parameters)
  return {models:{risk:models.risk,typical:models.typical,mean:models.mean},n:rows.length,fields,version}
}
