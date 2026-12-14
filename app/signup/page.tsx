// app/signup/page.tsx
"use client";
import { use, useEffect, useState, FormEvent } from "react";
import { createClient } from "@/app/lib/supabase/client";
import { signUp } from "../auth/actions";
import { Eye, EyeOff } from "lucide-react";
import { AuthShell, Field } from "@/components/design/AuthShell";
import { field, md, press } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";
import { isSafeNext } from "@/app/lib/isSafeNext";
import { GoogleButton, OrEmail } from "@/components/auth/GoogleButton";

export default function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string; invited?: string; i?: string; amb?: string; code_error?: string; year?: string }> }) {
  // Where to go after signing up (a shared code link keeps its code this way).
  const params = use(searchParams);
  const next = isSafeNext(params.next);
  // Came through a friend's invite link (/invite/<code>).
  const invited = params.invited === "1";
  // From an ambassador's link (/a/<code>). No name in the URL: anyone could write one.
  const ambassador = params.amb === "1";
  // A friend's invite code: filled in from their link (?i=), or typed in.
  const [inviteCode, setInviteCode] = useState(params.i?.slice(0, 40) ?? "");
  const [showCode, setShowCode] = useState(!!params.i);
  const [error, setError] = useState<string | null>(null);
  // Back from "Continue with Google" with a code that doesn't exist (signInWithGoogle).
  const [codeError, setCodeError] = useState(params.code_error === "1");
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState("password");
  // A Deadline guest signing up keeps their games: say so, and start from their guest name.
  const [guestName, setGuestName] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    createClient().auth.getSession().then(({ data: { session } }) => {
      if (!cancelled && session?.user.is_anonymous) setGuestName(String(session.user.user_metadata?.display_name ?? ""));
    });
    return () => { cancelled = true; };
  }, []);
  const handleToggle = () => setType((t) => (t === "password" ? "text" : "password"));

  async function handleSubmit(formData: FormData) {
    setError(null);

    const password = formData.get("password") as string;
    const confirm = formData.get("confirm_password") as string;
    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }

    setLoading(true);
    const result = await signUp(formData);
    if (result && !result.success) {
      setError(result.error);
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    handleSubmit(new FormData(e.currentTarget));
  }

  return (
    <AuthShell title="Create your free account" sub="Practice, your Hub and the library, free. Takes a minute.">
      {ambassador && guestName === null && (
        <p className="rounded-lg border-l-2 border-pen bg-surface-container-low px-md py-sm text-body-md text-on-surface">
          A DiplomaHub ambassador invited you. Sign up with their code below and you get an extra IA, EE or TOK review.
        </p>
      )}
      {invited && !ambassador && guestName === null && (
        <p className="rounded-lg border-l-2 border-pen bg-surface-container-low px-md py-sm text-body-md text-on-surface">A friend invited you. Sign up and your first IA, EE or TOK review is free.</p>
      )}
      {guestName !== null && (
        <p className="rounded-lg border-l-2 border-pen bg-surface-container-low px-md py-sm text-body-md text-on-surface">You&apos;ve been playing Deadline as a guest. Sign up here and your games and wins come with you.</p>
      )}

      {showCode ? (
        <Field
          label={
            <>
              Invite or ambassador code <span className="font-normal text-on-surface-variant">(optional)</span>
            </>
          }
          htmlFor="invite_code"
          hint={
            <>
              {codeError && (
                <p id="invite_code_error" role="alert" className="text-label-md text-error">
                  That code doesn&apos;t exist. Check it with whoever gave it to you, or leave it empty.
                </p>
              )}
              <p className="text-label-md text-on-surface-variant">A friend&apos;s code gets them a free coursework review; an ambassador&apos;s code gets you an extra one.</p>
            </>
          }
        >
          <input
            id="invite_code"
            value={inviteCode}
            onChange={(e) => {
              setInviteCode(e.target.value);
              setCodeError(false);
            }}
            aria-invalid={codeError || undefined}
            aria-describedby={codeError ? "invite_code_error" : undefined}
            maxLength={40}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="e.g. K7QM2XPA or SARAH"
            className={`${field} uppercase tracking-wider`}
          />
        </Field>
      ) : (
        <button type="button" onClick={() => setShowCode(true)} className="self-start text-label-md font-semibold text-primary hover:underline cursor-pointer">
          Got an invite or ambassador code?
        </button>
      )}

      {/* Google makes a new account, so a Deadline guest (whose games carry over by email sign-up) doesn't get it. */}
      {guestName === null && (
        <>
          <GoogleButton next={next} inviteCode={inviteCode.trim() || undefined} />
          <OrEmail />
        </>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-md">
        {next && <input type="hidden" name="next" value={next} />}
        <input type="hidden" name="invite_code" value={inviteCode} />
        <Field label="Display name" htmlFor="su-name">
          <input id="su-name" key={guestName ?? "new"} name="display_name" required autoComplete="nickname" defaultValue={guestName ?? undefined} className={field} />
        </Field>
        <Field label="Email" htmlFor="su-email">
          <input id="su-email" name="email" type="email" required autoComplete="email" className={field} />
        </Field>
        <Field label="Password" htmlFor="su-password">
          <div className="relative">
            <input id="su-password" name="password" type={type} required minLength={6} autoComplete="new-password" className={`${field} pr-11`} />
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
        <Field label="Confirm password" htmlFor="su-confirm">
          <input id="su-confirm" name="confirm_password" type={type} required minLength={6} autoComplete="new-password" className={field} />
        </Field>
        <Field label="I am a..." htmlFor="su-year">
          <select id="su-year" name="ib_year" required className={field} defaultValue={params.year === "MYP" ? "MYP" : ""}>
            <option value="">Select one</option>
            <option value="MYP">MYP student</option>
            <option value="Pre-IB">Pre-IB</option>
            <option value="DP1">DP1</option>
            <option value="DP2">DP2</option>
            <option value="Alumni">Alumni</option>
            <option value="Educator">Educator</option>
          </select>
        </Field>

        {error && (
          <p role="alert" className="text-label-md text-error">
            {error}
          </p>
        )}

        <button type="submit" disabled={loading} className={`${press} ${md} w-full cursor-pointer`}>
          {loading && <Spinner size={16} />}
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="text-body-md text-on-surface-variant border-t border-outline-variant pt-md">
        Already have an account?{" "}
        <a href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-primary hover:underline">
          Log in
        </a>
      </p>
    </AuthShell>
  );
}
