'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  RegistroComercioExito,
  type ComercioRegistrado,
} from '@/components/RegistroComercioExito';

const STORAGE_KEY = 'clubcatacaos_comercio_activo_id';

type EstadoComercio = {
  id: string;
  nombre: string;
  verificado?: boolean | null;
  estado_pago?: string | null;
};

export default function AfiliarPage() {
  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('picanteria');
  const [whatsapp, setWhatsapp] = useState('');
  const [voucherUrl, setVoucherUrl] = useState('');
  const [subiendoVoucher, setSubiendoVoucher] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<ComercioRegistrado | null>(null);
  const [activo, setActivo] = useState<EstadoComercio | null>(null);

  const consultarEstado = async (id: string) => {
    try {
      const res = await fetch(`/api/comercios/mi-cuenta?id=${encodeURIComponent(id)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.comercio?.id) {
        setActivo(data.comercio as EstadoComercio);
      }
    } catch {}
  };

  useEffect(() => {
    try {
      const savedId = window.localStorage.getItem(STORAGE_KEY)?.trim();
      if (savedId) {
        void consultarEstado(savedId);
      }
    } catch {}
  }, []);

  const handleVoucherChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSubiendoVoucher(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('tipo', 'voucher');

      const res = await fetch('/api/comercios/upload', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'No se pudo subir el voucher.');
      setVoucherUrl(String(data.url));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir voucher.');
    } finally {
      setSubiendoVoucher(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!nombre.trim()) {
      setError('Ingresa el nombre del comercio.');
      return;
    }
    if (!voucherUrl) {
      setError('Adjunta la foto del voucher de pago para enviar a Telegram.');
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
          voucher_url: voucherUrl,
          estado_pago: 'pendiente_validacion',
          verificado: false,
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
      setActivo(data.comercio as EstadoComercio);
    } catch {
      setError('Error de red al registrar el comercio.');
    } finally {
      setEnviando(false);
    }
  };

  const reiniciarFormulario = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setActivo(null);
    setCreado(null);
    setNombre('');
    setWhatsapp('');
    setVoucherUrl('');
    setError(null);
  };

  const estaActivo =
    Boolean(activo?.verificado) || activo?.estado_pago === 'activo';

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-white">
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Afiliar comercio</h1>
          <Link
            href="/validar"
            className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
          >
            Ir a Negocio
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {activo && !creado && (
          <div className="space-y-3 rounded-2xl border border-teal-500/30 bg-[#111c23] p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
              {estaActivo ? 'Negocio dado de alta' : 'Solicitud en validación'}
            </p>
            <h2 className="text-lg font-bold">{activo.nombre}</h2>
            <p className="text-xs text-slate-300">
              {estaActivo
                ? 'Tu alta fue aprobada. Continúa en Negocio → Mi cuenta para completar logo, portada y datos.'
                : 'Tu voucher ya fue enviado a Telegram. Cuando lo aprueben, podrás pasar a Mi cuenta.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {estaActivo ? (
                <Link
                  href="/validar"
                  className="rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-teal-300"
                >
                  Continuar a Negocio / Mi cuenta
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void consultarEstado(activo.id)}
                  className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-200"
                >
                  Actualizar estado
                </button>
              )}
              <button
                type="button"
                onClick={reiniciarFormulario}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-300"
              >
                Afiliar otro negocio
              </button>
            </div>
          </div>
        )}

        {creado ? (
          <RegistroComercioExito
            comercio={creado}
            onNuevoRegistro={reiniciarFormulario}
          />
        ) : !activo ? (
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
                <label className="mb-1 block text-xs text-slate-300">WhatsApp</label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="969..."
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Foto del voucher de pago *
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleVoucherChange}
                className="w-full text-xs text-slate-300"
              />
              {subiendoVoucher && (
                <p className="mt-1 text-[11px] text-slate-400">Subiendo voucher...</p>
              )}
              {voucherUrl && (
                <p className="mt-1 truncate text-[11px] text-teal-300">
                  Voucher listo para enviar a Telegram
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={enviando || subiendoVoucher}
              className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
            >
              {enviando ? 'ENVIANDO...' : 'ENVIAR VOUCHER Y SOLICITAR ALTA'}
            </button>
          </form>
        ) : null}
      </div>
    </main>
  );
}