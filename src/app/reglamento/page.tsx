import Link from 'next/link';

type SeccionReglamento = {
  id: string;
  numero: string;
  titulo: string;
  contenido: string[];
};

const SECCIONES: SeccionReglamento[] = [
  {
    id: 'condiciones-ingreso',
    numero: '01',
    titulo: 'Condiciones de ingreso',
    contenido: [
      'Pueden solicitar su ingreso como Miembros del Club Catacaos todas las personas naturales mayores de edad que acepten el presente reglamento y completen su registro con datos veraces.',
      'El Club contempla tres categorías de membresía: Miembro Fundador (primeros 100 integrantes con reconocimiento permanente), Miembro Activo (afiliado con membresía vigente) y Miembro Premium (con acceso a experiencias y ventajas adicionales).',
      'La afiliación queda activa una vez verificado el pago correspondiente a través de los canales oficiales del Club.',
      'Los establecimientos que forman parte de la red comercial se denominan Negocios Aliados Club Catacaos, diferenciándose claramente de los miembros del Club.',
    ],
  },
  {
    id: 'derechos-obligaciones',
    numero: '02',
    titulo: 'Derechos y obligaciones',
    contenido: [
      'Derechos: recibir su carnet digital QR, acceder a los beneficios comerciales vigentes, participar en las 6 áreas del Club (Beneficios, Social, Cultura, Deporte y Bienestar, Empresarial, y Turismo y Experiencias), asistir a la agenda de actividades y acumular sellos en su Pasaporte de Experiencias.',
      'Obligaciones: brindar información personal actualizada, respetar las normas de convivencia, presentar su carnet digital vigente al solicitar beneficios y mantener una conducta respetuosa hacia otros miembros, organizadores y Negocios Aliados.',
      'El Miembro del Club reconoce que el Club Catacaos facilita la conexión y beneficios, sin sustituir la relación comercial directa entre el miembro y cada Negocio Aliado.',
    ],
  },
  {
    id: 'vigencia-anual',
    numero: '03',
    titulo: 'Vigencia anual y planes',
    contenido: [
      'La membresía regular del Club Catacaos se ofrece en dos modalidades: Pase de 15 días y Membresía Anual (365 días calendario), contados a partir de la fecha de aprobación del pago.',
      'En el caso de los Miembros Fundadores, el reconocimiento y número de fundador tienen carácter permanente, mientras que el acceso a beneficios comerciales activos requiere mantener su membresía vigente.',
      'La renovación es voluntaria y puede gestionarse desde la sección Mi Carnet QR antes o después del vencimiento. No existen cargos automáticos sin consentimiento del titular.',
    ],
  },
  {
    id: 'uso-carnet-digital',
    numero: '04',
    titulo: 'Uso del carnet digital',
    contenido: [
      'El carnet digital con código QR es personal e intransferible. Identifica al titular y acredita la vigencia de su membresía ante los Negocios Aliados y en los eventos del Club.',
      'Está prohibido compartir capturas, prestar, alquilar, vender o duplicar el código QR para el uso de terceros. En caso de sospecha de uso indebido, el Club o el Negocio Aliado podrá solicitar un documento de identidad para validar la titularidad.',
      'En caso de pérdida de acceso a su cuenta, el miembro deberá comunicarlo de inmediato para su actualización o revocación preventiva.',
    ],
  },
  {
    id: 'condiciones-beneficios',
    numero: '05',
    titulo: 'Condiciones de los beneficios',
    contenido: [
      'Los descuentos, cortesías y promociones publicadas en Club Catacaos son otorgados directamente por cada Negocio Aliado bajo las condiciones, horarios y restricciones indicadas en su ficha.',
      'Para hacer efectivo un beneficio, el miembro debe presentar su carnet digital vigente antes de solicitar el cierre de cuenta o emisión del comprobante.',
      'Salvo que se indique expresamente lo contrario, los beneficios no son acumulables con otras promociones, días festivos especiales ni canjeables por dinero en efectivo.',
    ],
  },
  {
    id: 'participacion-eventos',
    numero: '06',
    titulo: 'Participación en eventos y agenda',
    contenido: [
      'El Club desarrolla una agenda propia compuesta por actividades semanales, encuentros mensuales, grandes eventos trimestrales, encuentros empresariales semestrales y una celebración anual.',
      'Algunos eventos requieren inscripción previa, aforo limitado o entrada diferenciada entre Miembros del Club y público general.',
      'Al participar en actividades, rutas, talleres o eventos presenciales, el asistente acepta seguir las indicaciones de seguridad del equipo organizador y respetar los horarios establecidos.',
    ],
  },
  {
    id: 'conducta-convivencia',
    numero: '07',
    titulo: 'Conducta y convivencia',
    contenido: [
      'Todos los espacios del Club —presenciales y digitales— se rigen por el respeto mutuo, la inclusión, la buena fe y la promoción de la identidad cultural, social y empresarial de Catacaos.',
      'No se tolerarán conductas de acoso, discriminación, violencia verbal o física, suplantación de identidad, fraude, publicidad no autorizada ni faltas de respeto hacia miembros, personal o Negocios Aliados.',
    ],
  },
  {
    id: 'proteccion-datos',
    numero: '08',
    titulo: 'Protección de datos personales',
    contenido: [
      'Club Catacaos recopila y trata los datos personales proporcionados durante la afiliación únicamente para gestionar la membresía, validar el carnet QR, registrar canjes o sellos de experiencias y enviar comunicaciones relacionadas con las actividades del Club.',
      'Los datos no serán vendidos a terceros. El tratamiento se realiza conforme a la normativa vigente de protección de datos personales en el Perú (Ley N.° 29733 y su reglamento).',
      'El miembro puede solicitar en cualquier momento la actualización, rectificación o eliminación de sus datos a través de los canales oficiales de atención.',
    ],
  },
  {
    id: 'reclamos-controversias',
    numero: '09',
    titulo: 'Reclamos y solución de controversias',
    contenido: [
      'Cualquier duda, observación o reclamo relacionado con la membresía, el funcionamiento de la plataforma o la aplicación de un beneficio deberá comunicarse primero por los canales oficiales de Club Catacaos, indicando el código de carnet y el detalle del caso.',
      'El Club actuará de buena fe como mediador informativo frente a los Negocios Aliados para procurar una solución rápida y justa.',
      'De persistir una controversia que no pueda resolverse de manera directa, las partes se someten a los mecanismos legales y jurisdicción competentes en la provincia de Piura, Perú.',
    ],
  },
  {
    id: 'suspension-cancelacion',
    numero: '10',
    titulo: 'Suspensión o cancelación de membresías',
    contenido: [
      'La membresía podrá ser suspendida temporalmente o cancelada de forma definitiva en caso de incumplimiento grave de este reglamento, uso fraudulento del carnet QR, suministro de comprobantes de pago falsos o conductas que atenten contra la convivencia del Club.',
      'El miembro también podrá solicitar la baja voluntaria de su cuenta en cualquier momento. La cancelación por sanción o baja voluntaria no genera obligación de reembolso por el periodo ya transcurrido.',
      'Club Catacaos se reserva el derecho de actualizar este reglamento para mejorar el funcionamiento del programa; cualquier cambio será publicado en esta misma página con su fecha de actualización.',
    ],
  },
];

