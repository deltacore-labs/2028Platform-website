import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAccommodation, saveAccommodation } from '../api/accommodation'
import {
  ACCOMMODATION_LIMITS,
  formFromAccommodation,
  validateAccommodation,
  type Accommodation,
  type AccommodationErrors,
  type AccommodationForm,
} from '../lib/accommodation'
import { friendlyApiError } from '../lib/apiError'

export const accommodationQueryKey = (groupId: string) => ['group-accommodation', groupId] as const

const inputClass =
  'w-full bg-surface text-ink rounded-lg px-3 py-2 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors aria-[invalid=true]:border-[#dc2626]'

interface FieldProps {
  id: string
  label: string
  value: string
  error?: string
  maxLength?: number
  inputMode?: 'decimal' | 'tel'
  onChange: (value: string) => void
}

function Field({ id, label, value, error, maxLength, inputMode, onChange }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-[13px] text-muted mb-1">{label}</label>
      <input
        id={id}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={e => onChange(e.target.value)}
        className={inputClass}
      />
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-[12px] text-[#dc2626]">{error}</p>}
    </div>
  )
}

function AccommodationFormView({ groupId, initial }: { groupId: string; initial: Accommodation }) {
  const queryClient = useQueryClient()
  const uid = useId()
  const [form, setForm] = useState<AccommodationForm>(() => formFromAccommodation(initial))
  const [errors, setErrors] = useState<AccommodationErrors>({})
  const [saved, setSaved] = useState(false)

  const mutation = useMutation({
    mutationFn: (value: Accommodation) => saveAccommodation(groupId, value),
    onSuccess: value => {
      queryClient.setQueryData(accommodationQueryKey(groupId), value)
      setSaved(true)
    },
  })

  const set = (key: keyof AccommodationForm) => (value: string) => {
    setForm(prev => ({ ...prev, [key]: value }))
    setSaved(false)
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaved(false)
    mutation.reset()
    const result = validateAccommodation(form)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    mutation.mutate(result.value)
  }

  return (
    <form onSubmit={submit} noValidate className="bg-canvas rounded-lg px-4 py-4 space-y-3">
      <Field id={`${uid}-name`} label="Name der Unterkunft" value={form.name} error={errors.name} maxLength={ACCOMMODATION_LIMITS.name} onChange={set('name')} />
      <Field id={`${uid}-address`} label="Adresse" value={form.address} error={errors.address} maxLength={ACCOMMODATION_LIMITS.address} onChange={set('address')} />
      <Field id={`${uid}-phone`} label="Telefon" value={form.phone} error={errors.phone} maxLength={ACCOMMODATION_LIMITS.phone} inputMode="tel" onChange={set('phone')} />
      <div className="grid grid-cols-2 gap-3">
        <Field id={`${uid}-lat`} label="Breitengrad" value={form.lat} error={errors.lat} inputMode="decimal" onChange={set('lat')} />
        <Field id={`${uid}-lng`} label="Längengrad" value={form.lng} error={errors.lng} inputMode="decimal" onChange={set('lng')} />
      </div>
      <p className="text-muted text-[12px]">Alle Angaben sind optional. Die Koordinaten nur gemeinsam angeben, z. B. 41,9028 und 12,4964.</p>
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="text-[13px] bg-primary hover:bg-primary-deep disabled:opacity-50 text-on-primary px-4 py-1.5 rounded-pill transition-colors font-medium"
        >
          {mutation.isPending ? '…' : 'Speichern'}
        </button>
        {saved && <span role="status" className="text-[13px] text-[#166534]">Gespeichert</span>}
      </div>
      {mutation.error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626]">
          {friendlyApiError(mutation.error, 'Die Unterkunft konnte nicht gespeichert werden.')}
        </p>
      )}
    </form>
  )
}

export function GroupAccommodation({ groupId, groupName }: { groupId: string; groupName: string }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: accommodationQueryKey(groupId),
    queryFn: () => fetchAccommodation(groupId),
    retry: false,
  })

  return (
    <section aria-label={`Unterkunft der Gruppe ${groupName}`}>
      <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-3">Unterkunft</p>
      {isLoading && <p className="text-muted text-[14px]">Lade…</p>}
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-[#dc2626] flex items-center justify-between gap-3">
          <span>{friendlyApiError(error, 'Die Unterkunft konnte nicht geladen werden.')}</span>
          <button onClick={() => refetch()} className="underline underline-offset-2 shrink-0">Erneut versuchen</button>
        </div>
      )}
      {data && !error && <AccommodationFormView groupId={groupId} initial={data} />}
    </section>
  )
}
