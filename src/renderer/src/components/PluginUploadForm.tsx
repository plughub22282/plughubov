import React, { useCallback, useState } from 'react'
import type { UploadStep } from '../types'
import { useI18n } from '../i18n'
import { useUploadProgress } from '../hooks/useUploadProgress'
import { FileDropZone, Toast, type ToastType } from './FileDropZone'

const UPLOAD_STEP_ORDER: UploadStep[] = ['validate', 'upload', 'icon', 'publish', 'done']

export function UploadSteps({ step, error, hasIcon }: {
  step?: UploadStep
  error?: string
  hasIcon: boolean
}) {
  const { t } = useI18n()
  const order = hasIcon ? UPLOAD_STEP_ORDER : UPLOAD_STEP_ORDER.filter((s) => s !== 'icon')
  const stepIndex = step && step !== 'error' ? order.indexOf(step) : -1
  const activeIndex = stepIndex >= 0 ? stepIndex : 0
  const isError = step === 'error'

  const labels: Record<UploadStep, string> = {
    validate: t('upload.stepValidate'),
    upload: t('upload.stepUpload'),
    icon: t('upload.stepIcon'),
    publish: t('upload.stepPublish'),
    done: t('upload.stepDone'),
    error: ''
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-app-border/50 bg-app-panel/40 px-3.5 py-3">
      {order.map((s, i) => {
        const isDone = i < activeIndex || (i === activeIndex && s === 'done')
        const isActive = i === activeIndex && s !== 'done' && !isError
        return (
          <div key={s} className="flex items-center gap-2.5 text-xs">
            <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center">
              {isDone ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--ac))" strokeWidth="2.6">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : isActive ? (
                <span className="h-3 w-3 rounded-full border-2 border-accent/30 border-t-accent animate-spin" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-txt-muted/40" />
              )}
            </span>
            <span className={isDone ? 'text-txt-secondary' : isActive ? 'font-medium text-txt-primary' : 'text-txt-muted'}>
              {labels[s]}
            </span>
          </div>
        )
      })}
      {isError && (
        <div
          role="alert"
          aria-live="assertive"
          className="text-2xs text-status-error bg-red-500/8 border border-red-500/15 rounded-xl px-3 py-2 mt-1"
        >
          {error ?? t('plugin.unknownError')}
        </div>
      )}
    </div>
  )
}

const UPLOAD_CATEGORIES = [
  'Synthesizer', 'Sampler', 'Reverb', 'Delay', 'Dynamics', 'EQ', 'Effect', 'Instrument', 'Utility'
]

export interface PluginUploadFormState {
  name: string
  author?: string
  version: string
  description: string
  category: string
}

const emptyUploadForm = (withAuthor: boolean): PluginUploadFormState => ({
  name: '',
  ...(withAuthor ? { author: '' } : {}),
  version: '',
  description: '',
  category: 'Synthesizer'
})

export interface PluginUploadFormProps {
  title: string
  subtitle: string
  submitLabel: string
  /** Показывать поле «Автор» (нужно для официального каталога, не нужно для своих плагинов). */
  withAuthor?: boolean
  archiveAccept?: string
  onSubmit: (
    form: PluginUploadFormState,
    archivePath: string,
    iconPath: string | undefined,
    uploadId: string
  ) => Promise<{ ok: boolean; error?: string }>
  onSuccess: (name: string) => void
  /** Текст тоста об успехе; по умолчанию — общий "Плагин «{name}» успешно сохранён!". */
  successMessage?: (name: string) => string
}

