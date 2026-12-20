import { parseArgs } from 'node:util'
import { join, isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { runExpedition } from './expedition.mjs'
import { navigation } from './compass.mjs'
process.umask(0o077)
const {values} = parseArgs({options:{seed:{type:'string',default:'17'},
  feedback:{type:'string',default:'full'}, terrain:{type:'string',default:'harbor'},
  view:{type:'string',default:'full'}, search:{type:'string',default:'wide'},
  memory:{type:'string'},help:{type:'boolean',short:'h'}}})
if(values.help) {
  console.log('genesis climb [--search local|wide|adaptive] [--memory REQUEST-ID] [--feedback full|score|none] [--view full|partial|none] [--terrain harbor|plain] [--seed 17]')
  process.exit(0)
}
const home=process.env.GENESIS_LAB_HOME || join(process.env.XDG_STATE_HOME || join(homedir(),'.local/state'),'genesis-lab')
const args={...values,seed:Number(values.seed)}
if (!isAbsolute(home) || !['full','partial','none'].includes(args.view) ||
    !['harbor','plain'].includes(args.terrain) || !Number.isInteger(args.seed) || args.seed < 0 || args.seed >= 2**31)
  throw new Error('Invalid lab home or argument. See climb --help.')
const record=await runExpedition(navigation(args),{...args,home})
console.log(JSON.stringify({...record,receipt:join(home,record.requestId,'receipt.json')},null,2))
