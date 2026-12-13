// components/login/LoginForm.tsx
"use client";

import Link from "next/link";
import { useState, FormEvent } from "react";
import { signIn } from "@/app/auth/actions";
import { GoogleButton, OrEmail } from "@/components/auth/GoogleButton";
import { Eye, EyeOff } from "lucide-react";
import { AuthShell, Field } from "@/components/design/AuthShell";
import { field, md, press } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";

export default function LoginForm({ next }: { next?: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState("password");
  const handleToggle = () => setType((t) => (t === "password" ? "text" : "password"));

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    if (next) formData.set("next", next);
    const result = await signIn(formData);
    if (!result.success) {
      setError(result.error);
      setLoading(false);
      return;
    }
    // Full page load, not router.push: the proxy must see the new session
    // cookie, and the router cache still holds the signed-out pages.
    window.location.assign(result.data.next);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    handleSubmit(new FormData(e.currentTarget));
  }

  return (
    <AuthShell title="Welcome back" sub="Log in to your Hub, your practice and your streak.">
      <GoogleButton next={next} />
      <OrEmail />

      <form onSubmit={onSubmit} className="flex flex-col gap-md">
        <Field label="Email" htmlFor="login-email">
          <input id="login-email" name="email" type="email" autoComplete="email" required className={field} />
        </Field>
        <Field
          label="Password"
          htmlFor="login-password"
          hint={
            <Link href="/forgot-password" className="self-start text-label-md font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          }
        >
          <div className="relative">
            <input id="login-password" name="password" type={type} autoComplete="current-password" required className={`${field} pr-11`} />
            <button
              type="button"
              onClick={handleToggle}
              aria-label={type === "password" ? "Show password" : "Hide password"}
              className="absolute right-1 top-1/2 -translate-y-1/2 p-2 rounded-md text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              {type === "password" ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
          </div>
        </Field>

        {error && (
          <p role="alert" className="text-label-md text-error">
            {error}
          </p>
        )}

        <button type="submit" disabled={loading} className={`${press} ${md} w-full cursor-pointer`}>
          {loading && <Spinner size={16} />}
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="text-body-md text-on-surface-variant border-t border-outline-variant pt-md">
        New here?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-semibold text-primary hover:underline">
          Create a free account
        </Link>
      </p>
    </AuthShell>
  );
}
