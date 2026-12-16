// app/signup/page.tsx
"use client";
import { use, useEffect, useState, FormEvent } from "react";
import { createClient } from "@/app/lib/supabase/client";
import { signUp } from "../auth/actions";
import { Eye, EyeOff, Ticket } from "lucide-react";
import { AuthShell, Field } from "@/components/design/AuthShell";
import { field, md, press } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";
import { isSafeNext } from "@/app/lib/isSafeNext";
import { SourceField } from "@/components/auth/SourceField";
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
  // A Deadline guest signing up keeps their games and guest name: say so.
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

    setLoading(true);
    const result = await signUp(formData);
    if (!result.success) {
      setError(result.error);
      setLoading(false);
      return;
    }
    // Full page load, as on log-in: the proxy must see the new session cookie.
    window.location.assign(result.data.next);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    handleSubmit(new FormData(e.currentTarget));
  }

  return (
    <AuthShell title="Create your free account" sub="Practice, your Hub and the library. No card needed.">
      {ambassador && guestName === null && (
        <p className="rounded-lg border-l-2 border-pen bg-surface-container-low px-md py-sm text-body-md text-on-surface">
          A DiplomaHub ambassador invited you. Sign up with their code and you get an extra IA, EE or TOK review.
        </p>
      )}
      {invited && !ambassador && guestName === null && (
        <p className="rounded-lg border-l-2 border-pen bg-surface-container-low px-md py-sm text-body-md text-on-surface">A friend invited you. Sign up and your first IA, EE or TOK review is free.</p>
      )}
      {guestName !== null && (
        <p className="rounded-lg border-l-2 border-pen bg-surface-container-low px-md py-sm text-body-md text-on-surface">You&apos;ve been playing Deadline as a guest. Sign up here and your games and wins come with you.</p>
      )}

      {/* Above both ways of signing up, because the code counts for either. */}
      {!showCode ? (
        <button
          type="button"
          onClick={() => setShowCode(true)}
          className="group w-full flex items-center gap-sm rounded-lg border border-dashed border-on-surface-variant/50 px-md py-sm text-left cursor-pointer transition-colors hover:border-primary"
        >
          <Ticket size={20} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="text-body-md font-semibold text-on-surface">Have an invite or ambassador code?</span>
          <span className="ml-auto shrink-0 text-label-lg font-semibold text-primary group-hover:underline">Add it</span>
        </button>
      ) : (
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
            // Opened with "Add it": ready to type. Filled in from a link: leave the page alone.
            autoFocus={!params.i}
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
        <SourceField />
        <Field label="Email" htmlFor="su-email">
          <input id="su-email" name="email" type="email" required autoComplete="email" className={field} />
        </Field>
        <Field label="Password" htmlFor="su-password" hint={<p className="text-label-md text-on-surface-variant">At least 6 characters.</p>}>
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
        {params.year === "MYP" && <input type="hidden" name="ib_year" value="MYP" />}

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