export function PluginUploadForm({
  title, subtitle, submitLabel, withAuthor, archiveAccept = '.zip,.vst3', onSubmit, onSuccess, successMessage
}: PluginUploadFormProps) {
  const { t } = useI18n()
  const [form, setForm] = useState<PluginUploadFormState>(() => emptyUploadForm(!!withAuthor))
  const [archivePath, setArchivePath] = useState<string | null>(null)
  const [iconPath, setIconPath] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null)
  const { progress, start, reset } = useUploadProgress()

  const showToast = useCallback((message: string, type: ToastType) => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 5000)
  }, [])

  const update = <K extends keyof PluginUploadFormState>(key: K, value: PluginUploadFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const resetForm = () => {
    setForm(emptyUploadForm(!!withAuthor))
    setArchivePath(null)
    setIconPath(null)
  }

  const isValid =
    form.name.trim() !== '' &&
    (!withAuthor || (form.author ?? '').trim() !== '') &&
    form.version.trim() !== '' &&
    form.description.trim() !== '' &&
    archivePath !== null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid || !archivePath) return

    setSubmitting(true)
    const uploadId = start()
    try {
      const result = await onSubmit(form, archivePath, iconPath ?? undefined, uploadId)
      if (result.ok) {
        showToast(successMessage ? successMessage(form.name) : t('upload.success', { name: form.name }), 'success')
        onSuccess(form.name)
        resetForm()
      } else {
        showToast(t('common.errorWithMessage', { error: result.error ?? t('plugin.unknownError') }), 'error')
      }
    } catch (err) {
      showToast(t('common.unexpectedError', { error: String(err) }), 'error')
    } finally {
      setSubmitting(false)
      reset()
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-txt-primary">{title}</h1>
          <p className="text-txt-secondary text-sm mt-1">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className="form-label">{t('upload.pluginName')} *</label>
              <input
                type="text"
                placeholder="My Awesome Plugin"
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                className="input-field"
                maxLength={80}
              />
            </div>
            <div>
              <label className="form-label">{t('common.version')} *</label>
              <input
                type="text"
                placeholder="1.0.0"
                value={form.version}
                onChange={(e) => update('version', e.target.value)}
                className="input-field"
                maxLength={20}
              />
            </div>
          </div>

          {withAuthor ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="form-label">{t('common.author')} *</label>
                <input
                  type="text"
                  placeholder="Developer / Studio"
                  value={form.author ?? ''}
                  onChange={(e) => update('author', e.target.value)}
                  className="input-field"
                  maxLength={80}
                />
              </div>
              <div>
                <label className="form-label">{t('common.category')}</label>
                <select
                  value={form.category}
                  onChange={(e) => update('category', e.target.value)}
                  className="select-field"
                >
                  {UPLOAD_CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-app-card">{c}</option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div>
              <label className="form-label">{t('common.category')}</label>
              <select
                value={form.category}
                onChange={(e) => update('category', e.target.value)}
                className="select-field"
              >
                {UPLOAD_CATEGORIES.map((c) => (
                  <option key={c} value={c} className="bg-app-card">{c}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="form-label">{t('common.description')} *</label>
            <textarea
              placeholder={t('upload.descriptionPlaceholder')}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              className="input-field resize-none h-28 leading-relaxed"
              maxLength={500}
            />
            <div className="text-right text-xs text-txt-muted mt-1">{form.description.length}/500</div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="form-label">{t('upload.archive')} *</label>
              <FileDropZone
                label={t('upload.dragZip')}
                accept={archiveAccept}
                value={archivePath}
                onSelect={setArchivePath}
                hint={t('upload.zipHint')}
                icon={
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="12" y1="18" x2="12" y2="12" />
                    <line x1="9" y1="15" x2="15" y2="15" />
                  </svg>
                }
              />
            </div>

            <div>
              <label className="form-label">{withAuthor ? t('common.icon') : t('upload.iconOptional')}</label>
              <FileDropZone
                label={t('upload.pluginIcon')}
                accept=".png,.jpg,.jpeg,.webp"
                value={iconPath}
                onSelect={setIconPath}
                hint={t('upload.iconHint')}
                icon={
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                }
              />
            </div>
          </div>

          {(submitting || progress) && (
            <UploadSteps step={progress?.step} error={progress?.error} hasIcon={!!iconPath} />
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-app-border">
            <button type="button" onClick={resetForm} className="btn-ghost">
              {t('common.reset')}
            </button>
            <button
              type="submit"
              disabled={!isValid || submitting}
              className={`btn-primary min-w-32 flex items-center justify-center gap-2 ${
                !isValid || submitting ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {t('upload.stepUpload')}
                </>
              ) : (
                submitLabel
              )}
            </button>
          </div>
        </form>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}
