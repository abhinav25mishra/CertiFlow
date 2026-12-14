import { createClient } from 'npm:@supabase/supabase-js@2'

type DeliveryMode =
  | 'simulation'
  | 'test'
  | 'live'

type DistributionStatus =
  | 'sending'
  | 'accepted'
  | 'failed'
  | 'unknown'

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://abhinav25mishra.github.io',
])

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const EMAIL_PATTERN =
  /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/

const MAX_PDF_SIZE = 10 * 1024 * 1024

function validEmail(value: string): boolean {
  return (
    value.length <= 254 &&
    EMAIL_PATTERN.test(value)
  )
}

function getMode(): DeliveryMode | null {
  const value =
    Deno.env.get('CERTIFLOW_DELIVERY_MODE')
      ?? 'simulation'

  if (
    value === 'simulation' ||
    value === 'test' ||
    value === 'live'
  ) {
    return value
  }

  return null
}

function encodeBase64(bytes: Uint8Array): string {
  const chunks: string[] = []
  const chunkSize = 8192

  for (
    let index = 0;
    index < bytes.length;
    index += chunkSize
  ) {
    const chunk = bytes.subarray(
      index,
      index + chunkSize
    )

    chunks.push(
      String.fromCharCode(...chunk)
    )
  }

  return btoa(chunks.join(''))
}

function personalize(
  template: string,
  variables: Record<string, string>
): string {
  return template.replace(
    /\{\{(name|event|category)\}\}/g,
    (_match, key: string) => variables[key]
  )
}

