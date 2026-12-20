import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { once } from 'node:events'

// Braid profiles accept HTTP tools. Keep the referee in this process, away
// from the character. Each request gets a stateless SDK transport.
export async function openShop({ packageFile, tools, apply, port = 0 }) {
  const require = createRequire(packageFile)
  const { Server } = require('@modelcontextprotocol/sdk/server/index.js')
  const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js')
  const { CallToolRequestSchema, ListToolsRequestSchema } = require('@modelcontextprotocol/sdk/types.js')
  const host = '127.0.0.1'
  const http = createServer({ maxHeaderSize:8192, requestTimeout:10000 }, async (req, res) => {
    if (req.headers.origin || req.headers.host !== host + ':' + http.address().port || req.url !== '/mcp') {
      res.writeHead(403).end()
      return
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow:'POST' }).end()
      return
    }
    const server = new Server({ name:'genesis', version:'1.0.0' }, { capabilities:{ tools:{} } })
    server.setRequestHandler(ListToolsRequestSchema, async () => ({tools}))
    server.setRequestHandler(CallToolRequestSchema, async ({params}) => {
      try {
        if (!tools.some(t => t.name === params.name)) throw new Error('Unknown action.')
        const text = apply(params.name, params.arguments || {})
        return { content:[{type:'text',text}] }
      } catch (err) {
        return { isError:true, content:[{type:'text',text:err.message}] }
      }
    })
    const transport = new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true})
    res.once('close', () => { void server.close() })
    try {
      await server.connect(transport)
      await transport.handleRequest(req, res)
    } catch {
      if (!res.headersSent) res.writeHead(400)
      res.end()
    }
  })
  http.listen(port, host)
  await once(http, 'listening')
  return {url:'http://' + host + ':' + http.address().port + '/mcp', close:() => http.close()}
}
