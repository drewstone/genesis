import {validField} from './ingest.mjs'

const hex32 = /^[a-f0-9]{32}$/
const hex64 = /^[a-f0-9]{64}$/
const utc = value => typeof value==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString()===value.replace('Z','.000Z')
const keys = (value,names) => value && typeof value==='object' && !Array.isArray(value) &&
  JSON.stringify(Object.keys(value).sort())===JSON.stringify(names.split(' '))
const counts = (value,pattern) => value && typeof value==='object' && !Array.isArray(value) &&
  Object.entries(value).every(([key,n])=>pattern.test(key)&&Number.isSafeInteger(n)&&n>0)

function validTree(node,width,depth=0){
  if(Number.isFinite(node))return true
  if(depth>=5||!Array.isArray(node)||node.length!==4)return false
  const [index,threshold,left,right]=node
  return Number.isInteger(index)&&index>=0&&index<width&&Number.isFinite(threshold)&&
    validTree(left,width,depth+1)&&validTree(right,width,depth+1)
}

// An equipped policy is a portable copy. Reject unknown fields, including raw rows,
// logs, labels and terminal output. Hashes still belong to the owner.
export function validate(policy) {
  const reject=()=>{throw new Error('Expected a private v2 policy. Recollect and fit from the original receipts.')}
  if(!keys(policy,'digest format from guards model scopes until')||policy.format!=='genesis.checks.v2'||
      !utc(policy.from)||!utc(policy.until)||policy.from>=policy.until||
      typeof policy.digest!=='string'||!hex64.test(policy.digest)||
      !counts(policy.scopes,hex32)||!counts(policy.guards,hex64))reject()
  const {model}=policy
  if(!keys(model,'fields models n version')||!Number.isSafeInteger(model.n)||model.n<200||
      Object.values(policy.scopes).reduce((a,b)=>a+b,0)!==model.n||
      typeof model.version!=='string'||!/^\d+(?:\.\d+){2,3}$/.test(model.version)||
      !Array.isArray(model.fields)||!model.fields.length||!model.fields.every(validField)||
      !keys(model.models,'mean risk typical'))reject()
  for(const entry of Object.values(model.models)){
    if(!keys(entry,'trees')||!Array.isArray(entry.trees)||!entry.trees.length||entry.trees.length>100||
       !entry.trees.every(tree=>validTree(tree,model.fields.length)))reject()
  }
  return policy
}
