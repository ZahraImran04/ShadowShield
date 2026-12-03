import React, { useRef, useState } from 'react';
import { ArrowLeft, Camera, Paperclip, X } from 'lucide-react';
import { useCaseStore } from '../store/caseStore';
import type { CaseCategoryOption, UploadedImage } from '../types/case';
import {
  containsUrduScript,
  FooterDisclaimer,
  InfoTooltipButton,
  SkeletonCard,
} from './DesignPrimitives';
import { SaveHistoryToggle } from './SaveHistoryToggle';

const CATEGORY_OPTIONS: CaseCategoryOption[] = [
  'Job offer',
  'Admission or scholarship offer',
  'Payment request',
  'Message from someone claiming to be someone I know',
  'Threat or blackmail',
  'Not sure',
];

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_TEXT_CHARS = 15000;

export function IntakeScreen({ onBackHome }: { onBackHome?: () => void }) {
  const {
    activeCase,
    saveToHistory,
    saveHistoryError,
    setSaveToHistory,
    setInputText,
    setCategoryHint,
    setImage,
    submitCase,
  } = useCaseStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isTriaging = activeCase.status === 'triaging';
  const canSubmit =
    !isTriaging && (activeCase.inputText.trim().length > 0 || activeCase.image !== null);
  const nearLimit = activeCase.inputText.length >= 13000;
  const hasUrdu = containsUrduScript(activeCase.inputText);

  const processFile = (file: File) => {
    setUploadError(null);
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setUploadError('Please upload a PNG, JPG, or WEBP screenshot.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Please choose an image smaller than 6 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      if (!dataUrl || !base64) {
        setUploadError('Could not read the selected image.');
        return;
      }
      const uploaded: UploadedImage = {
        name: file.name,
        mimeType: file.type,
        base64,
        dataUrl,
      };
      setImage(uploaded);
    };
    reader.onerror = () => {
      setUploadError('Could not read the selected image.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void submitCase();
  };

  return (
    <div className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <h1 className="text-[28px] sm:text-[36px] font-extrabold leading-tight text-[var(--ink)]">
              Check a message
            </h1>
            <InfoTooltipButton
              label="How checking works"
              content="Paste text in English, Urdu, or Roman Urdu, or add a screenshot."
            />
          </div>
          <p className="text-[17px] text-[var(--muted)]">
            Paste text or add a screenshot.
          </p>
        </div>

        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px]"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Back</span>
          </button>
        )}
      </div>

      {isTriaging ? (
        <SkeletonCard rows={4} />
      ) : (
        <form onSubmit={handleSubmit} className="ss-card p-6 sm:p-8 space-y-6">
          {/* Large Paste Area with Soft Dashed Border and Paperclip */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="intake-message"
                className="inline-flex items-center gap-2 text-[15px] font-bold text-[var(--ink)]"
              >
                <Paperclip className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                <span>Paste message</span>
              </label>
              {nearLimit && (
                <span className="font-mono text-[14px] tabular-nums text-[var(--high)]">
                  {activeCase.inputText.length.toLocaleString()} / 15,000
                </span>
              )}
            </div>

            <textarea
              id="intake-message"
              dir="auto"
              rows={5}
              maxLength={MAX_TEXT_CHARS}
              disabled={isTriaging}
              value={activeCase.inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Paste text in English, اردو, or Roman Urdu..."
              className={`w-full rounded-[16px] border-2 border-dashed border-[var(--line)] bg-[var(--paper)] px-4 py-3.5 text-[17px] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus:outline-none ${
                hasUrdu ? 'font-urdu' : ''
              }`}
            />
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Optional Category Select */}
            <div className="space-y-2">
              <label
                htmlFor="intake-category"
                className="block text-[15px] font-bold text-[var(--ink)]"
              >
                What is it?
              </label>
              <select
                id="intake-category"
                disabled={isTriaging}
                value={activeCase.categoryHint}
                onChange={(e) => setCategoryHint(e.target.value as CaseCategoryOption)}
                className="min-h-[52px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 text-[16px] text-[var(--ink)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus:outline-none"
              >
                <option value="">Optional: choose type</option>
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            {/* Drag-and-drop Screenshot Zone with Camera Icon */}
            <div className="space-y-2">
              <span className="block text-[15px] font-bold text-[var(--ink)]">
                Add screenshot
              </span>

              {activeCase.image ? (
                <div className="flex min-h-[52px] items-center justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={activeCase.image.dataUrl}
                      alt="Uploaded screenshot"
                      className="h-10 w-10 shrink-0 rounded-lg border border-[var(--line)] object-cover"
                    />
                    <span className="truncate text-[14px] font-medium text-[var(--ink)]">
                      {activeCase.image.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    aria-label="Remove screenshot"
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[#EAE3D7]"
                  >
                    <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-[14px] border-2 border-dashed px-4 py-2 transition-colors ${
                    isDragging
                      ? 'border-[var(--ink)] bg-[var(--highlight)]/30'
                      : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 text-[15px] font-medium text-[var(--muted)]">
                    <Camera className="h-6 w-6 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Drop image or tap</span>
                  </span>
                  <span className="rounded-lg bg-[var(--surface)] border border-[var(--line)] px-3 py-1 text-[14px] font-bold text-[var(--ink)]">
                    Upload
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </div>
              )}

              {uploadError && (
                <p role="alert" className="text-[14px] font-medium text-[var(--veryhigh)]">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          <SaveHistoryToggle
            checked={saveToHistory}
            onChange={(next) => void setSaveToHistory(next)}
            errorMessage={saveHistoryError}
          />

          {activeCase.errorMessage && (
            <div
              role="alert"
              className="rounded-[14px] border border-[var(--high)] bg-[#FFF1E6] px-4 py-3 text-[15px] font-medium text-[var(--ink)]"
            >
              {activeCase.errorMessage}
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={!canSubmit}
              className="ss-btn-primary w-full sm:w-auto px-8 text-[17px] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Check this
            </button>
          </div>
        </form>
      )}

      <FooterDisclaimer />
    </div>
  );
}
