'use client';

import { useState, useEffect, useRef } from 'react';
import { X, ChevronRight, ChevronLeft, Zap } from 'lucide-react';

interface TourStep {
  targetId: string;
  title: string;
  description: string;
  position: 'right' | 'left' | 'bottom' | 'top';
}

const TOUR_STEPS: TourStep[] = [
  {
    targetId: 'tour-sidebar',
    title: '👋 ¡Bienvenido a Thaliba!',
    description: 'Aquí están tus proyectos. La IA los crea automáticamente cuando le hablas. Puedes tener tantos como necesites — restaurantes, negocios, clientes...',
    position: 'right',
  },
  {
    targetId: 'tour-chat-input',
    title: '💬 Habla con la IA',
    description: 'Escribe en lenguaje natural. Di cosas como "Tengo una reunión con el cliente mañana a las 3pm" o "Crea una tarea urgente de diseñar el logo". La IA lo organiza todo.',
    position: 'right',
  },
  {
    targetId: 'tour-tab-notes',
    title: '📋 Notas del Proyecto',
    description: 'Las credenciales, contactos, acuerdos y cualquier nota importante se guardan aquí de forma organizada en tarjetas visuales. Puedes pedirle a la IA que te diga qué hay guardado.',
    position: 'bottom',
  },
  {
    targetId: 'tour-tab-kanban',
    title: '🗂 Kanban Board',
    description: 'Tus tareas organizadas en columnas (Pendiente → En Progreso → Terminado). Arrastra las tarjetas, filtra por urgencia, categoría o fechas. ¡Y hay confeti cuando terminas algo!',
    position: 'bottom',
  },
  {
    targetId: 'tour-tab-calendar',
    title: '🗓 Calendario',
    description: 'Visualiza todas tus fechas límite y eventos en un calendario mensual. Navega entre meses y haz clic en cualquier elemento para ver los detalles.',
    position: 'bottom',
  },
  {
    targetId: 'tour-global-view',
    title: '📊 Vista Global',
    description: '¡Esta es la función más poderosa! Vista Global te muestra las tareas y eventos de TODOS tus proyectos en un solo lugar. Perfecta para el panorama completo de tu negocio.',
    position: 'right',
  },
];

interface TourOverlayProps {
  onComplete: () => void;
}

export default function TourOverlay({ onComplete }: TourOverlayProps) {
  const [step, setStep] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const tooltipRef = useRef<HTMLDivElement>(null);

  const currentStep = TOUR_STEPS[step];
  const isLast = step === TOUR_STEPS.length - 1;

  useEffect(() => {
    const update = () => {
      const el = document.getElementById(currentStep.targetId);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setSpotlightRect(rect);

      const pad = 12;
      const tooltipW = 320;
      const tooltipH = 180;

      let style: React.CSSProperties = {};
      if (currentStep.position === 'right') {
        style = { top: rect.top, left: rect.right + pad };
      } else if (currentStep.position === 'left') {
        style = { top: rect.top, left: rect.left - tooltipW - pad };
      } else if (currentStep.position === 'bottom') {
        style = { top: rect.bottom + pad, left: rect.left + rect.width / 2 - tooltipW / 2 };
      } else {
        style = { top: rect.top - tooltipH - pad, left: rect.left + rect.width / 2 - tooltipW / 2 };
      }
      // clamp to viewport
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if ((style.left as number) + tooltipW > vw - 16) style.left = vw - tooltipW - 16;
      if ((style.left as number) < 16) style.left = 16;
      if ((style.top as number) + tooltipH > vh - 16) style.top = vh - tooltipH - 16;
      if ((style.top as number) < 16) style.top = 16;

      setTooltipStyle(style);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [step, currentStep]);

  const next = () => {
    if (isLast) onComplete();
    else setStep(s => s + 1);
  };

  const prev = () => setStep(s => Math.max(0, s - 1));

  const PAD = 8;
  const spotlightStyle: React.CSSProperties = spotlightRect ? {
    top: spotlightRect.top - PAD,
    left: spotlightRect.left - PAD,
    width: spotlightRect.width + PAD * 2,
    height: spotlightRect.height + PAD * 2,
    borderRadius: 12,
    boxShadow: '0 0 0 9999px rgba(0,0,0,0.6)',
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: 9998,
    transition: 'all 0.3s cubic-bezier(0.4,0,0.2,1)',
  } : {};

  return (
    <>
      {/* Dark overlay behind spotlight (clickable skip) */}
      <div
        className="fixed inset-0 z-[9997]"
        style={{ background: 'transparent' }}
        onClick={onComplete}
      />

      {/* Spotlight cutout */}
      {spotlightRect && <div style={spotlightStyle} />}

      {/* Tooltip card */}
      <div
        ref={tooltipRef}
        className="fixed z-[9999] w-80 bg-white dark:bg-[#252526] rounded-2xl shadow-2xl border border-gray-200 dark:border-[#444] overflow-hidden"
        style={{ ...tooltipStyle, position: 'fixed' }}
      >
        {/* Header bar */}
        <div className="bg-[var(--color-primary)] px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-white text-[15px] leading-snug">{currentStep.title}</h3>
          </div>
          <button onClick={onComplete} className="text-white/70 hover:text-white transition-colors shrink-0 mt-0.5">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4">
          <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{currentStep.description}</p>
        </div>

        {/* Footer */}
        <div className="px-5 pb-4 flex items-center justify-between">
          {/* Step dots */}
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((_, i) => (
              <div
                key={i}
                className={`rounded-full transition-all ${i === step ? 'w-4 h-2 bg-[var(--color-primary)]' : 'w-2 h-2 bg-gray-200 dark:bg-[#444]'}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onComplete}
              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors px-2 py-1"
            >
              Saltar
            </button>
            {step > 0 && (
              <button
                onClick={prev}
                className="p-1.5 rounded-lg border border-gray-200 dark:border-[#444] text-gray-500 hover:bg-gray-50 dark:hover:bg-[#333] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={next}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--color-primary)] text-white text-sm font-medium hover:bg-[var(--color-primary-hover)] transition-colors"
            >
              {isLast ? (
                <><Zap className="w-3.5 h-3.5" /> ¡Listo!</>
              ) : (
                <>Siguiente <ChevronRight className="w-3.5 h-3.5" /></>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
