import { withSupabase } from '@supabase/server'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { audience, handle } from './gestore.ts'

const issuer = 'https://token.actions.githubusercontent.com'
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks'))

export default {
  fetch: withSupabase({ auth: 'publishable' }, (request, context) => handle(request, {
    claims: async token => (await jwtVerify(token, keys, { issuer, audience, algorithms: ['RS256'] })).payload,
    rpc: async (name, args) => {
      const { data, error } = await context.supabaseAdmin.rpc(name, args)
      if (error) throw error
      return data
    },
  })),
}
