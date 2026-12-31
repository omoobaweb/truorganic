# Contact form email setup

The public contact form submits to `POST /api/contact`. The server sends enquiries to the official address, `truorganicinitiative@gmail.com`, using Resend. The Resend API key is server-side only and must never be added to a `VITE_*` variable or committed to the repository.

## Required Vercel environment variables

Add these to the TruORGANIC Vercel project for Production (and Preview/Development if those environments should send test enquiries):

- `RESEND_API_KEY`: API key created in the Resend account.
- `CONTACT_FROM_EMAIL`: a sender address on a domain verified in Resend, for example `website@your-verified-domain.org`. Use an address/domain you control and have verified; do not copy the example literally unless it is verified.

The recipient is fixed in the server endpoint as `truorganicinitiative@gmail.com`. Customer email addresses are used as Reply-To, not as the sender.

## Activate email delivery

1. Create or sign in to a Resend account.
2. Add and verify a sending domain you control in Resend. Configure the DNS records Resend supplies.
3. Create an API key with permission to send email.
4. In Vercel → TruORGANIC project → Settings → Environment Variables, add `RESEND_API_KEY` and `CONTACT_FROM_EMAIL` as encrypted secrets for the required environments.
5. Redeploy the project so the serverless function receives the variables.
6. Submit a test enquiry and confirm it arrives at `truorganicinitiative@gmail.com`; reply should go to the visitor's email.

Until both variables are configured and the sender domain is verified, the endpoint returns a clear configuration error and the form does not claim success.

## WhatsApp alternative

The contact section also offers a direct WhatsApp link to `+2347036305205`. The form's WhatsApp button pre-fills the visitor's name, email, interest and message in a WhatsApp chat. The visitor must review and tap Send in WhatsApp; the website cannot send a WhatsApp message silently or on the visitor's behalf.

## Safeguards

The endpoint validates required fields and email format, limits input lengths, escapes HTML email content, uses a honeypot field if supplied, applies a basic per-IP rate limit per serverless instance, and never exposes the Resend API key to the browser. For higher-volume production use, add a shared rate-limit store and CAPTCHA/managed bot protection.
