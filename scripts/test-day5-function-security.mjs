const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  console.error('Supabase environment configuration missing.')
  process.exit(1)
}

const endpoint =
  `${url}/functions/v1/distribute-certificate`

let passed = 0
let failed = 0

async function test(name, headers, body) {
  try {
    const result = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    })

    if ([401, 403].includes(result.status)) {
      console.log(`PASS: ${name} (${result.status})`)
      passed++
    } else {
      console.error(
        `FAIL: ${name} (${result.status})`
      )
      failed++
    }

    await result.body?.cancel()

  } catch (error) {
    console.error(`FAIL: ${name}: ${error.message}`)
    failed++
  }
}

console.log('===== DAY 5 FUNCTION SECURITY =====')

await test(
  'No authentication',
  {},
  { action: 'config' }
)

await test(
  'Publishable key without user session',
  { apikey: key },
  { action: 'config' }
)

await test(
  'Invalid authorization token',
  {
    apikey: key,
    Authorization: 'Bearer invalid-token',
  },
  { action: 'config' }
)

await test(
  'Publishable key used as user token',
  {
    apikey: key,
    Authorization: `Bearer ${key}`,
  },
  { action: 'config' }
)

await test(
  'Anonymous email sending attempt',
  { apikey: key },
  {
    action: 'send',
    confirmed: true,
    certificateId:
      '00000000-0000-4000-8000-000000000001',
    expectedRevision: 1,
    expectedEmail: 'test@example.invalid',
    expectedMode: 'simulation',
    subject: 'Unauthorized request',
    body: 'Unauthorized request',
  }
)

await test(
  'Unapproved browser origin',
  {
    apikey: key,
    Origin: 'https://untrusted.example.invalid',
  },
  { action: 'config' }
)

console.log('')
console.log('===== SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)
console.log(
  `Overall: ${failed === 0 ? 'PASSED' : 'FAILED'}`
)

if (failed !== 0) {
  process.exitCode = 1
}
