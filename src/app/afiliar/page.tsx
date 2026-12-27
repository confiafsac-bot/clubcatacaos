'use client';

import { useState } from 'react';
import { UploadComercioFoto } from '@/components/UploadComercioFoto';

const CATEGORIAS = [
  'Picanterías',
  'Filigrana & Artesanía',
  'Hospedaje',
  'Tours',
  'Cafés & Dulces',
  'Otros',
];

export default function AfiliarPage() {
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState('Picanterías');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [horario, setHorario] = useState('Lun-Dom 8:00 a.m. - 6:00 p.m.');
  const [rangoPrecios, setRangoPrecios] = useState('S/. 25 - S/. 55');
  const [descuentoPct, setDescuentoPct] = useState('10');
  const [descripcion, setDescripcion] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [portadaUrl, setPortadaUrl] = useState('');

  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<{
    tipo: 'ok' | 'err';
    texto: string;
    id?: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setResultado(null);

    try {
      const res = await fetch('/api/comercios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(),
          categoria,
          direccion: direccion.trim(),
          telefono: telefono.trim(),
          horario: horario.trim(),
          rango_precios: rangoPrecios.trim(),
          descuento_pct: Number(descuentoPct) || 0,
          descripcion: descripcion.trim(),
          logo_url: logoUrl || null,
          portada_url: portadaUrl || null,
          imagen_url: portadaUrl || logoUrl || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setResultado({
          tipo: 'err',
          texto: data.error ?? 'No se pudo registrar el comercio.',
        });
        return;
      }

      const nuevoId = data.comercio?.id ?? data.id;
      setResultado({
        tipo: 'ok',
        id: nuevoId,
        texto:
          'Comercio enviado a revisión. Se notificó por Telegram para su activación.',
      });

      setNombre('');
      setDireccion('');
      setTelefono('');
      setDescripcion('');
      setLogoUrl('');
      setPortadaUrl('');
    } catch {
      setResultado({
        tipo: 'err',
        texto: 'Error de red al enviar el formulario.',
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0b1318] text-white px-4 py-8">
      <div className="mx-auto max-w-xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Club Catacaos
            </p>
            <h1 className="text-2xl font-bold">Afiliar Comercio</h1>
            <p className="text-sm text-slate-400">
              Sube tu logo, foto de portada y datos del local para verificación.
            </p>
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
        >
          {/* Fotos */}
          <div className="grid gap-3 sm:grid-cols-2">
            <UploadComercioFoto
              label="Logo del comercio"
              tipo="logo"
              value={logoUrl}
              onChange={setLogoUrl}
            />
            <UploadComercioFoto
              label="Foto de portada"
              tipo="portada"
              value={portadaUrl}
              onChange={setPortadaUrl}
            />
          </div>

          {/* Datos principales */}
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Nombre comercial *
            </label>
            <input
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Picantería La Chayo"
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Rubro</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
              >
                {CATEGORIAS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Beneficio Club (% desc.)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={descuentoPct}
                onChange={(e) => setDescuentoPct(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Dirección en Catacaos *
            </label>
            <input
              required
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Ej. Calle Comercio 713, Catacaos"
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Teléfono / WhatsApp
              </label>
              <input
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej. 999 000 111"
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Rango de precios
              </label>
              <input
                value={rangoPrecios}
                onChange={(e) => setRangoPrecios(e.target.value)}
                placeholder="Ej. S/. 25 - S/. 55"
                className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Horario</label>
            <input
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              placeholder="Ej. Lun-Dom 8:00 a.m. - 6:00 p.m."
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Descripción / platos o productos destacados
            </label>
            <textarea
              rows={3}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Cuéntale a los visitantes qué hace especial tu local..."
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm outline-none focus:border-teal-400"
            />
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {enviando ? 'ENVIANDO...' : 'ENVIAR AFILIACIÓN'}
          </button>
        </form>

        {resultado && (
          <div
            className={`rounded-2xl border p-4 text-xs space-y-2 ${
              resultado.tipo === 'ok'
                ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/70 text-rose-200'
            }`}
          >
            <p className="font-semibold">{resultado.texto}</p>
            {resultado.id && (
              <p className="text-teal-300">
                ID de comercio para Mi Cuenta: <code>{resultado.id}</code>
              </p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}