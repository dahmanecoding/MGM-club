# MGM branded Supabase Auth emails

Italian HTML templates for the six existing Supabase authentication email types. In Supabase Authentication → Emails → Templates, set each corresponding subject from `subjects.json` and paste the HTML source. Keep the existing SMTP, confirmation settings, security notification switches, and allowed redirects unchanged. The `ConfirmationURL`, `NewEmail` and `Token` placeholders preserve the original Supabase workflows. A live password-reset request must still be initiated by the member to validate actual delivery and routing.
