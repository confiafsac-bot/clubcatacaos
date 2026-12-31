'use client';

import { useCallback, useEffect, useState } from 'react';

export const AREAS_CLUB = [
  { id: 'beneficios', label: 'Beneficios (QR)' },
  { id: 'experiencias', label: 'Experiencias / Rutas' },
  { id: 'familia', label: 'Familia / Giras' },
  { id: 'empresarial', label: 'Empresarial' },
  { id: 'cultura', label: 'Cultura / Talleres' },
  { id: 'deporte', label: 'Deporte' },
  { id: 'social', label: 'Social / Brigadas' },
  { id: 'comunidad', label: 'Comunidad / Noticias' },
] as const;

export const TIPOS_PUBLICACION = [
  { id: 'beneficio', label: 'Beneficio / Promo' },
  { id: 'experiencia', label: 'Gira / Paseo / Ruta' },
  { id: 'taller', label: 'Taller / Exposición' },
  { id: 'campeonato', label: 'Campeonato / Actividad física' },
  { id: 'campana', label: 'Campaña / Voluntariado' },
  { id: 'convocatoria', label: 'Convocatoria oficial' },
  { id: 'noticia', label: 'Noticia / Contenido' },
] as const;

export type TipoPublicacion = (typeof TIPOS_PUBLICACION)[number]['id'];

export type BeneficioComercio = {
  id: string;
  comercio_id: string;
  titulo: string;
  descripcion?: string | null;
  descuento_pct: number;
  etiqueta_beneficio?: string | null;
  precio_normal?: number | null;
  precio_miembro?: number | null;
  imagen_url?: string | null;
  tipo?: TipoPublicacion | string | null;
  areas?: string[] | null;
  en_agenda?: boolean | null;
  fecha_evento?: string | null;
  lugar_evento?: string | null;
  cupo?: number | null;
  activo: boolean;
  creado_en?: string;
};

type GestorBeneficiosProps = {
  comercioId: string;
  onChange?: (beneficios: BeneficioComercio[]) => void;
};

