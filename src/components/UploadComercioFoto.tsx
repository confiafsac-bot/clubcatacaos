'use client';

import { useState } from 'react';

type Props = {
  label: string;
  tipo: 'logo' | 'portada';
  value?: string;
  onChange: (url: string) => void;
};

export function UploadComercioFoto({ label, tipo, value, onChange }: Props) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setSubiendo(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('tipo', tipo);

      const res = await fetch('/api/comercios/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Error al subir la foto.');
      } else {
        onChange(data.url);
      }
    } catch {
      setError('Error de red al subir la imagen.');
    } finally {
      setSubiendo(false);
      e.target.value = '';
    }
  }

  return (
    <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#111c23] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-200">{label}</span>
        <label className="cursor-pointer rounded-xl border border-teal-400/50 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25">
          {subiendo ? 'Subiendo...' : value ? 'Cambiar foto' : 'Subir foto'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={subiendo}
            className="hidden"
          />
        </label>
      </div>

      {value && (
        <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#0b1318]">
          <img
            src={value}
            alt={label}
            className={
              tipo === 'logo'
                ? 'h-24 w-24 object-cover mx-auto p-1'
                : 'h-36 w-full object-cover'
            }
          />
        </div>
      )}

      {error && <p className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}