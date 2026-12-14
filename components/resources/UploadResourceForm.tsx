"use client";

import { useRouter } from "next/navigation";
import {
  UploadCloud,
  FileText,
  X,
  Verified,
  ShieldCheck,
  Hd,
  Link2,
} from "lucide-react";
import { createResource, updateResource } from "@/app/lib/actions/resources";
import { createClient } from "@/app/lib/supabase/client";
import { Spinner } from "@/components/spinner";
import { Breadcrumb } from "@/components/Breadcrumb";
import {
  validateFile,
  RESOURCE_FILE_TYPES,
  RESOURCE_FILE_MAX_BYTES,
} from "@/app/lib/uploadValidation";
import {
  useState,
  useRef,
  ChangeEvent,
  DragEvent,
  MouseEvent,
  FormEvent,
} from "react";
import SortDropdown from "@/components/articles/drop-down";
import { ResourceTypeTag, YEAR_OPTIONS } from "@/components/pills";
import { SubjectTagPicker } from "@/components/shared/SubjectTagPicker";
import { LEVEL_TAGS, isMypTag, tagHasLevels } from "@/lib/subjectTags";

type UploadStatus = "idle" | "uploading" | "success" | "pending" | "error";

type EditableResource = {
  id: string;
  title: string;
  description: string | null;
  subject_tag: string;
  type_tag: string;
  year_tag: string | null;
  level_tag?: string | null;
  file_url: string | null;
  link_url: string | null;
};

const optionsType = Object.keys(ResourceTypeTag);
const optionsYear = YEAR_OPTIONS;

// MYP resources have no DP year: they're saved as "Pre IB" (before the DP).
const MYP_YEAR = "Pre IB";