export default function ReglamentoPage() {
  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Documento oficial · Versión 1.0
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Reglamento de Membresía
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Club Catacaos · Última actualización: diciembre de 2026
            </p>
          </div>

          <div className="flex gap-2 text-xs">
            <Link
              href="/pasaporte"
              className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-2 font-semibold text-teal-200 hover:bg-teal-500/20"
            >
              Mi Carnet QR
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Inicio
            </Link>
          </div>
        </header>

        {/* Índice rápido */}
        <nav className="rounded-2xl border border-slate-800 bg-[#111c23] p-5">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-300">
            Contenido del reglamento
          </h2>
          <div className="grid gap-2 text-xs sm:grid-cols-2">
            {SECCIONES.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="flex items-center gap-2 rounded-lg border border-slate-800/80 bg-[#0b1318] px-3 py-2 text-slate-200 transition hover:border-teal-400/50 hover:text-teal-200"
              >
                <span className="font-mono text-[11px] font-bold text-teal-400">
                  {sec.numero}
                </span>
                <span>{sec.titulo}</span>
              </a>
            ))}
          </div>
        </nav>

        {/* Artículos / Secciones */}
        <div className="space-y-4">
          {SECCIONES.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-6 space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5 sm:p-6"
            >
              <div className="flex items-center gap-2.5 border-b border-slate-800 pb-2.5">
                <span className="rounded-lg border border-teal-400/35 bg-teal-500/10 px-2 py-0.5 font-mono text-xs font-bold text-teal-300">
                  {sec.numero}
                </span>
                <h2 className="text-base font-bold text-white sm:text-lg">
                  {sec.titulo}
                </h2>
              </div>

              <div className="space-y-2.5 text-sm leading-relaxed text-slate-300">
                {sec.contenido.map((parrafo, idx) => (
                  <p key={idx}>{parrafo}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Pie de página con acción */}
        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-500/30 bg-teal-950/20 p-5 text-xs">
          <p className="text-slate-300">
            Al activar o renovar tu carnet en{' '}
            <strong className="text-white">Club Catacaos</strong>, declaras haber
            leído y aceptado este reglamento.
          </p>
          <Link
            href="/pasaporte"
            className="rounded-xl bg-teal-400 px-4 py-2.5 font-bold text-slate-950 hover:bg-teal-300"
          >
            Ir a Mi Carnet QR
          </Link>
        </footer>
      </div>
    </main>
  );
}