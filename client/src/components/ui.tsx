import { createContext, useContext, useState, useCallback, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { X, Check, AlertTriangle, Loader2, Inbox } from 'lucide-react';
import { formatMoney } from '@shared/money';
import { useI18n } from '../i18n';

// --- Buttons ---------------------------------------------------------------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};
export function Button({ variant = 'secondary', loading, className = '', children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button className={`${VARIANT_CLASS[variant]} ${className}`} disabled={rest.disabled || loading} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

// --- Card ------------------------------------------------------------------
export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`card ${className}`}>{children}</div>;
}

// --- Form primitives -------------------------------------------------------
export function Field({ label, error, required, hint, children }: { label?: string; error?: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      {label && (
        <span className="flex items-center gap-1 text-sm font-medium text-text">
          {label}
          {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {hint && !error && <span className="block text-xs text-text-muted">{hint}</span>}
      {error && <span className="block text-xs text-danger">{error}</span>}
    </label>
  );
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input-base ${props.className ?? ''}`} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`input-base min-h-[80px] ${props.className ?? ''}`} />;
}
export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={`input-base ${props.className ?? ''}`}>
      {children}
    </select>
  );
}

// --- Money -----------------------------------------------------------------
export function Money({ minor, className = '', signed, decimals }: { minor: number | null | undefined; className?: string; signed?: boolean; decimals?: number }) {
  const { locale } = useI18n();
  const value = typeof minor === 'number' ? minor : 0;
  const tone = value < 0 ? 'text-danger' : signed && value > 0 ? 'text-success' : '';
  return <span className={`tnum whitespace-nowrap ${tone} ${className}`}>{formatMoney(value, locale, { signed, decimals })}</span>;
}

// --- Status badge ----------------------------------------------------------
const STATUS_TONE: Record<string, string> = {
  actif: 'success',
  signe: 'success',
  approuve: 'success',
  approuvee: 'success',
  termine: 'info',
  terminee: 'info',
  payee: 'success',
  paye: 'success',
  publiee: 'success',
  resolue: 'success',
  en_cours: 'info',
  en_validation: 'warning',
  attente_signature: 'warning',
  en_attente: 'warning',
  partiellement_payee: 'warning',
  partiellement_paye: 'warning',
  en_retard: 'danger',
  bloquee: 'danger',
  refusee: 'danger',
  annule: 'muted',
  annulee: 'muted',
  archive: 'muted',
  inactif: 'muted',
  suspendu: 'danger',
  prospect: 'info',
  nouvelle: 'info',
  brouillon: 'muted',
};
const TONE_CLASS: Record<string, string> = {
  success: 'bg-success/12 text-success',
  info: 'bg-info/12 text-info',
  warning: 'bg-warning/15 text-warning',
  danger: 'bg-danger/12 text-danger',
  muted: 'bg-text-muted/12 text-text-muted',
};
export function StatusBadge({ status }: { status: string | null | undefined }) {
  const { tStatus } = useI18n();
  if (!status) return <span className="text-text-muted">—</span>;
  const tone = STATUS_TONE[status] ?? 'muted';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASS[tone]}`}>
      {tStatus(status)}
    </span>
  );
}

// --- Page header -----------------------------------------------------------
export function PageHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: string; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        {icon && <div className="flex h-11 w-11 items-center justify-center rounded-card bg-primary/10 text-primary">{icon}</div>}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text">{title}</h1>
          {subtitle && <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// --- Stat card -------------------------------------------------------------
export function StatCard({ label, value, hint, tone = 'default', icon }: { label: string; value: ReactNode; hint?: string; tone?: 'default' | 'primary' | 'danger' | 'warning' | 'info'; icon?: ReactNode }) {
  const toneRing: Record<string, string> = {
    default: '',
    primary: 'text-primary',
    danger: 'text-danger',
    warning: 'text-warning',
    info: 'text-info',
  };
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm text-text-muted">{label}</span>
        {icon && <span className={`${toneRing[tone]} opacity-80`}>{icon}</span>}
      </div>
      <div className={`mt-2 text-2xl font-semibold tracking-tight ${toneRing[tone]}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-text-muted">{hint}</div>}
    </Card>
  );
}

// --- Empty / Loading / Error states ----------------------------------------
export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-card border border-dashed border-border bg-surface/50 px-6 py-14 text-center">
      <Inbox className="h-10 w-10 text-text-muted/60" aria-hidden />
      <div>
        <p className="font-medium text-text">{title}</p>
        {hint && <p className="mt-1 text-sm text-text-muted">{hint}</p>}
      </div>
      {action}
    </div>
  );
}
export function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`h-5 w-5 animate-spin text-text-muted ${className}`} aria-hidden />;
}
export function LoadingBlock() {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-text-muted">
      <Spinner /> {t('common.loading')}
    </div>
  );
}

// --- Drawer ----------------------------------------------------------------
export function Drawer({ open, onClose, title, children, footer, width = 'max-w-xl' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; width?: string }) {
  const { dir } = useI18n();
  if (!open) return null;
  const side = dir === 'rtl' ? 'left-0' : 'right-0';
  const translate = dir === 'rtl' ? 'animate-[slideInL_.26s_ease-out]' : 'animate-[slideInR_.26s_ease-out]';
  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/40 animate-[fadeIn_.18s_ease-out]" onClick={onClose} />
      <div className={`absolute ${side} top-0 flex h-full w-full ${width} flex-col bg-surface shadow-2xl ${translate}`}>
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold text-text">{title}</h2>
          <button className="btn-ghost -mr-2 p-2" onClick={onClose} aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-border px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// --- Confirm dialog + Toasts (context) -------------------------------------
interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}
interface ToastCtx {
  push: (message: string, tone?: Toast['tone']) => void;
}
const ToastContext = createContext<ToastCtx | null>(null);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-4 end-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2 rounded-control px-4 py-2.5 text-sm text-white shadow-lg animate-[slideInUp_.2s_ease-out] ${
              t.tone === 'error' ? 'bg-danger' : t.tone === 'info' ? 'bg-info' : 'bg-primary'
            }`}
            role="status"
          >
            {t.tone === 'error' ? <AlertTriangle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export function useToast(): ToastCtx {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
