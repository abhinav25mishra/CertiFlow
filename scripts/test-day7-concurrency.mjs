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

  const results = await Promise.all([
    supabase.functions.invoke('distribute-certificate', { body }),
    supabase.functions.invoke('distribute-certificate', { body })
  ])

  assert.equal(
    results.filter(r => r.data?.status === 'simulated').length,
    1
  )
  console.log('PASS: Exactly one successful simulation')

  const after = await history()
  assert.equal(after.error, null)
  assert.equal(after.data.length, 1)
  console.log('PASS: No duplicate distribution records')

  assert.equal(after.data[0].attempt_count, 1)
  console.log('PASS: No duplicate attempts')

  console.log('\nPassed: 5\nFailed: 0\nOverall: PASSED')
} finally {
  await supabase.auth.signOut()
}
