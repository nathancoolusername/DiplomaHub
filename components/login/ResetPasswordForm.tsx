"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { updatePassword } from "@/app/auth/actions";
import { Eye } from "lucide-react";
import { AuthShell } from "@/components/design/AuthShell";
import { field, md, press } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [type, setType] = useState("password");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);

    const password = formData.get("password") as string;
    const confirm = formData.get("confirm") as string;
    if (password !== confirm) {
      setError("Passwords don't match");
      setLoading(false);
      return;
    }

    const result = await updatePassword(password);
    if (!result.success) {
      setError(result.error);
      setLoading(false);
      return;
    }

    setDone(true);
    setLoading(false);
    setTimeout(() => router.push("/"), 1500);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    handleSubmit(new FormData(e.currentTarget));
  }

  return (
    <AuthShell title="Choose a new password">

        {done ? (
          <p className="text-body-lg text-on-surface-variant">
            Password updated — redirecting you in...
          </p>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-md">
            <div>
              <label className="block text-label-lg font-semibold text-on-surface mb-1">
                New password
              </label>
              <div className="flex flex-row gap-sm">
                <input
                  name="password"
                  type={type}
                  required
                  minLength={6}
                  className={field}
                />
                <button
                  type="button"
                  onClick={() =>
                    setType((t) => (t === "password" ? "text" : "password"))
                  }
                >
                  <Eye
                    className={`cursor-pointer ${type === "password" ? "text-primary" : ""}`}
                  />
                </button>
              </div>
            </div>
            <div>
              <label className="block text-label-lg font-semibold text-on-surface mb-1">
                Confirm new password
              </label>
              <input
                name="confirm"
                type={type}
                required
                minLength={6}
                className={field}
              />
            </div>

            {error && <p className="text-sm text-error">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className={`${press} ${md} w-full cursor-pointer`}
            >
              {loading && <Spinner size={16} />}
              {loading ? "Saving..." : "Update password"}
            </button>
          </form>
        )}
    </AuthShell>
  );
}
