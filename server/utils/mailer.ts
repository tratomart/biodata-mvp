import nodemailer from 'nodemailer'

export interface SendOtpResult {
  deliveredVia: 'smtp' | 'demo'
  demoCode?: string
}

export async function sendOtpEmail(email: string, code: string): Promise<SendOtpResult> {
  const config = useRuntimeConfig()
  const smtpHost = String(config.smtpHost || '').trim()

  if (!smtpHost) {
    console.info(`[ShaadiPaper OTP - Demo Mode] Email: ${email} | Code: ${code}`)
    return {
      deliveredVia: 'demo',
      demoCode: code
    }
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: Number(config.smtpPort || 587),
    secure: Number(config.smtpPort) === 465,
    auth:
      config.smtpUser && config.smtpPass
        ? {
            user: String(config.smtpUser),
            pass: String(config.smtpPass)
          }
        : undefined
  })

  await transporter.sendMail({
    from: String(config.smtpFrom || 'ShaadiPaper <no-reply@shaadipaper.com>'),
    to: email,
    subject: `${code} is your ShaadiPaper verification code`,
    text: `Your ShaadiPaper 6-digit verification code is ${code}. It expires in 10 minutes.\n\nIf you did not request this, you can safely ignore this email.\nhttps://shaadipaper.com`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 460px; margin: 0 auto; padding: 24px; background: #FAF8F4; border-radius: 16px;">
        <h2 style="color: #0F5C5C; margin-top: 0;">ShaadiPaper Verification</h2>
        <p style="color: #3B4240; font-size: 15px;">Enter this 6-digit code to verify your email address on <strong>shaadipaper.com</strong>:</p>
        <div style="background: #FFFFFF; border: 1px solid #D9D5CA; border-radius: 12px; padding: 18px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #1B1E1D;">
          ${code}
        </div>
        <p style="color: #6B7370; font-size: 13px; margin-top: 16px;">This code expires in 10 minutes. Your email is used only to confirm it is really you.</p>
      </div>
    `
  })

  return { deliveredVia: 'smtp' }
}
