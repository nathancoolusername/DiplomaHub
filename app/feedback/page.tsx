"use client";

import { useState, type FormEvent } from "react";
import { submitFeedback } from "@/app/lib/actions/feedback";
import { Spinner } from "@/components/spinner";
import { Paper } from "@/components/design/Paper";
import { kicker, md, pageLede, pageTitle, press } from "@/components/design/kit";
import { PenMark } from "@/components/home/marked/pen";

export default function FeedbackPage() {
  const [content, setContent] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!content.trim() || loading) return;
    setLoading(true);
    setError(null);

    const result = await submitFeedback(content);
    if (result.success) {
      setSubmitted(true);
      setContent("");
    } else {
      setError(result.error);
    }
    setLoading(false);
  }

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full px-md md:px-xl py-12 md:py-16">
      <div className="max-w-[40rem] mx-auto flex flex-col gap-lg">
        <header className="flex flex-col gap-sm">
          <p className={kicker}>Feedback</p>
          <h1 className={pageTitle}>Tell me what to fix</h1>
          <p className={pageLede}>A bug, a missing feature, something that annoyed you. I read every one.</p>
        </header>

        {submitted ? (
          <Paper raised className="py-lg pr-lg flex items-center gap-md">
            <PenMark right size={30} />
            <p className="text-body-lg font-semibold text-on-surface">Got it, thanks. It&apos;s in the pile.</p>
          </Paper>
        ) : (
          <Paper raised className="py-lg pr-lg">
            <form onSubmit={handleSubmit} className="flex flex-col gap-md">
            <label htmlFor="feedback" className="text-label-lg font-semibold text-on-surface">
              Your note
            </label>
            <textarea
              id="feedback"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              placeholder="What happened, and where?"
              className="h-44 w-full rounded-lg border border-outline-variant bg-surface-container-low px-md py-sm text-body-lg text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
            {error && <p className="text-error text-body-sm">{error}</p>}
            <button type="submit" disabled={loading} className={`${press} ${md} self-start disabled:opacity-50`}>
              {loading && <Spinner size={16} />}
              {loading ? "Sending…" : "Send feedback"}
            </button>
            </form>
          </Paper>
        )}
      </div>
    </div>
  );
}
