'use client';

import { useEffect, useRef, useState } from 'react';

type QrScannerBoxProps = {
  onDetected: (codigo: string) => void;
};

type BarcodeDetectorInstance = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

type BarcodeDetectorConstructor = new (options?: {
  formats?: string[];
}) => BarcodeDetectorInstance;

function extraerCodigoPase(raw: string): string {
  const trimmed = raw.trim();

  try {
    const url = new URL(trimmed);
    const paramCodigo = url.searchParams.get('codigo');
    if (paramCodigo) {
      return paramCodigo.trim().toUpperCase();
    }
  } catch {
    // No es URL: buscar patrón CC-XXXX o usar texto directo
  }

  const match = trimmed.match(/CC-[A-Z0-9-]+/i);
  return (match ? match[0] : trimmed).toUpperCase();
}

export function QrScannerBox({ onDetected }: QrScannerBoxProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectingRef = useRef(false);

  const [activo, setActivo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  function detenerCamara() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectingRef.current = false;
    setActivo(false);
  }

  async function iniciarCamara() {
    setAviso(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setAviso('Este navegador no soporta cámara directa. Usa "Subir foto QR" o ingresa el código.');
      return;
    }

    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;

    if (!DetectorCtor) {
      setAviso(
        'Lectura automática no disponible aquí. Usa "Subir foto QR" o escribe el código.'
      );
      return;
    }

    try {
      detenerCamara();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      streamRef.current = stream;
      setActivo(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const detector = new DetectorCtor({ formats: ['qr_code'] });

      const tick = async () => {
        if (!videoRef.current || !streamRef.current) return;

        if (videoRef.current.readyState >= 2 && !detectingRef.current) {
          detectingRef.current = true;
          try {
            const codes = await detector.detect(videoRef.current);
            const first = codes[0]?.rawValue;
            if (first) {
              const codigo = extraerCodigoPase(first);
              detenerCamara();
              onDetected(codigo);
              return;
            }
          } catch {
            // Reintentar en el siguiente frame
          } finally {
            detectingRef.current = false;
          }
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      detenerCamara();
      setAviso('No se pudo abrir la cámara. Revisa permisos o usa el código manual.');
    }
  }

  async function leerDesdeArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAviso(null);

    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
    ).BarcodeDetector;

    if (!DetectorCtor) {
      setAviso('No se puede decodificar la imagen en este navegador. Escribe el código.');
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new DetectorCtor({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();

      const first = codes[0]?.rawValue;
      if (first) {
        onDetected(extraerCodigoPase(first));
      } else {
        setAviso('No se detectó un QR legible en la imagen.');
      }
    } catch {
      setAviso('Error al procesar la imagen del QR.');
    } finally {
      e.target.value = '';
    }
  }

  useEffect(() => {
    return () => detenerCamara();
  }, []);

  return (
    <div className="rounded-2xl border border-emerald-500/35 bg-slate-950/90 p-3.5 space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#070c12] aspect-[16/9] flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${activo ? 'block' : 'hidden'}`}
        />

        {activo && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-36 w-36 rounded-xl border-2 border-emerald-400/80 shadow-[0_0_0_9999px_rgba(7,12,18,0.45)]" />
          </div>
        )}

        {!activo && (
          <div className="px-4 text-center space-y-1">
            <p className="text-xs font-semibold text-emerald-300">
              Encuadra el código QR Identicard
            </p>
            <p className="text-[11px] text-slate-400">
              Cámara trasera, imagen guardada o ingreso manual abajo
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {!activo ? (
          <button
            type="button"
            onClick={iniciarCamara}
            className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            Activar cámara QR
          </button>
        ) : (
          <button
            type="button"
            onClick={detenerCamara}
            className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            Detener cámara
          </button>
        )}

        <label className="cursor-pointer rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-slate-500">
          Subir foto QR
          <input
            type="file"
            accept="image/*"
            onChange={leerDesdeArchivo}
            className="hidden"
          />
        </label>
      </div>

      {aviso && <p className="text-xs text-amber-300">{aviso}</p>}
    </div>
  );
}