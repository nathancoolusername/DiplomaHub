"use client";

import Link from "next/link";
import { useState, FormEvent } from "react";
import { requestPasswordReset } from "@/app/auth/actions";
import { AuthShell } from "@/components/design/AuthShell";
import { field, md, press } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    await requestPasswordReset(formData.get("email") as string);
    setSubmitted(true);
    setLoading(false);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    handleSubmit(new FormData(e.currentTarget));
  }

  return (
    <AuthShell title="Reset your password">

        {submitted ? (
          <p className="text-body-lg text-on-surface-variant">
            If an account exists for {email || "that email"}, we&apos;ve sent
            a link to reset your password. Check your inbox.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-md">
            <div>
              <label className="block text-label-lg font-semibold text-on-surface mb-1">
                Email
              </label>
              <input
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={field}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`${press} ${md} w-full cursor-pointer`}
            >
              {loading && <Spinner size={16} />}
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <Link href="/login" className="text-body-md font-semibold text-primary hover:underline">
          Back to log in
        </Link>
    </AuthShell>
  );
}
