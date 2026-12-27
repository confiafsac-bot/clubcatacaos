export type OfertaComercio = {
  id: string;
  comercio_id: string;
  titulo: string;
  descripcion?: string | null;
  tipo: 'porcentaje_cuenta' | 'item_gratis' | 'precio_fijo' | 'combo';
  valor: number;
  item_objetivo?: string | null;
  dias_semana: number[];
  hora_inicio: string;
  hora_fin: string;
  stock_maximo?: number | null;
  canjes_realizados: number;
  activa: boolean;
};

export type EvaluacionOferta = {
  vigente: boolean;
  motivo?: string;
  horaLima: string;
  diaSemanaLima: number;
};

function parseMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function obtenerHoraLima(fecha = new Date()): {
  diaSemanaLima: number;
  horaLima: string;
  minutosLima: number;
} {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(fecha);

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const wd = partes.find((p) => p.type === 'weekday')?.value ?? 'Sun';
  const hour = partes.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = partes.find((p) => p.type === 'minute')?.value ?? '00';

  const diaSemanaLima = weekdayMap[wd] ?? 0;
  const horaLima = `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
  return {
    diaSemanaLima,
    horaLima,
    minutosLima: parseMinutos(horaLima),
  };
}

export function evaluarVigenciaOferta(
  oferta: OfertaComercio,
  fecha = new Date()
): EvaluacionOferta {
  const { diaSemanaLima, horaLima, minutosLima } = obtenerHoraLima(fecha);

  if (!oferta.activa) {
    return { vigente: false, motivo: 'La oferta está inactiva.', horaLima, diaSemanaLima };
  }

  if (!Array.isArray(oferta.dias_semana) || !oferta.dias_semana.includes(diaSemanaLima)) {
    return {
      vigente: false,
      motivo: 'La oferta no aplica hoy en America/Lima.',
      horaLima,
      diaSemanaLima,
    };
  }

  const inicio = parseMinutos(oferta.hora_inicio);
  const fin = parseMinutos(oferta.hora_fin);
  const dentroHorario =
    inicio <= fin
      ? minutosLima >= inicio && minutosLima <= fin
      : minutosLima >= inicio || minutosLima <= fin;

  if (!dentroHorario) {
    return {
      vigente: false,
      motivo: `Fuera de horario (${oferta.hora_inicio} - ${oferta.hora_fin}, hora Lima: ${horaLima}).`,
      horaLima,
      diaSemanaLima,
    };
  }

  if (
    typeof oferta.stock_maximo === 'number' &&
    oferta.stock_maximo >= 0 &&
    oferta.canjes_realizados >= oferta.stock_maximo
  ) {
    return {
      vigente: false,
      motivo: 'Se agotó el stock promocional de esta oferta.',
      horaLima,
      diaSemanaLima,
    };
  }

  return { vigente: true, horaLima, diaSemanaLima };
}