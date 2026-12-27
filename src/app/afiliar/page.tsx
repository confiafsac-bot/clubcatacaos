'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  RegistroComercioExito,
  type ComercioRegistrado,
} from '@/components/RegistroComercioExito';

const STORAGE_KEY = 'clubcatacaos_comercio_activo_id';

export default function AfiliarPage() {
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('picanteria');
  const [whatsapp, setWhatsapp] = useState('');
  const [direccion, setDireccion] = useState('');
  const [precioReferencia, setPrecioReferencia] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [portadaUrl, setPortadaUrl] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<ComercioRegistrado | null>(null);

  const subirArchivo = async (file: File, tipo: 'logo' | 'portada') => {
    const form = new FormData();
    form.append('file', file);
    form.append('tipo', tipo);

    const res = await fetch('/api/comercios/upload', {
      method: 'POST',
      body: form,
    });
    const data = await res.json();
    if (!res.ok || !data.url) {
      throw new Error(data.error || `No se pudo subir ${tipo}.`);
    }
    return String(data.url);
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: 'logo' | 'portada'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setEnviando(true);
    try {
      const url = await subirArchivo(file, tipo);
      if (tipo === 'logo') setLogoUrl(url);
      else setPortadaUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir imagen.');
    } finally {
      setEnviando(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!nombre.trim()) {
      setError('Ingresa el nombre del comercio.');
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch('/api/comercios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(),
          rubro,
          whatsapp: whatsapp.trim() || null,
          direccion: direccion.trim() || null,
          precio_referencia: precioReferencia.trim() || null,
          descripcion: descripcion.trim() || null,
          logo_url: logoUrl.trim() || null,
          portada_url: portadaUrl.trim() || null,
          fotos_urls: portadaUrl.trim() ? [portadaUrl.trim()] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.comercio?.id) {
        setError(data.error || 'No se pudo registrar el comercio.');
        return;
      }

      try {
        window.localStorage.setItem(STORAGE_KEY, String(data.comercio.id));
      } catch {}

      setCreado(data.comercio as ComercioRegistrado);
    } catch {
      setError('Error de red al registrar el comercio.');
    } finally {
      setEnviando(false);
    }
  };

  const reiniciarFormulario = () => {
    setCreado(null);
    setNombre('');
    setWhatsapp('');
    setDireccion('');
    setPrecioReferencia('');
    setDescripcion('');
    setLogoUrl('');
    setPortadaUrl('');
    setError(null);
  };

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-white">
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Afiliar comercio</h1>
          <Link
            href="/validar"
            className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
          >
            Ir a Validar QR
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {creado ? (
          <RegistroComercioExito
            comercio={creado}
            onNuevoRegistro={reiniciarFormulario}
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
          >
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Nombre del negocio *
              </label>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Rubro</label>
                <select
                  value={rubro}
                  onChange={(e) => setRubro(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                >
                  <option value="picanteria">Picantería</option>
                  <option value="artesania">Artesanía</option>
                  <option value="hospedaje">Hoteles / Hospedaje</option>
                  <option value="tour">Tours</option>
                  <option value="otro">Otros</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  WhatsApp
                </label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="969..."
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Dirección
                </label>
                <input
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Calle Comercio..."
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Precio de referencia
                </label>
                <input
                  value={precioReferencia}
                  onChange={(e) => setPrecioReferencia(e.target.value)}
                  placeholder="S/. 25 - 60"
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Descripción
              </label>
              <textarea
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Logo
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFileChange(e, 'logo')}
                  className="w-full text-xs text-slate-300"
                />
                {logoUrl && (
                  <p className="mt-1 truncate text-[11px] text-teal-300">
                    Logo subido
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Portada
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFileChange(e, 'portada')}
                  className="w-full text-xs text-slate-300"
                />
                {portadaUrl && (
                  <p className="mt-1 truncate text-[11px] text-teal-300">
                    Portada subida
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={enviando}
              className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
            >
              {enviando ? 'GUARDANDO...' : 'REGISTRAR COMERCIO'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}