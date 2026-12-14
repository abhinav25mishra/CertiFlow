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

  assert.equal(config?.mode, 'test')
  assert.equal(config.providerConfigured, true)
  assert.equal(
    config.testEmail,
    process.env.TEST_DESTINATION.trim().toLowerCase()
  )
  console.log('PASS: Test inbox verified')

  console.log('PASS: Test mode active')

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
    .eq('delivery_mode', 'test')

  const before = await history()
  assert.equal(before.error, null)
  assert.equal(before.data.length, 0)
  console.log('PASS: Fresh certificate revision')

  const body = {
    action: 'send',
    certificateId: cert.id,
    expectedRevision: cert.revision,
    expectedEmail: recipient.email.trim().toLowerCase(),
    expectedMode: 'test',
    expectedSenderName: config.senderName,
    expectedSenderEmail: config.senderEmail,
    expectedTestEmail: config.testEmail,
    subject: 'CertiFlow Email Delivery Test',
    body: 'This is a controlled CertiFlow email delivery test. Please find the certificate attached.',
    retry: false,
    confirmed: true
  }


  const result = await supabase.functions.invoke(
    'distribute-certificate', { body }
  )

  if (result.error) {
    console.log('HTTP status:', result.error.context?.status)
    if (result.error.context instanceof Response) {
      console.log(await result.error.context.json())
    }
    throw new Error('Email test failed. Check distribution history.')
  }

  assert.equal(result.data?.status, 'accepted')
  assert.equal(result.data?.mode, 'test')
  console.log('PASS: Email accepted by Brevo')

  const after = await history()
  assert.equal(after.error, null)
  assert.equal(after.data.length, 1)
  assert.equal(after.data[0].status, 'accepted')
  console.log('PASS: Distribution history recorded')

  assert.equal(
    after.data[0].recipient_email,
    process.env.TEST_DESTINATION.trim().toLowerCase()
  )
  console.log('PASS: Correct test destination')

  console.log('Overall: PASSED')
} finally {
  await supabase.auth.signOut()
}
