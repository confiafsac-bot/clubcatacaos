import Link from 'next/link';
import ClubNav from '@/components/ClubNav';

type Props = {
  eyebrow: string;
  titulo: string;
  descripcion: string;
  areaFiltro: string;
  ctaHref?: string;
  ctaLabel?: string;
};

export function ModuloArea({
  eyebrow,
  titulo,
  descripcion,
  areaFiltro,
  ctaHref = '/pasaporte',
  ctaLabel = 'Ver mi Carnet QR',
}: Props) {
  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <ClubNav />
      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-20">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-300">
              {eyebrow}
            </p>
            <h1 className="text-2xl font-bold">{titulo}</h1>
            <p className="text-xs text-slate-400">{descripcion}</p>
          </div>
          <Link
            href={ctaHref}
            className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-300"
          >
            {ctaLabel}
          </Link>
        </header>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            href={`/agenda?area=${encodeURIComponent(areaFiltro)}`}
            className="rounded-2xl border border-slate-800 bg-[#101926] p-5 transition hover:border-teal-400/60"
          >
            <p className="text-xs font-bold uppercase text-teal-300">Cronograma</p>
            <h2 className="mt-1 text-lg font-bold">Agenda de {titulo}</h2>
            <p className="mt-1 text-xs text-slate-400">
              Revisa fechas, convocatorias y encuentros programados.
            </p>
          </Link>

          <Link
            href="/beneficios"
            className="rounded-2xl border border-slate-800 bg-[#101926] p-5 transition hover:border-emerald-400/60"
          >
            <p className="text-xs font-bold uppercase text-emerald-300">Canjes</p>
            <h2 className="mt-1 text-lg font-bold">Beneficios activos</h2>
            <p className="mt-1 text-xs text-slate-400">
              Explora promociones vigentes con foto de cada comercio afiliado.
            </p>
          </Link>
        </section>
      </main>
    </div>
  );
}