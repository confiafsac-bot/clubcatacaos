"use client";

import { useEffect, useState } from "react";

type Pase = {
  id: string;
  codigo: string;
  nombre_titular: string;
  origen?: string | null;
  estado: string;
  descuento_pct?: number | null;
};

type Canje = {
  id: string;
  codigo_pase: string;
  nombre_titular: string;
  monto_bruto: number;
  descuento_pct: number;
  descuento_monto: number;
  monto_neto: number;
  created_at: string;
};

export default function ValidarPage() {
  const [tab, setTab] = useState<"escaner" | "historial">("escaner");
  const [codigoInput, setCodigoInput] = useState("");
  const [pase, setPase] = useState<Pase | null>(null);
  const [monto, setMonto] = useState<string>("45.00");
  const [aplicarDescuento, setAplicarDescuento] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);

  const [historial, setHistorial] = useState<Canje[]>([]);
  const [redencionesMes, setRedencionesMes] = useState(0);

  async function cargarHistorial() {
    try {
      const res = await fetch("/api/canjes");
      const data = await res.json();
      if (res.ok) {
        setHistorial(data.historial ?? []);
        setRedencionesMes(data.kpis?.redencionesMes ?? 0);
      }
    } catch {
      // Silencioso en carga inicial
    }
  }

  useEffect(() => {
    cargarHistorial();
  }, []);

  async function validarCodigo(e?: React.FormEvent) {
    e?.preventDefault();
    const limpio = codigoInput.trim().toUpperCase();
    if (!limpio) return;

    setCargando(true);
    setMensaje(null);
    setPase(null);

    try {
      const res = await fetch(`/api/canjes?codigo=${encodeURIComponent(limpio)}`);
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: "err", texto: data.error ?? "No se pudo validar el código." });
      } else {
        setPase(data.pase);
      }
    } catch {
      setMensaje({ tipo: "err", texto: "Error de red al validar el pase." });
    } finally {
      setCargando(false);
    }
  }

  async function registrarRedencion() {
    if (!pase) return;
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setMensaje({ tipo: "err", texto: "Ingresa un monto válido mayor a 0." });
      return;
    }

    setCargando(true);
    setMensaje(null);

    try {
      const res = await fetch("/api/canjes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: pase.codigo,
          monto_bruto: montoNum,
          aplicar_descuento: aplicarDescuento,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: "err", texto: data.error ?? "No se pudo registrar la redención." });
      } else {
        setMensaje({
          tipo: "ok",
          texto: `Redención registrada: S/. ${Number(data.canje.monto_neto).toFixed(2)} cobrados.`,
        });
        setPase(null);
        setCodigoInput("");
        cargarHistorial();
      }
    } catch {
      setMensaje({ tipo: "err", texto: "Error de red al registrar la redención." });
    } finally {
      setCargando(false);
    }
  }

  const montoNum = Number(monto) || 0;
  const pct = aplicarDescuento ? Number(pase?.descuento_pct ?? 10) : 0;
  const totalCobrar = Math.max(0, montoNum - (montoNum * pct) / 100);

  return (
    <main className="min-h-screen bg-[#0b1318] text-white pb-24">
      <div className="mx-auto max-w-md px-4 pt-6">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div>
            <p className="text-lg font-bold tracking-tight text-teal-300">Club Catacaos</p>
            <p className="text-xs text-slate-400">Panel de validación</p>
          </div>
          <span className="rounded-full border border-teal-500/40 bg-teal-500/10 px-3 py-1 text-[10px] font-semibold tracking-wider text-teal-300">
            MODO COMERCIO · VERIFICADO
          </span>
        </header>

        {tab === "escaner" ? (
          <>
            <section className="mb-4">
              <h1 className="text-xl font-bold">Validar Visitante</h1>
              <p className="text-sm text-slate-400">
                Escanea o ingresa el pase Identicard y registra la visita
              </p>
            </section>

            {/* Buscador / marco QR */}
            <form
              onSubmit={validarCodigo}
              className="mb-4 rounded-2xl border border-teal-500/30 bg-[#111c23] p-4"
            >
              <label className="mb-2 block text-xs font-medium text-slate-300">
                Código Identicard (ej. CC-94821)
              </label>
              <div className="flex gap-2">
                <input
                  value={codigoInput}
                  onChange={(e) => setCodigoInput(e.target.value)}
                  placeholder="CC-94821"
                  className="flex-1 rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2.5 text-sm uppercase text-white outline-none focus:border-teal-400"
                />
                <button
                  type="submit"
                  disabled={cargando}
                  className="rounded-xl bg-teal-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
                >
                  {cargando ? "..." : "Validar"}
                </button>
              </div>
            </form>

            {/* Estado del pase */}
            {pase && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/60 p-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-sm font-bold text-slate-950">
                  ✓
                </span>
                <div className="text-xs">
                  <p className="font-semibold text-emerald-300">
                    PASE {pase.estado.toUpperCase()} · Turista Verificado
                  </p>
                  <p className="text-slate-200">
                    {pase.nombre_titular}
                    {pase.origen ? ` | ${pase.origen}` : ""} | Identicard #{pase.codigo}
                  </p>
                </div>
              </div>
            )}

            {/* Monto + atajos */}
            <section className="mb-4 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
              <label className="mb-2 block text-xs text-slate-300">
                Monto del Consumo (S/.)
              </label>
              <div className="flex items-center rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2">
                <span className="mr-2 text-lg font-bold text-slate-400">S/.</span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  className="w-full bg-transparent text-2xl font-bold text-white outline-none"
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {[10, 20, 50].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => setMonto((montoNum + inc).toFixed(2))}
                    className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:border-teal-400"
                  >
                    +S/. {inc}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setMonto("15.00")}
                  className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:border-teal-400"
                >
                  Menú S/. 15
                </button>
              </div>

              {/* Switch descuento */}
              <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                <span className="text-xs text-slate-200">
                  Aplicar Beneficio Club ({pase?.descuento_pct ?? 10}% Desc.)
                </span>
                <button
                  type="button"
                  onClick={() => setAplicarDescuento((v) => !v)}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    aplicarDescuento ? "bg-teal-400" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                      aplicarDescuento ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-slate-400">Total a cobrar</span>
                <span className="font-bold text-teal-300">S/. {totalCobrar.toFixed(2)}</span>
              </div>

              <button
                type="button"
                disabled={!pase || cargando}
                onClick={registrarRedencion}
                className="mt-4 w-full rounded-xl bg-teal-400 py-3 text-sm font-bold text-slate-950 hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {cargando ? "REGISTRANDO..." : "✓ REGISTRAR REDENCIÓN"}
              </button>
            </section>

            {mensaje && (
              <p
                className={`mb-4 rounded-xl px-3 py-2 text-xs ${
                  mensaje.tipo === "ok"
                    ? "bg-emerald-950/70 text-emerald-300 border border-emerald-500/40"
                    : "bg-rose-950/70 text-rose-300 border border-rose-500/40"
                }`}
              >
                {mensaje.texto}
              </p>
            )}

            {/* KPIs */}
            <section className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
                <p className="text-xs text-slate-400">Redenciones del Mes</p>
                <p className="mt-1 text-2xl font-bold text-white">{redencionesMes}</p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
                <p className="text-xs text-slate-400">Mis Referidos</p>
                <p className="mt-1 text-xs font-medium text-teal-300">Próximamente</p>
              </div>
            </section>
          </>
        ) : (
          <section className="space-y-3">
            <h1 className="text-xl font-bold">Historial de Redenciones</h1>
            {historial.length === 0 ? (
              <p className="rounded-2xl border border-slate-800 bg-[#111c23] p-4 text-sm text-slate-400">
                Aún no hay redenciones registradas.
              </p>
            ) : (
              historial.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#111c23] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{c.nombre_titular}</p>
                    <p className="text-slate-400">
                      #{c.codigo_pase} · {new Date(c.created_at).toLocaleString("es-PE")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-teal-300">
                      S/. {Number(c.monto_neto).toFixed(2)}
                    </p>
                    {c.descuento_pct > 0 && (
                      <p className="text-[11px] text-emerald-400">-{c.descuento_pct}%</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        )}
      </div>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 border-t border-slate-800 bg-[#0b1318]/95 backdrop-blur">
        <div className="mx-auto flex max-w-md justify-around py-3 text-xs">
          <button
            type="button"
            onClick={() => setTab("escaner")}
            className={tab === "escaner" ? "font-semibold text-teal-300" : "text-slate-400"}
          >
            Escáner
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("historial");
              cargarHistorial();
            }}
            className={tab === "historial" ? "font-semibold text-teal-300" : "text-slate-400"}
          >
            Historial
          </button>
        </div>
      </nav>
    </main>
  );
}