function filename(
  name: string,
  certificateId: string
): string {
  const safeName = name
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)

  return `${safeName || 'Certificate'}-${
    certificateId.slice(0, 8)
  }.pdf`
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('origin')

  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods':
      'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  }

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    corsHeaders['Access-Control-Allow-Origin'] = origin
  }

  function respond(
    body: Record<string, unknown>,
    status = 200
  ): Response {
    return new Response(
      JSON.stringify(body),
      {
        status,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    )
  }

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return respond({
      error: 'Origin not allowed.',
    }, 403)
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    })
  }

  if (request.method !== 'POST') {
    return respond({
      error: 'Method not allowed.',
    }, 405)
  }

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey =
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!url || !anonKey || !serviceKey) {
      return respond({
        error: 'Backend configuration unavailable.',
      }, 503)
    }

    const authorization =
      request.headers.get('Authorization')

    if (!authorization?.startsWith('Bearer ')) {
      return respond({
        error: 'Authentication required.',
      }, 401)
    }

    const token = authorization.slice(7).trim()

    if (!token) {
      return respond({
        error: 'Authentication required.',
      }, 401)
    }

    const userClient = createClient(
      url,
      anonKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    )

    const { data: userData, error: authError } =
      await userClient.auth.getUser(token)

    if (authError || !userData.user) {
      return respond({
        error: 'Invalid authentication.',
      }, 401)
    }

    const { data: isAdmin, error: adminError } =
      await userClient.rpc('is_admin')

    if (adminError || isAdmin !== true) {
      return respond({
        error: 'Administrator access required.',
      }, 403)
    }

    const mode = getMode()

    if (!mode) {
      return respond({
        error: 'Invalid server delivery mode.',
      }, 503)
    }

    const requestText = await request.text()

    if (requestText.length > 30000) {
      return respond({
        error: 'Request is too large.',
      }, 413)
    }

    let input

    try {
      input = JSON.parse(requestText)
    } catch {
      return respond({
        error: 'Invalid JSON request.',
      }, 400)
    }

    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input)
    ) {
      return respond({
        error: 'Invalid request.',
      }, 400)
    }

    const { data: settings, error: settingsError } = await userClient
      .from('certiflow_settings')
      .select('sender_name')
      .eq('id', 1)
      .single()

    if (settingsError || !settings?.sender_name) {
      return respond({
        error: 'Unable to load sender settings.',
      }, 503)
    }

    const senderEmail =
      Deno.env.get('BREVO_SENDER_EMAIL') ?? ''

    const senderName = settings.sender_name

    const apiKey = Deno.env.get('BREVO_API_KEY')

    if (input.action === 'config') {
      return respond({
        mode,
        simulation: mode === 'simulation',
        maxPdfSize: MAX_PDF_SIZE,
        senderName,
        senderEmail: validEmail(senderEmail) ? senderEmail : null,
        providerConfigured: Boolean(apiKey && validEmail(senderEmail)),
        testEmail: mode === 'test'
          ? (Deno.env.get('BREVO_TEST_EMAIL') ?? '').trim().toLowerCase()
          : null,
      })
    }

    const allowedFields = new Set([
      'action',
      'certificateId',
      'expectedRevision',
      'expectedEmail',
      'expectedMode',
      'expectedSenderName',
      'expectedSenderEmail',
      'expectedTestEmail',
      'subject',
      'body',
      'retry',
      'confirmed',
    ])

    if (
      Object.keys(input).some(
        key => !allowedFields.has(key)
      )
    ) {
      return respond({
        error: 'Unexpected request fields.',
      }, 400)
    }

    if (
      input.action !== 'send' ||
      input.confirmed !== true ||
      typeof input.certificateId !== 'string' ||
      !UUID_PATTERN.test(input.certificateId) ||
      !Number.isInteger(input.expectedRevision) ||
      input.expectedRevision < 1 ||
      typeof input.expectedEmail !== 'string' ||
      typeof input.subject !== 'string' ||
      typeof input.body !== 'string' ||
      (
        input.retry !== undefined &&
        typeof input.retry !== 'boolean'
      )
    ) {
      return respond({
        error: 'Invalid distribution request.',
      }, 400)
    }

    if (input.expectedMode !== mode) {
      return respond({
        error: 'Delivery mode changed. Refresh and confirm again.',
      }, 409)
    }

    if (
      !input.subject.trim() ||
      input.subject.length > 200 ||
      /[\r\n]/.test(input.subject) ||
      !input.body.trim() ||
      input.body.length > 10000
    ) {
      return respond({
        error: 'Invalid email subject or body.',
      }, 400)
    }

    const service = createClient(
      url,
      serviceKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    )

    const { data: cert, error: certError } =
      await userClient
        .from('certificates')
        .select('*')
        .eq('id', input.certificateId)
        .maybeSingle()

    if (certError) {
      return respond({
        error: 'Unable to verify certificate.',
      }, 500)
    }

    if (!cert) {
      return respond({
        error: 'Certificate not found.',
      }, 404)
    }

    if (
      cert.status !== 'generated' ||
      !cert.file_path ||
      !cert.file_size
    ) {
      return respond({
        error: 'Certificate has not been generated.',
      }, 409)
    }

    if (cert.revision !== input.expectedRevision) {
      return respond({
        error: 'Certificate revision changed. Refresh first.',
      }, 409)
    }

    if (cert.file_size > MAX_PDF_SIZE) {
      return respond({
        error: 'PDF exceeds the email attachment limit.',
      }, 413)
    }

    const [
      recipientResult,
      eventResult,
      categoryResult,
      assignmentResult,
    ] = await Promise.all([
      userClient
        .from('recipients')
        .select('*')
        .eq('id', cert.recipient_id)
        .single(),

      userClient
        .from('events')
        .select('*')
        .eq('id', cert.event_id)
        .single(),

      userClient
        .from('categories')
        .select('*')
        .eq('id', cert.category_id)
        .single(),

      userClient
        .from('category_templates')
        .select('*')
        .eq('category_id', cert.category_id)
        .maybeSingle(),
    ])

    const recipient = recipientResult.data
    const event = eventResult.data
    const category = categoryResult.data
    const assignment = assignmentResult.data

    if (
      recipientResult.error ||
      eventResult.error ||
      categoryResult.error ||
      assignmentResult.error ||
      !recipient ||
      !event ||
      !category
    ) {
      return respond({
        error: 'Unable to verify certificate relationships.',
      }, 409)
    }

    if (event.status === 'archived') {
      return respond({
        error: 'Archived events cannot be distributed.',
      }, 409)
    }

    if (
      recipient.event_id !== cert.event_id ||
      recipient.category_id !== cert.category_id ||
      category.event_id !== cert.event_id ||
      recipient.full_name !== cert.recipient_name ||
      category.name !== cert.category_name ||
      assignment?.template_id !== cert.template_id
    ) {
      return respond({
        error: 'Certificate information is outdated. Regenerate first.',
      }, 409)
    }

    const recipientEmail =
      String(recipient.email ?? '')
        .trim()
        .toLowerCase()

    if (!validEmail(recipientEmail)) {
      return respond({
        error: 'Recipient has no valid email address.',
      }, 409)
    }

    if (
      recipientEmail !==
      input.expectedEmail.trim().toLowerCase()
    ) {
      return respond({
        error: 'Recipient email changed. Refresh first.',
      }, 409)
    }

    if (
      mode !== 'simulation' &&
      (
        input.expectedSenderName !== senderName ||
        input.expectedSenderEmail !== senderEmail
      )
    ) {
      return respond({
        error: 'Sender settings changed. Refresh and review again.',
      }, 409)
    }

    let destination = recipientEmail

    if (mode === 'test') {
      destination =
        (Deno.env.get('BREVO_TEST_EMAIL') ?? '')
          .trim()
          .toLowerCase()

      if (!validEmail(destination)) {
        return respond({
          error: 'Test email address is not configured.',
        }, 503)
      }
    }



    if (
      mode !== 'simulation' &&
      (!apiKey || !validEmail(senderEmail))
    ) {
      return respond({
        error: 'Email provider is not configured.',
      }, 503)
    }

    if (
      mode === 'test' &&
      input.expectedTestEmail !== destination
    ) {
      return respond({
        error: 'Test destination changed. Refresh and review again.',
      }, 409)
    }

    const variables = {
      name: cert.recipient_name,
      event: event.name,
      category: category.name,
    }

    const subject = personalize(
      input.subject,
      variables
    )

    const body = personalize(
      input.body,
      variables
    )

    if (
      subject.length > 200 ||
      /[\r\n]/.test(subject) ||
      !subject.trim() ||
      body.length > 10000 ||
      !body.trim()
    ) {
      return respond({
        error: 'Personalized message exceeds allowed limits.',
      }, 400)
    }

    const findExisting = async () => {
      return await service
        .from('certificate_distributions')
        .select('*')
        .eq('certificate_id', cert.id)
        .eq('certificate_revision', cert.revision)
        .eq('recipient_email', destination)
        .eq('delivery_mode', mode)
        .maybeSingle()
    }

    const existingResult = await findExisting()

    if (existingResult.error) {
      return respond({
        error: 'Unable to verify distribution history.',
      }, 500)
    }

    const existing = existingResult.data

    if (
      existing &&
      existing.status === 'accepted'
    ) {
      return respond({
        status: 'skipped',
        mode,
        distributionId: existing.id,
        message: 'Certificate already processed in this mode.',
      })
    }

    if (
      existing &&
      (
        existing.status === 'sending' ||
        existing.status === 'unknown'
      )
    ) {
      return respond({
        error: 'Previous request is unresolved. Do not resend.',
      }, 409)
    }

    if (existing?.status === 'failed') {
      if (input.retry !== true) {
        return respond({
          error: 'Explicit retry confirmation required.',
        }, 409)
      }

      if (
        existing.attempt_count >= 10 ||
        existing.email_subject !== subject ||
        existing.email_body !== body ||
        existing.certificate_file_path !== cert.file_path
      ) {
        return respond({
          error: 'Retry limit or original message mismatch.',
        }, 409)
      }
    }

    const { data: blob, error: storageError } =
      await userClient.storage
        .from('generated-certificates')
        .download(cert.file_path)

    if (storageError || !blob) {
      return respond({
        error: 'Unable to retrieve certificate PDF.',
      }, 409)
    }

    if (
      blob.size !== cert.file_size ||
      blob.size > MAX_PDF_SIZE
    ) {
      return respond({
        error: 'Certificate file size mismatch.',
      }, 409)
    }

    const bytes = new Uint8Array(
      await blob.arrayBuffer()
    )

    const pdfHeader = new TextDecoder().decode(
      bytes.subarray(0, 5)
    )

    if (pdfHeader !== '%PDF-') {
      return respond({
        error: 'Invalid certificate PDF.',
      }, 409)
    }

    const attachment = {
      name: filename(
        cert.recipient_name,
        cert.id
      ),
      content: encodeBase64(bytes),
    }

    let distribution: {
      id: string
      attempt_count: number
    }

    if (existing?.status === 'failed') {
      const result = await service
        .from('certificate_distributions')
        .update({
          status: 'sending',
          error_message: null,
          attempt_count: existing.attempt_count + 1,
        })
        .eq('id', existing.id)
        .eq('status', 'failed')
        .eq('attempt_count', existing.attempt_count)
        .select('*')
        .maybeSingle()

      if (result.error?.message === 'CERTIFLOW_DAILY_QUOTA_EXCEEDED') {
        return respond({
          error: 'Daily email quota reached. Try again tomorrow (UTC).',
        }, 429)
      }

      if (result.error?.message === 'CERTIFLOW_RATE_LIMIT_EXCEEDED') {
        return respond({
          error: 'Email rate limit reached. Wait one minute before retrying.',
        }, 429)
      }

      if (result.error || !result.data) {
        return respond({
          error: 'Retry request could not be reserved.',
        }, 409)
      }

      distribution = result.data

    } else {
      const result = await service
        .from('certificate_distributions')
        .insert({
          certificate_id: cert.id,
          event_id: cert.event_id,
          recipient_id: cert.recipient_id,
          certificate_revision: cert.revision,
          certificate_file_path: cert.file_path,
          recipient_name: cert.recipient_name,
          recipient_email: destination,
          email_subject: subject,
          email_body: body,
          delivery_mode: mode,
          is_test: mode !== 'live',
          status: 'sending',
        })
        .select('*')
        .single()

      if (result.error?.message === 'CERTIFLOW_DAILY_QUOTA_EXCEEDED') {
        return respond({
          error: 'Daily email quota reached. Try again tomorrow (UTC).',
        }, 429)
      }

      if (result.error?.message === 'CERTIFLOW_RATE_LIMIT_EXCEEDED') {
        return respond({
          error: 'Email rate limit reached. Wait one minute before retrying.',
        }, 429)
      }

      if (result.error || !result.data) {
        return respond({
          error: 'Distribution reservation failed. Refresh history.',
        }, 409)
      }

      distribution = result.data
    }

    async function finish(
      status: DistributionStatus,
      messageId: string | null,
      errorMessage: string | null
    ): Promise<boolean> {
      const result = await service
        .from('certificate_distributions')
        .update({
          status,
          provider_message_id: messageId,
          error_message: errorMessage,
          accepted_at:
            status === 'accepted'
              ? new Date().toISOString()
              : null,
        })
        .eq('id', distribution.id)
        .eq('status', 'sending')
        .eq('attempt_count', distribution.attempt_count)
        .select('id')
        .maybeSingle()

      return !result.error && !!result.data
    }

    if (mode === 'simulation') {
      const saved = await finish(
        'accepted',
        `simulation-${distribution.id}`,
        null
      )

      if (!saved) {
        return respond({
          error: 'Simulation result could not be recorded.',
        }, 500)
      }

      return respond({
        status: 'simulated',
        mode,
        distributionId: distribution.id,
        attachmentName: attachment.name,
        attachmentSize: bytes.length,
        message: 'Simulation successful. No email was sent.',
      })
    }

    let providerResponse: Response

    try {
      providerResponse = await fetch(
        'https://api.brevo.com/v3/smtp/email',
        {
          method: 'POST',
          headers: {
            'api-key': apiKey!,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(25000),
          body: JSON.stringify({
            sender: {
              name: senderName,
              email: senderEmail,
            },
            replyTo: {
              name: senderName,
              email: senderEmail,
            },
            to: [
              {
                name: cert.recipient_name,
                email: destination,
              },
            ],
            subject,
            textContent: body,
            attachment: [attachment],
            tags: [
              'certiflow',
              mode,
              distribution.id,
            ],
          }),
        }
      )
    } catch {
      const saved = await finish(
        'unknown',
        null,
        'Provider response unavailable. Acceptance is uncertain.'
      )

      return respond({
        status: 'unknown',
        mode,
        distributionId: distribution.id,
        recorded: saved,
        message: 'Do not resend until provider history is checked.',
      }, 502)
    }

    if (!providerResponse.ok) {
      const confirmedRejection = [
        400, 401, 402, 403, 404, 413, 422, 429,
      ].includes(providerResponse.status)

      const status = confirmedRejection
        ? 'failed'
        : 'unknown'

      const saved = await finish(
        status,
        null,
        `Email provider returned HTTP ${
          providerResponse.status
        }.`
      )

      return respond({
        status: saved ? status : 'unknown',
        mode,
        distributionId: distribution.id,
        message: saved
          ? 'Email provider did not confirm acceptance.'
          : 'Distribution result could not be recorded.',
      }, 502)
    }

    let providerData

    try {
      providerData = await providerResponse.json()
    } catch {
      providerData = null
    }

    if (
      typeof providerData?.messageId !== 'string' ||
      !providerData.messageId.trim()
    ) {
      await finish(
        'unknown',
        null,
        'Provider response did not include a message ID.'
      )

      return respond({
        status: 'unknown',
        mode,
        distributionId: distribution.id,
        message: 'Acceptance could not be confirmed.',
      }, 502)
    }

    const saved = await finish(
      'accepted',
      providerData.messageId,
      null
    )

    if (!saved) {
      return respond({
        status: 'unknown',
        mode,
        distributionId: distribution.id,
        message: 'Provider accepted the email but history update failed. Do not resend.',
      }, 502)
    }

    return respond({
      status: 'accepted',
      mode,
      distributionId: distribution.id,
      message: 'Email accepted by Brevo.',
    })

  } catch {
    return respond({
      error: 'Unexpected distribution error. Check history before retrying.',
    }, 500)
  }
})
