'use client';

import { useState } from 'react';

export function GaleriaComercio({
  nombre,
  fotos,
}: {
  nombre: string;
  fotos: string[];
}) {
  const [rotas, setRotas] = useState<Record<number, boolean>>({});

  const visibles = fotos
    .map((url, idx) => ({ url, idx }))
    .filter(({ url, idx }) => Boolean(url) && !rotas[idx]);

  if (visibles.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
        Galería
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {visibles.map(({ url, idx }) => (
          <img
            key={`${url}-${idx}`}
            src={url}
            alt={`${nombre} foto ${idx + 1}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setRotas((prev) => ({ ...prev, [idx]: true }))}
            className="h-32 w-full rounded-2xl border border-slate-800 bg-[#070c12] object-cover"
          />
        ))}
      </div>
    </div>
  );
}