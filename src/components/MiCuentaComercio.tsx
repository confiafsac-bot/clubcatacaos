'use client';

import { useEffect, useState } from 'react';

type ComercioPerfil = {
  id: string;
  nombre: string;
  rubro?: string | null;
  descripcion?: string | null;
  telefono?: string | null;
  whatsapp?: string | null;
  direccion?: string | null;
  horarios?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
  delivery?: boolean | null;
  estacionamiento?: boolean | null;
  acepta_yape?: boolean | null;
  acepta_plin?: boolean | null;
  acepta_tarjeta?: boolean | null;
  acepta_efectivo?: boolean | null;
};

export function MiCuentaComercio({ comercioId }: { comercioId: string }) {
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [subiendoCampo, setSubiendoCampo] = useState<'logo_url' | 'banner_url' | null>(
    null
  );
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(
    null
  );

  const [nombre, setNombre] = useState('');
  const [rubro, setRubro] = useState('picanteria');
  const [descripcion, setDescripcion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [direccion, setDireccion] = useState('');
  const [horarios, setHorarios] = useState('');
  const [instagram, setInstagram] = useState('');
  const [facebook, setFacebook] = useState('');
  const [tiktok, setTiktok] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');

  const [delivery, setDelivery] = useState(false);
  const [estacionamiento, setEstacionamiento] = useState(false);
  const [aceptaYape, setAceptaYape] = useState(true);
  const [aceptaPlin, setAceptaPlin] = useState(true);
  const [aceptaTarjeta, setAceptaTarjeta] = useState(false);
  const [aceptaEfectivo, setAceptaEfectivo] = useState(true);

  useEffect(() => {
    if (!comercioId) return;
    let cancelado = false;
    setCargando(true);
    setMensaje(null);

    fetch(`/api/comercios/mi-cuenta?id=${encodeURIComponent(comercioId)}`, {
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelado) return;
        const c = (data?.comercio || data) as ComercioPerfil | null;
        if (!c?.id) return;
        setNombre(c.nombre || '');
        setRubro(c.rubro || 'picanteria');
        setDescripcion(c.descripcion || '');
        setTelefono(c.telefono || '');
        setWhatsapp(c.whatsapp || '');
        setDireccion(c.direccion || '');
        setHorarios(c.horarios || '');
        setInstagram(c.instagram || '');
        setFacebook(c.facebook || '');
        setTiktok(c.tiktok || '');
        setLogoUrl(c.logo_url || '');
        setBannerUrl(c.banner_url || '');
        setDelivery(Boolean(c.delivery));
        setEstacionamiento(Boolean(c.estacionamiento));
        setAceptaYape(c.acepta_yape ?? true);
        setAceptaPlin(c.acepta_plin ?? true);
        setAceptaTarjeta(Boolean(c.acepta_tarjeta));
        setAceptaEfectivo(c.acepta_efectivo ?? true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [comercioId]);

  const subirImagen = async (
    file: File,
    campo: 'logo_url' | 'banner_url'
  ) => {
    setSubiendoCampo(campo);
    setMensaje(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('tipo', campo === 'logo_url' ? 'logo' : 'banner');

      const res = await fetch('/api/comercios/upload', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'No se pudo subir la imagen.');
      }
      const url = String(data.url);
      if (campo === 'logo_url') setLogoUrl(url);
      else setBannerUrl(url);
      setMensaje({
        tipo: 'ok',
        texto:
          campo === 'logo_url'
            ? 'Logo subido. Guarda los cambios para publicarlo.'
            : 'Banner subido. Guarda los cambios para publicarlo.',
      });
    } catch (err) {
      setMensaje({
        tipo: 'err',
        texto: err instanceof Error ? err.message : 'Error al subir imagen.',
      });
    } finally {
      setSubiendoCampo(null);
    }
  };

  const guardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comercioId) return;
    setGuardando(true);
    setMensaje(null);

    try {
      const res = await fetch('/api/comercios/mi-cuenta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: comercioId,
          nombre: nombre.trim(),
          rubro,
          descripcion: descripcion.trim() || null,
          telefono: telefono.trim() || null,
          whatsapp: whatsapp.trim() || null,
          direccion: direccion.trim() || null,
          horarios: horarios.trim() || null,
          instagram: instagram.trim() || null,
          facebook: facebook.trim() || null,
          tiktok: tiktok.trim() || null,
          logo_url: logoUrl.trim() || null,
          banner_url: bannerUrl.trim() || null,
          delivery,
          estacionamiento,
          acepta_yape: aceptaYape,
          acepta_plin: aceptaPlin,
          acepta_tarjeta: aceptaTarjeta,
          acepta_efectivo: aceptaEfectivo,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMensaje({
          tipo: 'err',
          texto: data?.error || 'No se pudieron guardar los cambios.',
        });
        return;
      }
      setMensaje({
        tipo: 'ok',
        texto: 'Ficha actualizada. Ya se refleja en tu perfil público.',
      });
    } catch {
      setMensaje({ tipo: 'err', texto: 'Error de red al guardar.' });
    } finally {
      setGuardando(false);
    }
  };

  if (!comercioId) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-5 text-xs text-slate-400">
        Selecciona o activa un comercio para editar su perfil.
      </div>
    );
  }

  if (cargando) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-5 text-xs text-slate-400">
        Cargando datos del negocio...
      </div>
    );
  }

  return (
    <form
      onSubmit={guardarPerfil}
      className="space-y-5 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">Mi Cuenta · Ficha Pública</h2>
          <p className="text-xs text-slate-400">
            Logo, banner, pagos, servicios y redes visibles para turistas.
          </p>
        </div>
      </div>

      {mensaje && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            mensaje.tipo === 'ok'
              ? 'border-emerald-500/40 bg-emerald-950/70 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/70 text-rose-200'
          }`}
        >
          {mensaje.texto}
        </div>
      )}

      {/* Banner y Logo */}
      <div className="space-y-3">
        <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-slate-700 bg-[#0b1318]">
          {bannerUrl ? (
            <img
              src={bannerUrl}
              alt="Banner del negocio"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              Sin banner de portada
            </div>
          )}
          <div className="absolute bottom-3 left-4 flex items-center gap-3">
            <div className="h-16 w-16 overflow-hidden rounded-xl border-2 border-teal-400 bg-[#111c23]">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Logo del negocio"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-[10px] text-slate-400">
                  Logo
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Logo del negocio
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void subirImagen(f, 'logo_url');
              }}
              className="w-full text-xs text-slate-300"
            />
            {subiendoCampo === 'logo_url' && (
              <p className="mt-1 text-[11px] text-teal-300">Subiendo logo...</p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Banner / Portada
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void subirImagen(f, 'banner_url');
              }}
              className="w-full text-xs text-slate-300"
            />
            {subiendoCampo === 'banner_url' && (
              <p className="mt-1 text-[11px] text-teal-300">Subiendo banner...</p>
            )}
          </div>
        </div>
      </div>

      {/* Datos principales */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-slate-300">Nombre *</label>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            required
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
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
      </div>

      <div>
        <label className="mb-1 block text-xs text-slate-300">Descripción</label>
        <textarea
          rows={3}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Especialidades, historia, platos o productos..."
          className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-slate-300">Teléfono</label>
          <input
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">WhatsApp</label>
          <input
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-slate-300">Dirección</label>
          <input
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
            placeholder="Calle Comercio..."
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">Horarios</label>
          <input
            value={horarios}
            onChange={(e) => setHorarios(e.target.value)}
            placeholder="Lun-Dom 9:00 a 21:00"
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
      </div>

      {/* Métodos de pago y servicios */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0b1318] p-3 text-xs">
          <p className="font-semibold text-teal-200">Métodos de pago</p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aceptaYape}
              onChange={(e) => setAceptaYape(e.target.checked)}
            />
            Yape
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aceptaPlin}
              onChange={(e) => setAceptaPlin(e.target.checked)}
            />
            Plin
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aceptaTarjeta}
              onChange={(e) => setAceptaTarjeta(e.target.checked)}
            />
            Tarjeta (POS / Visa / Mastercard)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aceptaEfectivo}
              onChange={(e) => setAceptaEfectivo(e.target.checked)}
            />
            Efectivo
          </label>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0b1318] p-3 text-xs">
          <p className="font-semibold text-teal-200">Servicios del local</p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={delivery}
              onChange={(e) => setDelivery(e.target.checked)}
            />
            Delivery disponible
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={estacionamiento}
              onChange={(e) => setEstacionamiento(e.target.checked)}
            />
            Estacionamiento / cochera
          </label>
        </div>
      </div>

      {/* Redes sociales */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs text-slate-300">Instagram</label>
          <input
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            placeholder="@usuario o URL"
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">Facebook</label>
          <input
            value={facebook}
            onChange={(e) => setFacebook(e.target.value)}
            placeholder="URL o página"
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-300">TikTok</label>
          <input
            value={tiktok}
            onChange={(e) => setTiktok(e.target.value)}
            placeholder="@usuario"
            className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-sm outline-none focus:border-teal-400"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={guardando || Boolean(subiendoCampo)}
        className="w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
      >
        {guardando ? 'GUARDANDO...' : 'GUARDAR FICHA DEL NEGOCIO'}
      </button>
    </form>
  );
}