export default function UploadResourceForm({
  resource,
  initialSubject,
}: {
  resource?: EditableResource;
  /** A new resource's subject, picked already (e.g. from the /myp page). */
  initialSubject?: string;
}) {
  const isEditing = !!resource;
  const [subject, setSubject] = useState(resource?.subject_tag ?? initialSubject ?? "");
  const [type, setType] = useState(resource?.type_tag ?? "");
  const [year, setYear] = useState(resource?.year_tag ?? "");
  const [level, setLevel] = useState(resource?.level_tag ?? "");
  const needsLevel = tagHasLevels(subject);
  const [file, setFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState(resource?.link_url ?? "");
  const [description, setDescription] = useState(resource?.description ?? "");
  const [existingFileUrl, setExistingFileUrl] = useState(
    resource?.file_url ?? null,
  );
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const handleClickT = (select: string) => setType(select);
  const handleClickY = (select: string) => setYear(select);
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
      setExistingFileUrl(null);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) {
      setFile(e.dataTransfer.files[0]);
      setExistingFileUrl(null);
    }
  }

  function clearFile(e: MouseEvent) {
    e.stopPropagation();
    setFile(null);
    setExistingFileUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(formData: FormData) {
    setError(null);

    if (!subject) {
      setError("Please select a subject");
      setStatus("error");
      return;
    }
    if (needsLevel && !level) {
      setError("Pick HL, SL or both for this resource");
      setStatus("error");
      return;
    }
    if (!type) {
      setError("Please select a resource type");
      setStatus("error");
      return;
    }
    if (!year && !isMypTag(subject)) {
      setError("Please select a year");
      setStatus("error");
      return;
    }

    if (!file && !existingFileUrl && !linkUrl && description.trim().length < 20) {
      setError("Attach a file or a link, or write the resource as text (at least 20 characters)");
      setStatus("error");
      return;
    }

    setStatus("uploading");

    let fileUrl = existingFileUrl ?? "";
    if (file) {
      const validated = validateFile(
        file,
        RESOURCE_FILE_TYPES,
        RESOURCE_FILE_MAX_BYTES,
      );
      if ("error" in validated) {
        setError(validated.error);
        setStatus("error");
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("Log in to upload files");
        setStatus("error");
        return;
      }

      const filePath = `${user.id}/${crypto.randomUUID()}.${validated.ext}`;
      const { error: uploadError } = await supabase.storage
        .from("resources")
        .upload(filePath, file, { contentType: validated.contentType });
      if (uploadError) {
        setError(uploadError.message);
        setStatus("error");
        return;
      }

      const { data: urlData } = supabase.storage
        .from("resources")
        .getPublicUrl(filePath);
      fileUrl = urlData.publicUrl;
    }

    formData.set("file_url", fileUrl);
    formData.set("link_url", linkUrl);
    formData.set("subject_tag", subject);
    formData.set("type_tag", type);
    formData.set("year_tag", isMypTag(subject) ? MYP_YEAR : year);
    formData.set("level_tag", needsLevel ? level : "");

    const result = isEditing
      ? await updateResource(resource.id, formData)
      : await createResource(formData);
    if (!result.success) {
      setError(result.error);
      setStatus("error");
      return;
    }

    // Live straight away only for the admin; everyone else waits for review.
    if (result.data.published) {
      setStatus("success");
      router.push("/resources");
      return;
    }
    setStatus("pending");
  }

  // A plain function passed to <form action={fn}> runs inside a React
  // transition, which can skip painting intermediate states (like the
  // "uploading" spinner) entirely if the whole submit resolves quickly —
  // onSubmit + preventDefault uses a normal event handler instead, so
  // setStatus("uploading") is guaranteed to flush before the network call.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    handleSubmit(new FormData(e.currentTarget));
  }

  return (
    <div className="flex flex-col px-md md:px-10 xl:px-45 py-10 gap-gutter dh-page-bg bg-surface-container-low">
      <Breadcrumb
        parentLabel="Resources"
        parentHref="/resources"
        currentLabel={isEditing ? "edit" : "upload"}
      />
      <div className="flex-1 flex flex-col lg:flex-row gap-margin">
        <div className="flex flex-col bg-surface-container-lowest p-margin rounded-xl border-1 border-outline-variant lg:basis-4/5 gap-lg">
          <h1 className="text-primary font-serif text-display-lg font-bold">
            {isEditing ? "Edit Your Resource" : "Share your Knowledge"}
          </h1>
          <p className="text-on-surface-variant text-body-md mb-5">
            Contribute to the IB community with high-quality resources. All
            submissions will be reviewed for academic integrity. Attach a file,
            a link, or both, or just write it as text.
          </p>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                Resource Title
              </label>
              <input
                name="title"
                required
                defaultValue={resource?.title}
                className="w-full border-1 border-outline-variant rounded-lg px-3 py-4"
                placeholder="e.g., Analysis and Approaches Calculus Summary"
              />
            </div>

            <div>
              <label htmlFor="resource-description" className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                Description or text
              </label>
              <p className="text-label-md text-on-surface-variant mb-sm">
                A short overview of your file or link. No file or link? Write the whole resource here instead.
              </p>
              <textarea
                id="resource-description"
                name="description"
                rows={description.length > 300 ? 12 : 4}
                maxLength={20000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border-1 border-outline-variant rounded-lg px-3 py-4"
                placeholder="Provide a brief overview of the content and how it helped you, or write the resource itself..."
              />
            </div>

            <SubjectTagPicker value={subject} onChange={setSubject} />

            {needsLevel && (
              <fieldset className="flex flex-col gap-sm">
                <legend className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                  {subject}: HL or SL?
                </legend>
                <div role="radiogroup" aria-label="Level" className="grid grid-cols-3 gap-sm max-w-[24rem]">
                  {LEVEL_TAGS.map((l) => {
                    const active = level === l;
                    return (
                      <button
                        key={l}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setLevel(l)}
                        className={`rounded-lg border-2 px-md py-sm text-body-md font-bold transition-colors cursor-pointer ${
                          active ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-on-surface hover:border-primary hover:text-primary"
                        }`}
                      >
                        {l === "HL & SL" ? "Both" : l}
                      </button>
                    );
                  })}
                </div>
                <p className="text-label-sm text-on-surface-variant">
                  Shown on your resource, so HL and SL students find what fits. Pick Both if it works for either.
                </p>
              </fieldset>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="mb-7">
                <label className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                  Resource Type
                </label>
                <SortDropdown
                  selected={type}
                  handleClick={handleClickT}
                  options={optionsType}
                  placeholder="Select Type"
                />
              </div>
              {/* MYP resources have no DP year (saved as Pre IB). */}
              {!isMypTag(subject) && (
                <div>
                  <label className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                    Year
                  </label>
                  <SortDropdown
                    selected={year}
                    handleClick={handleClickY}
                    options={optionsYear}
                    placeholder="Select Year"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                File Upload <span className="font-normal">(optional)</span>
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center gap-sm text-center rounded-lg border-2 border-dashed px-3 py-10 cursor-pointer transition-colors ${
                  isDragging
                    ? "border-primary bg-surface-container"
                    : "border-outline-variant hover:border-primary"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {file ? (
                  <>
                    <FileText className="text-primary" size={32} />
                    <p className="text-body-md font-semibold text-on-surface">
                      {file.name}
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      {(file.size / 1024).toFixed(2)} KB
                    </p>
                    <button
                      type="button"
                      onClick={clearFile}
                      className="flex items-center gap-xs text-sm text-error hover:underline cursor-pointer"
                    >
                      <X size={14} /> Remove
                    </button>
                  </>
                ) : existingFileUrl ? (
                  <>
                    <FileText className="text-primary" size={32} />
                    <p className="text-body-md font-semibold text-on-surface">
                      {decodeURIComponent(
                        existingFileUrl.split("?")[0].split("/").pop() ||
                          "Current file",
                      )}
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      Click to replace, or remove it
                    </p>
                    <button
                      type="button"
                      onClick={clearFile}
                      className="flex items-center gap-xs text-sm text-error hover:underline cursor-pointer"
                    >
                      <X size={14} /> Remove
                    </button>
                  </>
                ) : (
                  <>
                    <UploadCloud
                      className="text-on-surface-variant"
                      size={32}
                    />
                    <p className="text-body-md text-on-surface">
                      <span className="text-primary font-semibold">
                        Click to upload
                      </span>{" "}
                      or drag and drop
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      PDF, DOC, DOCX, PNG, or JPG
                    </p>
                  </>
                )}
              </div>
            </div>

            <div>
              <label className="block text-body-md text-on-surface-variant mb-1 font-semibold">
                Resource Link <span className="font-normal">(optional)</span>
              </label>
              <div className="flex flex-row items-center gap-sm border-1 border-outline-variant rounded-lg px-3 py-4">
                <Link2 className="text-on-surface-variant shrink-0" size={20} />
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="w-full outline-none"
                  placeholder="https://example.com/helpful-resource"
                />
              </div>
            </div>

            {error && <p className="text-sm text-error">{error}</p>}

            {status === "success" && (
              <p className="text-sm text-secondary">
                {isEditing
                  ? "Resource updated successfully!"
                  : "Resource uploaded successfully!"}
              </p>
            )}

            {status === "pending" && (
              <p role="status" className="text-sm text-secondary">
                Thanks! Your resource is waiting for review and goes live once
                it&apos;s approved.
              </p>
            )}

            <button
              type="submit"
              disabled={status === "uploading" || status === "pending"}
              className="bg-primary text-on-primary rounded-lg hover:opacity-90 transition-opacity cursor-pointer px-lg py-sm disabled:opacity-50 inline-flex items-center gap-sm"
            >
              {status === "uploading" && <Spinner size={16} />}
              {status === "uploading"
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Post Resource"}
            </button>
          </form>
        </div>
        <div className="lg:basis-1/3 flex flex-col gap-margin">
          <div className="w-full bg-surface-container-lowest p-lg  border-1 border-outline-variant rounded-xl flex flex-col gap-lg">
            <div className="flex flex-row gap-sm items-center">
              <Verified className="text-on-primary fill-primary" size={40} />
              <h2 className="text-primary font-bold uppercase text-headline-md">
                Upload Guidelines
              </h2>
            </div>
            <div className="flex flex-row items-center gap-sm">
              <div className="flex flex-col gap-sm">
                <div className="flex flex-row gap-sm items-center">
                  <ShieldCheck className="text-primary" />
                  <h3 className="font-semibold text-body-md">
                    Academic Integrity
                  </h3>
                </div>
                <p className="text-label-lg text-on-surface-variant pl-8 mb-5">
                  Do not copy work that is not yours for your own submissions.
                  Use resources responsibly and according to the IB rules.
                </p>
                <div className="flex flex-col gap-sm">
                  <div className="flex flex-row gap-sm items-center">
                    <Hd className="text-primary" />
                    <h3 className="font-semibold text-body-md">File Quality</h3>
                  </div>
                  <p className="text-label-lg text-on-surface-variant pl-8 mb-5">
                    Do not upload copyrighted materials, official IB exam
                    papers, or work that is not yours.
                  </p>
                </div>
                <div className="flex flex-col gap-sm">
                  <div className="flex flex-row gap-sm items-center">
                    <Hd className="text-primary" />
                    <h3 className="font-semibold text-body-md">Consent</h3>
                  </div>
                  <p className="text-label-lg text-on-surface-variant pl-8 mb-5">
                    Contributions should be your own, from someone you have
                    consent from to post, or open source resources online.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
