import { withSupabase } from '@supabase/server'
import nodemailer from 'nodemailer'
import { archive } from '../contributi/archivio.ts'
import { handle } from './gestore.ts'

const env = (name: string) => {
  const value = Deno.env.get(name)
  if (!value) throw new Error('Manca il segreto ' + name)
  return value
}

export default {
  fetch: withSupabase({ auth: 'publishable' }, async (request, context) => {
    const user = env('SMTP_UTENTE')
    // Edge Functions cannot reach ports 25 and 587.
    const port = Number(Deno.env.get('SMTP_PORTA') ?? 465)
    const mail = nodemailer.createTransport({
      host: Deno.env.get('SMTP_SERVER') ?? 'smtp.gmail.com', port, secure: port === 465,
      auth: { user, pass: env('SMTP_PASSWORD') },
      connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000,
    })
    try {
      return await handle(request, {
        site: env('SITO_URL'),
        archive: () => archive({
          endpoint: env('R2_ENDPOINT'), bucket: env('R2_BUCKET'),
          accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
        }),
        rpc: async (name, args) => {
          const { data, error } = await context.supabaseAdmin.rpc(name, args)
          if (error) throw error
          return data
        },
        send: async ({ to, subject, text, attachment }) => {
          await mail.sendMail({
            from: { name: 'Cosenza3d', address: user }, to, subject, text,
            attachments: attachment ? [{ filename: 'confronto.jpg', content: attachment, contentType: 'image/jpeg' }] : [],
          })
        },
      })
    } finally {
      mail.close()
    }
  }),
}