function normalizarAreas(raw: unknown, fallbackTipo?: string | null): string[] {
  const validas = new Set<string>(AREAS_CLUB.map((a) => a.id));
  const lista = Array.isArray(raw)
    ? raw
        .map((x) => String(x ?? '').trim().toLowerCase())
        .filter((x) => validas.has(x))
    : [];
  if (lista.length > 0) return Array.from(new Set(lista));
  if (fallbackTipo === 'experiencia') return ['experiencias', 'familia'];
  if (fallbackTipo === 'taller') return ['cultura'];
  if (fallbackTipo === 'campeonato') return ['deporte'];
  if (fallbackTipo === 'campana') return ['social'];
  if (fallbackTipo === 'convocatoria' || fallbackTipo === 'noticia') return ['comunidad'];
  return ['beneficios'];
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function resumenInsignia(item: BeneficioComercio): string {
  const etiqueta = item.etiqueta_beneficio?.trim();
  if (etiqueta) return etiqueta;
  if (
    item.precio_normal != null &&
    item.precio_miembro != null &&
    Number(item.precio_normal) > 0
  ) {
    return `S/ ${Number(item.precio_normal).toFixed(2)} → S/ ${Number(item.precio_miembro).toFixed(2)}`;
  }
  if (Number(item.descuento_pct) > 0) return `${item.descuento_pct}% dto.`;
  return 'Beneficio Club';
}

export function GestorBeneficios({ comercioId, onChange }: GestorBeneficiosProps) {
  const [beneficios, setBeneficios] = useState<BeneficioComercio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  // Formulario crear / editar
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [etiquetaBeneficio, setEtiquetaBeneficio] = useState('');
  const [precioNormal, setPrecioNormal] = useState('');
  const [precioMiembro, setPrecioMiembro] = useState('');
  const [descuentoPct, setDescuentoPct] = useState('0');
  const [imagenUrl, setImagenUrl] = useState('');
  const [tipo, setTipo] = useState<TipoPublicacion>('beneficio');
  const [areas, setAreas] = useState<string[]>(['beneficios']);
  const [enAgenda, setEnAgenda] = useState(false);
  const [fechaEvento, setFechaEvento] = useState('');
  const [lugarEvento, setLugarEvento] = useState('');
  const [cupo, setCupo] = useState('');

  const cargarBeneficios = useCallback(async () => {
    if (!comercioId) return;
    setCargando(true);
    setAviso(null);
    try {
      const res = await fetch(
        `/api/comercios/beneficios?comercio_id=${encodeURIComponent(comercioId)}`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAviso({
          tipo: 'err',
          texto: data?.error || 'No se pudieron cargar las publicaciones.',
        });
        return;
      }
      const lista = Array.isArray(data.beneficios)
        ? (data.beneficios as BeneficioComercio[])
        : [];
      setBeneficios(lista);
      onChange?.(lista);
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al cargar publicaciones.' });
    } finally {
      setCargando(false);
    }
  }, [comercioId, onChange]);

  useEffect(() => {
    void cargarBeneficios();
  }, [cargarBeneficios]);

  const limpiarFormulario = () => {
    setEditandoId(null);
    setTitulo('');
    setDescripcion('');
    setEtiquetaBeneficio('');
    setPrecioNormal('');
    setPrecioMiembro('');
    setDescuentoPct('0');
    setImagenUrl('');
    setTipo('beneficio');
    setAreas(['beneficios']);
    setEnAgenda(false);
    setFechaEvento('');
    setLugarEvento('');
    setCupo('');
  };

  const iniciarEdicion = (item: BeneficioComercio) => {
    const tipoItem = (item.tipo || 'beneficio') as TipoPublicacion;
    setEditandoId(item.id);
    setTitulo(item.titulo);
    setDescripcion(item.descripcion || '');
    setEtiquetaBeneficio(item.etiqueta_beneficio || '');
    setPrecioNormal(item.precio_normal != null ? String(item.precio_normal) : '');
    setPrecioMiembro(item.precio_miembro != null ? String(item.precio_miembro) : '');
    setDescuentoPct(String(item.descuento_pct ?? 0));
    setImagenUrl(item.imagen_url || '');
    setTipo(TIPOS_PUBLICACION.some((t) => t.id === tipoItem) ? tipoItem : 'beneficio');
    setAreas(normalizarAreas(item.areas, tipoItem));
    setEnAgenda(Boolean(item.en_agenda));
    setFechaEvento(toDatetimeLocal(item.fecha_evento));
    setLugarEvento(item.lugar_evento || '');
    setCupo(item.cupo != null ? String(item.cupo) : '');
    setAviso(null);
  };

  const handleToggleArea = (areaId: string) => {
    setAreas((prev) => {
      const set = new Set(prev);
      if (set.has(areaId)) {
        set.delete(areaId);
      } else {
        set.add(areaId);
      }
      return Array.from(set);
    });
  };

  const handleSubirFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAviso(null);
    setSubiendoFoto(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('tipo', 'beneficio');

      const res = await fetch('/api/comercios/upload', {
        method: 'POST',
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) {
        setAviso({
          tipo: 'err',
          texto: data?.error || 'No se pudo subir la foto.',
        });
        return;
      }
      setImagenUrl(String(data.url));
      setAviso({ tipo: 'ok', texto: 'Foto lista.' });
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al subir la foto.' });
    } finally {
      setSubiendoFoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);

    const tituloLimpio = titulo.trim();
    if (!tituloLimpio) {
      setAviso({ tipo: 'err', texto: 'Ingresa un título para la publicación.' });
      return;
    }

    const normalNum = precioNormal.trim() ? Number(precioNormal) : null;
    const miembroNum = precioMiembro.trim() ? Number(precioMiembro) : null;
    let pct = Math.min(100, Math.max(0, Number(descuentoPct) || 0));
    if (
      pct === 0 &&
      normalNum !== null &&
      miembroNum !== null &&
      normalNum > 0 &&
      miembroNum >= 0 &&
      miembroNum <= normalNum
    ) {
      pct = Math.round(((normalNum - miembroNum) / normalNum) * 100);
    }

    const areasFinales = normalizarAreas(areas, tipo);
    const cupoNum = cupo.trim() ? Math.max(0, Number(cupo) || 0) : null;
    const fechaIso =
      enAgenda && fechaEvento.trim() ? new Date(fechaEvento).toISOString() : null;

    setGuardando(true);

    try {
      const payloadBase = {
        titulo: tituloLimpio,
        descripcion: descripcion.trim(),
        etiqueta_beneficio: etiquetaBeneficio.trim() || null,
        precio_normal: normalNum,
        precio_miembro: miembroNum,
        descuento_pct: pct,
        imagen_url: imagenUrl.trim() || null,
        tipo,
        areas: areasFinales,
        en_agenda: enAgenda,
        fecha_evento: fechaIso,
        lugar_evento: lugarEvento.trim() || null,
        cupo: cupoNum,
      };

      const res = await fetch('/api/comercios/beneficios', {
        method: editandoId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editandoId ? { id: editandoId, ...payloadBase } : { comercio_id: comercioId, ...payloadBase }
        ),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAviso({
          tipo: 'err',
          texto: data?.error || 'No se pudo guardar la publicación.',
        });
        return;
      }

      setAviso({
        tipo: 'ok',
        texto: editandoId ? 'Publicación actualizada.' : 'Publicación creada.',
      });
      limpiarFormulario();
      await cargarBeneficios();
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al guardar.' });
    } finally {
      setGuardando(false);
    }
  };

  const handleToggleActivo = async (item: BeneficioComercio) => {
    setAviso(null);
    try {
      const res = await fetch('/api/comercios/beneficios', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, activo: !item.activo }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAviso({ tipo: 'err', texto: data?.error || 'No se pudo cambiar el estado.' });
        return;
      }
      await cargarBeneficios();
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al actualizar estado.' });
    }
  };

  const handleEliminar = async (id: string) => {
    setAviso(null);
    try {
      const res = await fetch(
        `/api/comercios/beneficios?id=${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAviso({ tipo: 'err', texto: data?.error || 'No se pudo eliminar.' });
        return;
      }
      if (editandoId === id) limpiarFormulario();
      setAviso({ tipo: 'ok', texto: 'Publicación eliminada.' });
      await cargarBeneficios();
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al eliminar.' });
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">
            Publicaciones y beneficios del negocio
          </h3>
          <p className="text-xs text-slate-400">
            Distribuye en una o varias áreas del club y decide si entra a la Agenda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void cargarBeneficios()}
          className="text-xs font-semibold text-teal-300 hover:underline"
        >
          Actualizar
        </button>
      </div>

      {aviso && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            aviso.tipo === 'ok'
              ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/60 text-rose-200'
          }`}
        >
          {aviso.texto}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-slate-800 bg-[#0b1318] p-4"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-teal-300">
          {editandoId ? 'Editar publicación' : 'Nueva publicación'}
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-slate-300">Título *</label>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Gira familiar a Narihualá o Leche de tigre de cortesía"
              required
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Tipo</label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoPublicacion)}
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            >
              {TIPOS_PUBLICACION.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-slate-300">
              Beneficio visible (texto libre)
            </label>
            <input
              value={etiquetaBeneficio}
              onChange={(e) => setEtiquetaBeneficio(e.target.value)}
              placeholder="Ej. De S/ 20 a S/ 15 · 2x1 · Cortesía 100 primeros"
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Precio normal (S/)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={precioNormal}
              onChange={(e) => setPrecioNormal(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Precio miembro (S/)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={precioMiembro}
              onChange={(e) => setPrecioMiembro(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Descuento % (opcional)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={descuentoPct}
              onChange={(e) => setDescuentoPct(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs text-slate-300">
              Condiciones / descripción
            </label>
            <input
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Ej. Solo martes a jueves con Carnet QR vigente"
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs text-slate-300">
            Áreas donde aparecerá (puedes elegir más de una)
          </label>
          <div className="flex flex-wrap gap-2">
            {AREAS_CLUB.map((a) => {
              const activa = areas.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleToggleArea(a.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    activa
                      ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                      : 'border-slate-700 bg-[#111c23] text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#111c23] p-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-teal-200">
            <input
              type="checkbox"
              checked={enAgenda}
              onChange={(e) => setEnAgenda(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 accent-teal-400"
            />
            Publicar también en Agenda (solo para eventos con fecha o convocatoria)
          </label>

          {enAgenda && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Fecha y hora</label>
                <input
                  type="datetime-local"
                  value={fechaEvento}
                  onChange={(e) => setFechaEvento(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Lugar</label>
                <input
                  value={lugarEvento}
                  onChange={(e) => setLugarEvento(e.target.value)}
                  placeholder="Ej. Huaca Narihualá, Catacaos"
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Cupo</label>
                <input
                  type="number"
                  min="0"
                  value={cupo}
                  onChange={(e) => setCupo(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#111c23] p-3">
          <label className="block text-xs font-semibold text-teal-200">
            Foto de la publicación
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleSubirFoto(e)}
            className="w-full text-xs text-slate-300"
          />
          {subiendoFoto && <p className="text-[11px] text-slate-400">Subiendo foto...</p>}
          {imagenUrl && (
            <div className="flex items-center gap-3 pt-1">
              <img
                src={imagenUrl}
                alt="Vista previa"
                className="h-16 w-24 rounded-lg border border-slate-700 object-cover"
              />
              <button
                type="button"
                onClick={() => setImagenUrl('')}
                className="text-xs text-rose-300 hover:underline"
              >
                Quitar foto
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={guardando || subiendoFoto}
            className="rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {guardando
              ? 'GUARDANDO...'
              : editandoId
                ? 'GUARDAR CAMBIOS'
                : 'PUBLICAR'}
          </button>

          {editandoId && (
            <button
              type="button"
              onClick={limpiarFormulario}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-slate-500"
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {cargando ? (
        <p className="text-xs text-slate-400">Cargando publicaciones...</p>
      ) : beneficios.length === 0 ? (
        <p className="text-xs text-slate-400">
          Aún no has registrado publicaciones para este negocio.
        </p>
      ) : (
        <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#0b1318]">
          {beneficios.map((item) => {
            const areasItem = normalizarAreas(item.areas, item.tipo);
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
              >
                <div className="flex items-center gap-3">
                  {item.imagen_url && (
                    <img
                      src={item.imagen_url}
                      alt={item.titulo}
                      className="h-12 w-16 rounded-lg border border-slate-700 object-cover"
                    />
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-white">{item.titulo}</strong>
                      <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                        {resumenInsignia(item)}
                      </span>
                      {item.en_agenda && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          Agenda
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          item.activo
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-700/60 text-slate-400'
                        }`}
                      >
                        {item.activo ? 'Activo' : 'Pausado'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {areasItem.map((a) => (
                        <span
                          key={a}
                          className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                    {item.descripcion && (
                      <p className="text-slate-400">{item.descripcion}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => iniciarEdicion(item)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-teal-400"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleActivo(item)}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-amber-400"
                  >
                    {item.activo ? 'Pausar' : 'Activar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleEliminar(item.id)}
                    className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-[11px] text-rose-200 hover:bg-rose-900/60"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}