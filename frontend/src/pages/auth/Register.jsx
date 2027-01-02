import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import useAuthStore from "@/store/authStore";
import api from "@/api/axios";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import AuthSphereLogo from "@/components/common/AuthSphereLogo";
import ArchitectureSpecification from "@/components/common/ArchitectureSpecification";
import { Eye, EyeOff } from "lucide-react";

const registerSchema = z
  .object({
    username: z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(30, "Username must be at most 30 characters"),
    email: z
      .string()
      .min(1, "Email is required")
      .email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    terms: z.boolean().refine((val) => val === true, {
      message: "Please accept the terms to proceed",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const Register = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      terms: false,
    },
  });

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate("/dashboard");
    }
  }, [user, navigate]);

  const handleSocialLogin = (provider) => {
    const rawBackendUrl =
      import.meta.env.VITE_BACKEND_URL || "http://localhost:8000";
    const cleanBackendUrl = rawBackendUrl.replace(/\/+$/, "");
    window.location.assign(`${cleanBackendUrl}/auth/${provider}`);
  };

  const handleRegister = async (formData) => {
    const { email, username, password } = formData;

    try {
      setLoading(true);
      const { data } = await api.post("/developers/register", {
        email,
        username,
        password,
      });

      if (data.success) {
        toast.success("Registration successful! Please login.");
        navigate("/login");
      }
    } catch (error) {
      const message = error.response?.data?.message || "Registration failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-background text-foreground antialiased min-h-screen selection:bg-primary selection:text-primary-foreground transition-colors duration-300 relative isolate overflow-x-clip">
      {/* Precision Engineering Architectural Matrix Background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none -z-10 overflow-hidden bg-background">
        <div className="absolute inset-0 grid-matrix opacity-55 dark:opacity-20" />
        <div className="absolute inset-0 bg-radial from-transparent via-transparent to-neutral-300/40 dark:to-black/60" />
      </div>

      {/* Main Split-Screen Container */}
      <main className="w-full min-h-screen grid grid-cols-1 lg:grid-cols-12 text-foreground antialiased relative z-10">
        {/* ======================================================== */}
        {/* LEFT PANEL: REGISTRATION (lg: 6 cols, xl: 5 cols)         */}
        {/* ======================================================== */}
        <section
          aria-label="Registration Form Section"
          className="lg:col-span-6 xl:col-span-5 h-full flex flex-col justify-between p-6 sm:p-10 lg:px-10 lg:py-8 xl:px-12 xl:py-10 bg-card/95 backdrop-blur-sm border-r border-border shadow-xs relative z-10 overflow-y-auto"
        >
          {/* Top Bar */}
          <header className="flex items-center justify-between w-full">
            <Link
              to="/"
              className="flex items-center gap-2.5 group rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              aria-label="AuthSphere Home"
            >
              <div className="w-8 h-8 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <AuthSphereLogo className="w-8 h-8 object-contain" />
              </div>
              <span className="font-semibold text-[17px] tracking-tight text-foreground">
                AuthSphere
              </span>
            </Link>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-medium transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="transition-transform duration-150 group-hover:-translate-x-0.5">
                ←
              </span>
              <span>Back to AuthSphere</span>
            </Link>
          </header>

          {/* Registration Form Area */}
          <div className="w-full max-w-105 mx-auto my-auto py-4 sm:py-6">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-foreground tracking-tight leading-tight">
                Create your identity.
              </h1>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Set up your AuthSphere account and start building with connected
                authentication.
              </p>
            </div>

            {/* Social Auth Buttons */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <button
                type="button"
                onClick={() => handleSocialLogin("google")}
                className="flex items-center justify-center gap-2.5 h-10 px-3 bg-background hover:bg-accent text-foreground rounded-md text-xs sm:text-sm font-medium transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] border border-input cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <svg
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    fill="#EA4335"
                  />
                </svg>
                <span>Google</span>
              </button>

              <button
                type="button"
                onClick={() => handleSocialLogin("github")}
                className="flex items-center justify-center gap-2.5 h-10 px-3 bg-background hover:bg-accent text-foreground rounded-md text-xs sm:text-sm font-medium transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] border border-input cursor-pointer shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <svg
                  aria-hidden="true"
                  className="w-4 h-4 fill-current shrink-0"
                  viewBox="0 0 24 24"
                >
                  <path
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                    fillRule="evenodd"
                  />
                </svg>
                <span>GitHub</span>
              </button>
            </div>

            {/* Divider */}
            <div
              aria-hidden="true"
              className="relative flex items-center justify-center my-5"
            >
              <div className="w-full h-px bg-border" />
              <span className="absolute bg-card px-3 text-xs text-muted-foreground font-normal">
                or register with email
              </span>
            </div>

            {/* Registration Form */}
            <form
              onSubmit={handleSubmit(handleRegister)}
              className="space-y-4"
              noValidate
            >
              {/* Full Name / Username */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label
                    className="text-xs sm:text-[13px] font-medium text-foreground cursor-pointer"
                    htmlFor="fullName"
                  >
                    Username / Full name
                  </label>
                </div>
                <div className="relative">
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="username"
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={
                      errors.username ? "fullName-error" : undefined
                    }
                    {...register("username")}
                    placeholder="Your developer handle"
                    className="w-full h-10 px-3.5 bg-background text-foreground text-sm rounded-md border border-input placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring transition-colors shadow-2xs"
                  />
                </div>
                {errors.username && (
                  <p
                    id="fullName-error"
                    role="alert"
                    aria-live="polite"
                    className="font-mono text-xs text-destructive dark:text-rose-400 mt-1"
                  >
                    {errors.username.message}
                  </p>
                )}
              </div>

              {/* Email Address */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label
                    className="text-xs sm:text-[13px] font-medium text-foreground cursor-pointer"
                    htmlFor="email"
                  >
                    Email address
                  </label>
                </div>
                <div className="relative">
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "email-error" : undefined}
                    {...register("email")}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3.5 bg-background text-foreground text-sm rounded-md border border-input placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring transition-colors shadow-2xs"
                  />
                </div>
                {errors.email && (
                  <p
                    id="email-error"
                    role="alert"
                    aria-live="polite"
                    className="font-mono text-xs text-destructive dark:text-rose-400 mt-1"
                  >
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password & Confirm Password (Side-by-Side Row) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Password */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label
                      className="text-xs sm:text-[13px] font-medium text-foreground cursor-pointer"
                      htmlFor="password"
                    >
                      Password
                    </label>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={
                        errors.password ? "password-error" : undefined
                      }
                      {...register("password")}
                      placeholder="Min 6 chars"
                      className="w-full h-10 pl-3.5 pr-9 bg-background text-foreground text-sm rounded-md border border-input placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring transition-colors shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2.5 p-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer select-none rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <span
                      id="password-error"
                      role="alert"
                      aria-live="polite"
                      className="font-mono text-[11px] text-destructive dark:text-rose-400 mt-1 block"
                    >
                      {errors.password.message}
                    </span>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label
                      className="text-xs sm:text-[13px] font-medium text-foreground cursor-pointer"
                      htmlFor="confirmPassword"
                    >
                      Confirm password
                    </label>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      aria-describedby={
                        errors.confirmPassword
                          ? "confirmPassword-error"
                          : undefined
                      }
                      {...register("confirmPassword")}
                      placeholder="Repeat password"
                      className="w-full h-10 pl-3.5 pr-9 bg-background text-foreground text-sm rounded-md border border-input placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-ring transition-colors shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirmed password"
                          : "Show confirmed password"
                      }
                      className="absolute right-2.5 p-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer select-none rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <span
                      id="confirmPassword-error"
                      role="alert"
                      aria-live="polite"
                      className="font-mono text-[11px] text-destructive dark:text-rose-400 mt-1 block"
                    >
                      {errors.confirmPassword.message}
                    </span>
                  )}
                </div>
              </div>

              {/* Terms Checkbox */}
              <div className="pt-1">
                <label
                  className="flex items-start gap-2.5 cursor-pointer group"
                  htmlFor="termsAgree"
                >
                  <div className="relative flex items-center justify-center mt-0.5">
                    <input
                      id="termsAgree"
                      type="checkbox"
                      aria-invalid={Boolean(errors.terms)}
                      aria-describedby={
                        errors.terms ? "termsAgree-error" : undefined
                      }
                      {...register("terms")}
                      className="w-4 h-4 rounded-sm border border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card transition-colors cursor-pointer accent-primary"
                    />
                  </div>
                  <span className="text-xs text-muted-foreground select-none leading-relaxed">
                    I agree to the{" "}
                    <Link
                      to="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground underline hover:opacity-80"
                    >
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link
                      to="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-foreground underline hover:opacity-80"
                    >
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {errors.terms && (
                  <p
                    id="termsAgree-error"
                    role="alert"
                    aria-live="polite"
                    className="font-mono text-xs text-destructive dark:text-rose-400 mt-1"
                  >
                    {errors.terms.message}
                  </p>
                )}
              </div>

              {/* Submit CTA */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium rounded-md flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98] shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  <span>
                    {loading ? "Creating account…" : "Create account →"}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Footer */}
          <footer className="w-full text-center pt-4 sm:pt-5">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                to="/login"
                className="text-foreground font-medium underline hover:opacity-80 transition-colors"
              >
                Sign in
              </Link>
            </p>
          </footer>
        </section>

        {/* ======================================================== */}
        {/* RIGHT PANEL: ASTRODYNAMICS & CELESTIAL MECHANICS          */}
        {/* ======================================================== */}
        <section
          aria-label="Celestial Mechanics & Astrodynamics"
          className="lg:col-span-6 xl:col-span-7 hidden lg:flex flex-1 relative overflow-hidden bg-muted/20 border-l border-border"
        >
          <ArchitectureSpecification />
        </section>
      </main>
    </div>
  );
};

export default Register;
