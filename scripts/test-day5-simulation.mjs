import { createClient } from '@supabase/supabase-js'
import { createInterface } from 'node:readline/promises'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  console.error('Supabase configuration missing.')
  process.exit(1)
}

const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
})

const adminEmail = await rl.question(
  'Administrator email: '
)

const certificateId = await rl.question(
  'Dummy certificate ID: '
)

rl.close()

const adminPassword =
  process.env.CERTIFLOW_TEST_PASSWORD

if (!adminPassword) {
  console.error('Temporary test password missing.')
  process.exit(1)
}

const supabase = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})

let passed = 0
let failed = 0

function check(name, condition) {
  if (condition) {
    console.log(`PASS: ${name}`)
    passed++
  } else {
    console.error(`FAIL: ${name}`)
    failed++
  }
}

try {
  const login = await supabase.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  })

  delete process.env.CERTIFLOW_TEST_PASSWORD

  if (login.error || !login.data.session) {
    throw new Error('Administrator authentication failed.')
  }

  check('Administrator authentication', true)

  const { data: admin, error: adminError } =
    await supabase.rpc('is_admin')

  check(
    'Administrator authorization',
    !adminError && admin === true
  )

  if (adminError || admin !== true) {
    throw new Error('Administrator authorization failed.')
  }

  const config = await supabase.functions.invoke(
    'distribute-certificate',
    {
      body: { action: 'config' },
    }
  )

  check(
    'Server simulation mode enabled',
    !config.error &&
    config.data?.mode === 'simulation'
  )

  if (
    config.error ||
    config.data?.mode !== 'simulation'
  ) {
    throw new Error('Simulation mode is not enabled.')
  }

  const { data: certificate, error: certError } =
    await supabase
      .from('certificates')
      .select('*')
      .eq('id', certificateId.trim())
      .single()

  check(
    'Generated dummy certificate exists',
    !certError &&
    certificate?.status === 'generated' &&
    certificate?.recipient_name ===
      'CertiFlow Email Simulation Test'
  )

  if (
    certError ||
    certificate?.status !== 'generated' ||
    certificate?.recipient_name !==
      'CertiFlow Email Simulation Test'
  ) {
    throw new Error('Use only the designated dummy certificate.')
  }

  const { data: recipient, error: recipientError } =
    await supabase
      .from('recipients')
      .select('email')
      .eq('id', certificate.recipient_id)
      .single()

  if (recipientError || !recipient?.email) {
    throw new Error('Dummy recipient email missing.')
  }

  const request = {
    action: 'send',
    certificateId: certificate.id,
    expectedRevision: certificate.revision,
    expectedEmail: recipient.email,
    expectedMode: 'simulation',
    confirmed: true,
    subject: 'Certificate for {{event}}',
    body: 'Dear {{name}},\n\nYour {{category}} certificate is attached.\n\nRegards,\nCertiFlow',
    retry: false,
  }

  const incorrectMode = await supabase.functions.invoke(
    'distribute-certificate',
    {
      body: {
        ...request,
        expectedMode: 'live',
      },
    }
  )

  check(
    'Incorrect delivery mode rejected',
    incorrectMode.error?.context?.status === 409
  )

  const incorrectRevision =
    await supabase.functions.invoke(
      'distribute-certificate',
      {
        body: {
          ...request,
          expectedRevision:
            certificate.revision + 1,
        },
      }
    )

  check(
    'Incorrect certificate revision rejected',
    incorrectRevision.error?.context?.status === 409
  )

  const incorrectEmail =
    await supabase.functions.invoke(
      'distribute-certificate',
      {
        body: {
          ...request,
          expectedEmail:
            'incorrect@example.invalid',
        },
      }
    )

  check(
    'Changed recipient email rejected',
    incorrectEmail.error?.context?.status === 409
  )

  const unconfirmed =
    await supabase.functions.invoke(
      'distribute-certificate',
      {
        body: {
          ...request,
          confirmed: false,
        },
      }
    )

  check(
    'Unconfirmed sending rejected',
    unconfirmed.error?.context?.status === 400
  )

  const simulation =
    await supabase.functions.invoke(
      'distribute-certificate',
      { body: request }
    )

  const simulationPassed =
    !simulation.error &&
    simulation.data?.status === 'simulated' &&
    simulation.data?.mode === 'simulation'

  check(
    'Certificate email simulation successful',
    simulationPassed
  )

  if (!simulationPassed) {
    const context = simulation.error?.context

    if (context instanceof Response) {
      console.error(
        await context.clone().text()
      )
    }

    throw new Error(
      'Simulation requires a fresh dummy certificate revision.'
    )
  }

  check(
    'PDF attachment prepared',
    simulation.data.attachmentSize ===
      certificate.file_size &&
    simulation.data.attachmentName.endsWith('.pdf')
  )

  const history = await supabase
    .from('certificate_distributions')
    .select('*')
    .eq('id', simulation.data.distributionId)
    .single()

  check(
    'Simulation history recorded',
    !history.error &&
    history.data?.delivery_mode === 'simulation' &&
    history.data?.status === 'accepted' &&
    history.data?.is_test === true &&
    history.data?.provider_message_id
      ?.startsWith('simulation-')
  )

  check(
    'Personalized email subject and body',
    !history.error &&
    history.data.email_body.includes(
      certificate.recipient_name
    ) &&
    !history.data.email_subject.includes('{{event}}') &&
    !history.data.email_body.includes('{{name}}') &&
    !history.data.email_body.includes('{{category}}')
  )

  const duplicate =
    await supabase.functions.invoke(
      'distribute-certificate',
      { body: request }
    )

  check(
    'Duplicate simulation prevented',
    !duplicate.error &&
    duplicate.data?.status === 'skipped'
  )

  const count = await supabase
    .from('certificate_distributions')
    .select('id', {
      count: 'exact',
      head: true,
    })
    .eq('certificate_id', certificate.id)
    .eq('certificate_revision', certificate.revision)
    .eq('delivery_mode', 'simulation')
    .eq(
      'recipient_email',
      recipient.email.trim().toLowerCase()
    )

  check(
    'Exactly one simulation record',
    !count.error && count.count === 1
  )

} catch (error) {
  failed++
  console.error('Test execution stopped:', error.message)

} finally {
  delete process.env.CERTIFLOW_TEST_PASSWORD

  await supabase.auth.signOut({
    scope: 'local',
  }).catch(() => {})
}

console.log('')
console.log('===== SIMULATION TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(
  `Overall: ${
    failed === 0 && passed === 14
      ? 'PASSED'
      : 'FAILED'
  }`
)

if (failed !== 0 || passed !== 14) {
  process.exitCode = 1
}
