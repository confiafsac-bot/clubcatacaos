'use client';

import { useCallback, useEffect, useState } from 'react';

export type BeneficioComercio = {
  id: string;
  comercio_id: string;
  titulo: string;
  descripcion?: string | null;
  descuento_pct: number;
  imagen_url?: string | null;
  activo: boolean;
  creado_en?: string;
};

type GestorBeneficiosProps = {
  comercioId: string;
  onChange?: (beneficios: BeneficioComercio[]) => void;
};

export function GestorBeneficios({ comercioId, onChange }: GestorBeneficiosProps) {
  const [beneficios, setBeneficios] = useState<BeneficioComercio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(
    null
  );

  // Formulario crear / editar
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [descuentoPct, setDescuentoPct] = useState('10');
  const [imagenUrl, setImagenUrl] = useState('');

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
          texto: data?.error || 'No se pudieron cargar los beneficios.',
        });
        return;
      }
      const lista = Array.isArray(data.beneficios)
        ? (data.beneficios as BeneficioComercio[])
        : [];
      setBeneficios(lista);
      onChange?.(lista);
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al cargar beneficios.' });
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
    setDescuentoPct('10');
    setImagenUrl('');
  };

  const iniciarEdicion = (item: BeneficioComercio) => {
    setEditandoId(item.id);
    setTitulo(item.titulo);
    setDescripcion(item.descripcion || '');
    setDescuentoPct(String(item.descuento_pct ?? 10));
    setImagenUrl(item.imagen_url || '');
    setAviso(null);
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
          texto: data?.error || 'No se pudo subir la foto del beneficio.',
        });
        return;
      }
      setImagenUrl(String(data.url));
      setAviso({ tipo: 'ok', texto: 'Foto del beneficio lista.' });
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
      setAviso({ tipo: 'err', texto: 'Ingresa un título para el beneficio.' });
      return;
    }

    const pct = Math.min(100, Math.max(0, Number(descuentoPct) || 0));
    setGuardando(true);

    try {
      if (editandoId) {
        const res = await fetch('/api/comercios/beneficios', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editandoId,
            titulo: tituloLimpio,
            descripcion: descripcion.trim(),
            descuento_pct: pct,
            imagen_url: imagenUrl.trim() || null,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          setAviso({
            tipo: 'err',
            texto: data?.error || 'No se pudo actualizar el beneficio.',
          });
          return;
        }
        setAviso({ tipo: 'ok', texto: 'Beneficio actualizado.' });
      } else {
        const res = await fetch('/api/comercios/beneficios', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            comercio_id: comercioId,
            titulo: tituloLimpio,
            descripcion: descripcion.trim(),
            descuento_pct: pct,
            imagen_url: imagenUrl.trim() || null,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          setAviso({
            tipo: 'err',
            texto: data?.error || 'No se pudo crear el beneficio.',
          });
          return;
        }
        setAviso({ tipo: 'ok', texto: 'Beneficio agregado.' });
      }

      limpiarFormulario();
      await cargarBeneficios();
    } catch {
      setAviso({ tipo: 'err', texto: 'Error de red al guardar el beneficio.' });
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
        body: JSON.stringify({
          id: item.id,
          activo: !item.activo,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAviso({
          tipo: 'err',
          texto: data?.error || 'No se pudo cambiar el estado.',
        });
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
        setAviso({
          tipo: 'err',
          texto: data?.error || 'No se pudo eliminar el beneficio.',
        });
        return;
      }
      if (editandoId === id) limpiarFormulario();
      setAviso({ tipo: 'ok', texto: 'Beneficio eliminado.' });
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
            Catálogo de beneficios del negocio
          </h3>
          <p className="text-xs text-slate-400">
            Crea, edita, pausa o elimina promociones para Miembros del Club.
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
          {editandoId ? 'Editar beneficio' : 'Nuevo beneficio'}
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-slate-300">Título *</label>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Seco de Chabelo + chicha de cortesía"
              required
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Descuento (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              value={descuentoPct}
              onChange={(e) => setDescuentoPct(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-300">
            Condiciones / descripción
          </label>
          <input
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Ej. Válido de martes a viernes presentando Carnet QR vigente"
            className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-sm text-white outline-none focus:border-teal-400"
          />
        </div>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#111c23] p-3">
          <label className="block text-xs font-semibold text-teal-200">
            Foto del beneficio (se muestra en /beneficios)
          </label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleSubirFoto(e)}
            className="w-full text-xs text-slate-300"
          />
          {subiendoFoto && (
            <p className="text-[11px] text-slate-400">Subiendo foto...</p>
          )}
          {imagenUrl && (
            <div className="flex items-center gap-3 pt-1">
              <img
                src={imagenUrl}
                alt="Vista previa del beneficio"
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
              : 'AGREGAR BENEFICIO'}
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
        <p className="text-xs text-slate-400">Cargando beneficios...</p>
      ) : beneficios.length === 0 ? (
        <p className="text-xs text-slate-400">
          Aún no has registrado beneficios adicionales para este negocio.
        </p>
      ) : (
        <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#0b1318]">
          {beneficios.map((item) => (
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
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-white">{item.titulo}</strong>
                    <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                      {item.descuento_pct}% dto.
                    </span>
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
          ))}
        </div>
      )}
    </div>
  );
}