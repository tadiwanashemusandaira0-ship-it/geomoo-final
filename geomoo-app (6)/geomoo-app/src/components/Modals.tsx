import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { CowRecord, PastureRecord } from '../types';

interface RegisterCowModalProps {
  pastures: PastureRecord[];
  onClose: () => void;
  onSubmit: (payload: {
    tag_id: string;
    name: string;
    breed: string;
    pasture_id: string;
    age_years: number;
    weight_kg: number;
  }) => Promise<void>;
  submitting: boolean;
}

export function RegisterCowModal({
  pastures,
  onClose,
  onSubmit,
  submitting,
}: RegisterCowModalProps) {
  const [tagId, setTagId] = useState('GM-113');
  const [name, setName] = useState('');
  const [breed, setBreed] = useState('Angus');
  const [pastureId, setPastureId] = useState(pastures[0]?.id || 'P-01');
  const [ageYears, setAgeYears] = useState('3.5');
  const [weightKg, setWeightKg] = useState('540');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!tagId.trim() || !name.trim()) {
      setError('Ear tag ID and animal name are required.');
      return;
    }
    try {
      await onSubmit({
        tag_id: tagId.trim().toUpperCase(),
        name: name.trim(),
        breed,
        pasture_id: pastureId,
        age_years: Number(ageYears) || 3.0,
        weight_kg: Number(weightKg) || 520,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register animal');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14201B]/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-cow-title"
    >
      <div className="bg-white border border-[#E2E6E0] rounded-lg w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6E0] flex items-center justify-between">
          <h2 id="register-cow-title" className="text-base font-semibold text-[#14201B]">
            Register Tracked Animal
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded text-[#52605A] hover:text-[#14201B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <p className="text-xs text-[#B91C1C] bg-[#B91C1C]/8 px-3 py-2 rounded">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52605A] mb-1">
                Ear Tag ID
              </label>
              <input
                type="text"
                value={tagId}
                onChange={(e) => setTagId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md font-mono-tabular focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52605A] mb-1">
                Animal Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Hazel"
                required
                className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md focus:outline-none focus:border-[#15803D]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52605A] mb-1">
                Breed
              </label>
              <select
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md bg-white focus:outline-none focus:border-[#15803D]"
              >
                <option value="Angus">Angus</option>
                <option value="Brahman">Brahman</option>
                <option value="Holstein">Holstein</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52605A] mb-1">
                Assigned Pasture
              </label>
              <select
                value={pastureId}
                onChange={(e) => setPastureId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md bg-white focus:outline-none focus:border-[#15803D]"
              >
                {pastures.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52605A] mb-1">
                Age (Years)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="20"
                value={ageYears}
                onChange={(e) => setAgeYears(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md font-mono-tabular focus:outline-none focus:border-[#15803D]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52605A] mb-1">
                Weight (kg)
              </label>
              <input
                type="number"
                min="120"
                max="1200"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md font-mono-tabular focus:outline-none focus:border-[#15803D]"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#52605A] hover:text-[#14201B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Animal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface VetCheckModalProps {
  cow: CowRecord;
  onClose: () => void;
  onSubmit: (
    cowId: string,
    payload: {
      clinician: string;
      action: string;
      notes: string;
      normalize_vitals: boolean;
    }
  ) => Promise<void>;
  submitting: boolean;
}

export function VetCheckModal({
  cow,
  onClose,
  onSubmit,
  submitting,
}: VetCheckModalProps) {
  const [clinician, setClinician] = useState('Dr. M. Sibanda');
  const [action, setAction] = useState('Antipyretic & Hydration Therapy');
  const [notes, setNotes] = useState('');
  const [normalizeVitals, setNormalizeVitals] = useState(true);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSubmit(cow.id, {
      clinician: clinician.trim() || 'Dr. M. Sibanda',
      action,
      notes: notes.trim() || 'Vitals checked and animal stabilized.',
      normalize_vitals: normalizeVitals,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14201B]/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vet-check-title"
    >
      <div className="bg-white border border-[#E2E6E0] rounded-lg w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6E0] flex items-center justify-between">
          <h2 id="vet-check-title" className="text-base font-semibold text-[#14201B]">
            Log Veterinary Check · {cow.tag_id} ({cow.name})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded text-[#52605A] hover:text-[#14201B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#52605A] mb-1">
              Attending Veterinarian / Technician
            </label>
            <input
              type="text"
              value={clinician}
              onChange={(e) => setClinician(e.target.value)}
              required
              className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md focus:outline-none focus:border-[#15803D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52605A] mb-1">
              Clinical Action
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md bg-white focus:outline-none focus:border-[#15803D]"
            >
              <option value="Antipyretic & Hydration Therapy">
                Antipyretic &amp; Hydration Therapy
              </option>
              <option value="Routine Health Inspection">Routine Health Inspection</option>
              <option value="Rumen Bolus & Electrolyte Support">
                Rumen Bolus &amp; Electrolyte Support
              </option>
              <option value="Collar Sensor Calibration">Collar Sensor Calibration</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52605A] mb-1">
              Clinical Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observations, temperature follow-up, dosage..."
              className="w-full px-3 py-2 text-sm border border-[#E2E6E0] rounded-md focus:outline-none focus:border-[#15803D]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#14201B] cursor-pointer">
            <input
              type="checkbox"
              checked={normalizeVitals}
              onChange={(e) => setNormalizeVitals(e.target.checked)}
              className="rounded border-[#E2E6E0] text-[#15803D] focus:ring-[#15803D]"
            />
            <span>Mark treatment complete and resolve active health alert</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#52605A] hover:text-[#14201B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50"
            >
              {submitting ? 'Logging...' : 'Save Vet Log'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
