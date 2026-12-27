import { withSupabase } from '@supabase/server'
import { archive } from './archivio.ts'
import { handle } from './gestore.ts'
import { senderKey } from './mittente.ts'

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Manca il segreto ' + name)
  return value
}
const secretKey = JSON.parse(env('SUPABASE_SECRET_KEYS')).default

export default {
  fetch: withSupabase({ auth: ['user', 'publishable'] }, async (request, context) => {
    return handle(request, {
      user: context.userClaims?.id ?? null,
      sender: await senderKey(request.headers.get('cf-connecting-ip'), secretKey),
      archive: () => archive({
        endpoint: env('R2_ENDPOINT'), bucket: env('R2_BUCKET'),
        accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
      }),
      rpc: async (name, args) => {
        const { data, error } = await context.supabaseAdmin.rpc(name, args)
        if (error) throw error
        return data
      },
    })
  }),
}
