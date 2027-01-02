import React from "react";
import DocsCodeBlock from "../DocsCodeBlock";

const LocalAuth = () => {
  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Local Credential Authentication
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          Email and password registration, Bcrypt password hashing with
          HaveIBeenPwned checks, and 6-digit email verification.
        </p>
      </div>

      <div className="space-y-8">
        {/* Registration */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Registering a New User
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Call <code>register()</code> with the user&apos;s credentials. When
            email verification is required, the account stays{" "}
            <code>PENDING</code> and a 6-digit verification code is sent by
            email.
          </p>
          <DocsCodeBlock
            id="local-register"
            code={`import AuthSphere from '@authsphere/sdk';

try {
  const result = await AuthSphere.register({
    email: 'developer@example.com',
    password: 'CorrectHorseBatteryStaple123!',
    username: 'alice_dev',
  });

  // Prompt the user to enter the 6-digit code sent to their email
  console.log('Registration initiated. User ID:', result.user.id);
} catch (error) {
  console.error('Registration failed:', error.message);
}`}
            language="javascript"
          />
        </section>

        {/* Verifying the OTP Code */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Verifying the 6-Digit Email Code
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Verify the code with <code>verifyOTP()</code>. Once confirmed, the
            account becomes <code>ACTIVE</code> and session tokens are issued:
          </p>
          <DocsCodeBlock
            id="local-verify-otp"
            code={`try {
  const { user, tokens } = await AuthSphere.verifyOTP({
    email: 'developer@example.com',
    otp: '482910',
  });

  console.log('User verified successfully:', user.email);
  console.log('Access Token:', tokens.accessToken);
} catch (error) {
  // Handle invalid or expired code
  console.error('Invalid OTP:', error.message);
}`}
            language="javascript"
          />
        </section>

        {/* Logging in */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Signing In Existing Users
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Pass the email and password to <code>loginLocal()</code>. If the
            user hasn&apos;t verified their email yet, the error includes{" "}
            <code>sdk_request</code> so you can redirect to verification:
          </p>
          <DocsCodeBlock
            id="local-login"
            code={`try {
  const { user, tokens } = await AuthSphere.loginLocal({
    email: 'developer@example.com',
    password: 'CorrectHorseBatteryStaple123!',
  });

  window.location.href = '/dashboard';
} catch (error) {
  if (error.code === 'EMAIL_NOT_VERIFIED') {
    // Route user to your OTP verification page
    window.location.href = \`/verify?email=\${encodeURIComponent(email)}&sdk_request=\${error.sdk_request}\`;
    return;
  }
  alert('Login failed: ' + error.message);
}`}
            language="javascript"
          />
        </section>
      </div>
    </article>
  );
};

export default LocalAuth;
