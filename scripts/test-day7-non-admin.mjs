import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL

const key =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY

const email =
  process.env.CERTIFLOW_NON_ADMIN_EMAIL

const password =
  process.env.CERTIFLOW_NON_ADMIN_PASSWORD

if (!url || !key || !email || !password) {
  throw new Error(
    'Required test configuration is missing.'
  )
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

function check(label, condition) {

  if (condition) {
    passed++
    console.log(`PASS: ${label}`)
  } else {
    failed++
    console.log(`FAIL: ${label}`)
  }
}

console.log(
  '===== CERTIFLOW DAY 7 NON-ADMIN SECURITY ====='
)

try {

  const { data, error } =
    await supabase.auth.signInWithPassword({
      email,
      password,
    })

  if (error || !data.session) {
    throw new Error(
      'Temporary test user could not authenticate.'
    )
  }

  check(
    'Temporary user authenticated successfully',
    !!data.session
  )

  const adminResult =
    await supabase.rpc('is_admin')

  if (
    adminResult.error ||
    adminResult.data !== false
  ) {
    throw new Error(
      'Unable to confirm non-administrator identity. Stop testing.'
    )
  }

  check(
    'Temporary user is not an administrator',
    adminResult.data === false
  )

  const privateTables = [

    'admin_access',
    'events',
    'categories',
    'certificate_templates',
    'category_templates',
    'recipients',
    'recipient_imports',
    'certificates',
    'certificate_distributions',

  ]

  for (const table of privateTables) {

    const result =
      await supabase
        .from(table)
        .select('*')
        .limit(1)

    const permissionDenied =
      result.error?.code === '42501'

    const noVisibleRecords =
      !result.error &&
      Array.isArray(result.data) &&
      result.data.length === 0

    check(
      `Non-admin access to ${table} blocked`,
      permissionDenied || noVisibleRecords
    )

  }

  const distributionConfig =
    await supabase.functions.invoke(
      'distribute-certificate',
      {
        body: {
          action: 'config',
        },
      }
    )

  check(
    'Non-admin distribution configuration blocked',
    distributionConfig.error?.context?.status === 403
  )

  const templateStorage =
    await supabase.storage
      .from('certificate-templates')
      .list('', { limit: 1 })

  check(
    'Non-admin template storage listing blocked',
    [401, 403].includes(
      Number(templateStorage.error?.statusCode)
    ) ||
    (
      !templateStorage.error &&
      Array.isArray(templateStorage.data) &&
      templateStorage.data.length === 0
    )
  )

  const certificateStorage =
    await supabase.storage
      .from('generated-certificates')
      .list('', { limit: 1 })

  check(
    'Non-admin generated certificate listing blocked',
    [401, 403].includes(
      Number(certificateStorage.error?.statusCode)
    ) ||
    (
      !certificateStorage.error &&
      Array.isArray(certificateStorage.data) &&
      certificateStorage.data.length === 0
    )
  )

} catch (error) {

  failed++

  console.log(
    `FAIL: ${error.message}`
  )

} finally {

  const result = await supabase.auth.signOut({
    scope: 'local',
  })

  check(
    'Temporary session signed out',
    !result.error
  )

}

console.log('')
console.log('===== NON-ADMIN TEST SUMMARY =====')
console.log(`Passed: ${passed}`)
console.log(`Failed: ${failed}`)
console.log(`Total: ${passed + failed}`)

const success =
  failed === 0 && passed === 15

console.log(
  `Overall: ${success ? 'PASSED' : 'FAILED'}`
)

process.exitCode = success ? 0 : 1
