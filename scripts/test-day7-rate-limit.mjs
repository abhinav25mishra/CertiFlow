import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY
)

const { error: loginError } = await supabase.auth.signInWithPassword({
  email: process.env.TEST_EMAIL,
  password: process.env.TEST_PASSWORD
})

assert.equal(loginError, null)

try {
  const { data: config } = await supabase.functions.invoke(
    'distribute-certificate',
    { body: { action: 'config' } }
  )

  assert.equal(config?.mode, 'simulation')
  console.log('PASS: Simulation mode active')

  const { data: cert } = await supabase
    .from('certificates')
    .select('*')
    .eq('id', 'a7301650-e85c-4771-9798-6b8c57abefea')
    .single()

  assert.equal(cert?.status, 'generated')
  assert.equal(cert?.recipient_name, 'CertiFlow Email Simulation Test')

  const { data: recipient } = await supabase
    .from('recipients')
    .select('email')
    .eq('id', cert.recipient_id)
    .single()

  assert.ok(recipient?.email)

  const history = () => supabase
    .from('certificate_distributions')
    .select('*')
    .eq('certificate_id', cert.id)
    .eq('certificate_revision', cert.revision)
    .eq('delivery_mode', 'simulation')

  const before = await history()
  assert.equal(before.error, null)
  assert.equal(before.data.length, 0)
  console.log('PASS: Fresh certificate revision')

  const body = {
    action: 'send',
    certificateId: cert.id,
    expectedRevision: cert.revision,
    expectedEmail: recipient.email.trim().toLowerCase(),
    expectedMode: 'simulation',
    subject: 'Concurrency Test',
    body: 'Simulation only. No actual email.',
    retry: false,
    confirmed: true
  }


  const startTime = Date.parse(process.env.TEST_WINDOW)

  assert.ok(Number.isFinite(startTime))

  const wait = startTime + 3000 - Date.now()

  if (wait > 0) {
    console.log('Waiting for test window...')
    await new Promise(resolve => setTimeout(resolve, wait))
  }

  assert.ok(Date.now() < startTime + 40000, 'Test window expired')

  const result = await supabase.functions.invoke(
    'distribute-certificate', { body }
  )

  assert.equal(result.error?.context?.status, 429)
  console.log('PASS: HTTP 429 returned')

  const response = await result.error.context.json()
  assert.match(response.error, /rate limit/i)
  console.log('PASS: Correct rate limit message')

  const after = await history()
  assert.equal(after.error, null)
  assert.equal(after.data.length, 0)
  console.log('PASS: No distribution created')

  console.log('Passed: 5\nFailed: 0\nOverall: PASSED')
} finally {
  await supabase.auth.signOut()
}
