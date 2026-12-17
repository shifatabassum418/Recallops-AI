import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../../types/incident';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const Icon =
            toast.variant === 'success'
              ? CheckCircle2
              : toast.variant === 'warning' || toast.variant === 'error'
                ? AlertCircle
                : Info;

          const accentClass =
            toast.variant === 'success'
              ? 'border-[#42D6A0]/40 text-[#42D6A0]'
              : toast.variant === 'warning' || toast.variant === 'error'
                ? 'border-[#D85BBD]/45 text-[#D85BBD]'
                : 'border-[#55D6E5]/40 text-[#55D6E5]';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.22 }}
              className={`pointer-events-auto glass-panel flex items-start gap-3 rounded-2xl border p-3.5 ${accentClass}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#F8F5FF]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#B9ADC9]">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(toast.id)}
                className="rounded-lg p-1 text-[#B9ADC9] transition-colors hover:bg-white/5 hover:text-[#F8F5FF]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
