import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { isSafeRedirectUrl } from "@/lib/sanitize";
import { useVerifyOTP, useResendOTP } from "@/hooks/useAuthQuery";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import AuthSphereLogo from "@/components/common/AuthSphereLogo";
import AuthCardShell from "@/components/auth/AuthCardShell";
import { ArrowLeft, RefreshCw, KeyRound } from "lucide-react";

const otpSchema = z.object({
  otp: z
    .string()
    .length(6, "Code must be exactly 6 digits")
    .regex(/^\d+$/, "Code must contain only numbers"),
});

const VerifyOTP = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const email = searchParams.get("email");
  const sdk_request = searchParams.get("sdk_request");

  const {
    handleSubmit,
    formState: { errors },
    control,
    setValue,
  } = useForm({
    resolver: zodResolver(otpSchema),
    defaultValues: { otp: "" },
  });
  const otpValue = useWatch({ control, name: "otp" }) || "";

  const [timer, setTimer] = useState(60);
  const [isResending, setIsResending] = useState(false);
  const inputRef = useRef(null);

  const { mutate: verify, isPending: isVerifying } = useVerifyOTP();
  const { mutate: resend } = useResendOTP();

  useEffect(() => {
    if (!email) {
      toast.error("Missing verification context");
      navigate("/login");
    }
  }, [email, navigate]);

  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // Focus input automatically on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleVerify = (data) => {
    verify(
      { email, otp: data.otp, sdk_request },
      {
        onSuccess: (res) => {
          toast.success("Identity verified successfully!");
          if (res?.redirect_uri) {
            if (isSafeRedirectUrl(res.redirect_uri)) {
              window.location.href = res.redirect_uri;
            } else {
              toast.error("Invalid redirect URL blocked for security.");
              navigate("/login");
            }
          } else {
            navigate("/login");
          }
        },
        onError: (error) => {
          toast.error(error.response?.data?.message || "Verification failed");
        },
      },
    );
  };

  const handleResend = () => {
    if (timer > 0) return;

    setIsResending(true);
    resend(
      { email, sdk_request },
      {
        onSuccess: () => {
          toast.success("New 6-digit challenge code dispatched");
          setTimer(60);
        },
        onError: (error) => {
          toast.error(error.response?.data?.message || "Failed to resend code");
        },
        onSettled: () => setIsResending(false),
      },
    );
  };

  const digits = Array.from({ length: 6 }, (_, i) => otpValue[i] || "");

  return (
    <AuthCardShell
      stepNumber="02"
      stepLabel="EMAIL VERIFICATION"
      headerRight={
        <span className="text-[10px] text-muted-foreground/80 font-mono">
          6-DIGIT CODE
        </span>
      }
      topBar={
        <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>RETURN TO SIGN IN</span>
          </Link>
          <div className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>CODE SENT</span>
          </div>
        </div>
      }
      footerBar={
        <>
          <div className="flex items-center gap-1.5">
            <KeyRound className="h-3 w-3" />
            <span>SHA-256 HMAC SECURED</span>
          </div>
          <span>TLS 1.3 ENCRYPTED</span>
        </>
      }
      subFooter={
        <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground/80 px-2">
          <span>AUTHSPHERE IDENTITY</span>
          <span>CODE EXPIRES: 5 MIN</span>
        </div>
      }
    >
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="flex justify-center mb-3">
          <AuthSphereLogo className="h-7 w-auto" />
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          Verify your email
        </h1>
        <p className="text-xs text-muted-foreground">
          Enter the 6-digit verification code sent to:
        </p>
        <div className="inline-block px-2.5 py-1 rounded bg-muted border border-border font-mono text-xs text-foreground font-medium">
          {email || "developer@domain.com"}
        </div>
      </div>

      {/* OTP Form */}
      <form onSubmit={handleSubmit(handleVerify)} className="space-y-6">
        {/* Interactive Digit Cell Display */}
        <div className="space-y-2">
          <div
            className="grid grid-cols-6 gap-2 sm:gap-2.5 cursor-text"
            onClick={() => inputRef.current?.focus()}
          >
            {digits.map((digit, idx) => {
              const isCurrent = idx === otpValue.length;
              const isFilled = Boolean(digit);
              return (
                <div
                  key={idx}
                  className={`h-13 sm:h-14 rounded-lg border text-xl font-mono font-bold tabular-nums flex items-center justify-center transition-colors ${
                    isCurrent
                      ? "border-ring ring-1 ring-ring/30 bg-muted text-foreground"
                      : isFilled
                        ? "border-border bg-background text-foreground"
                        : "border-border/60 bg-muted/30 text-muted-foreground/60"
                  }`}
                >
                  {digit ? (
                    <span>{digit}</span>
                  ) : isCurrent ? (
                    <span className="w-2 h-4 bg-emerald-500 motion-safe:animate-pulse rounded-xs" />
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Hidden actual input */}
          <label htmlFor="otp" className="sr-only">
            6-digit verification code
          </label>
          <input
            ref={inputRef}
            id="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otpValue}
            aria-invalid={errors.otp ? "true" : undefined}
            aria-describedby={errors.otp ? "otp-error" : undefined}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, "").slice(0, 6);
              setValue("otp", val, { shouldValidate: !!errors.otp });
            }}
            disabled={isVerifying}
            className="sr-only"
          />

          {errors.otp && (
            <p
              id="otp-error"
              role="alert"
              aria-live="polite"
              className="font-mono text-xs text-destructive dark:text-rose-400 text-center mt-1"
            >
              {errors.otp.message}
            </p>
          )}
        </div>

        {/* Submit CTA */}
        <button
          type="submit"
          disabled={isVerifying || otpValue.length !== 6}
          className="w-full h-10 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-mono font-semibold rounded-md flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isVerifying ? <span>Verifying…</span> : <span>Verify email →</span>}
        </button>
      </form>

      {/* Resend Controls */}
      <div className="pt-2 border-t border-border text-center space-y-2">
        <p className="text-[11px] text-muted-foreground">
          Didn&apos;t get the code? Check your spam folder or request a new one:
        </p>
        <button
          type="button"
          onClick={handleResend}
          disabled={timer > 0 || isResending}
          className={`inline-flex items-center gap-1.5 text-xs font-mono font-medium transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            timer > 0
              ? "text-muted-foreground cursor-not-allowed"
              : "text-foreground hover:underline cursor-pointer"
          }`}
        >
          <RefreshCw
            className={`h-3 w-3 ${isResending ? "animate-spin" : ""}`}
          />
          <span>
            {timer > 0 ? `Send new code in ${timer}s` : "Send new code"}
          </span>
        </button>
      </div>
    </AuthCardShell>
  );
};

export default VerifyOTP;
