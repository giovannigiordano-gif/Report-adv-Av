import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "shine ring-focus inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all duration-300 ease-[var(--ease-out)] disabled:opacity-50 aria-busy:disabled:opacity-100 aria-busy:cursor-progress disabled:pointer-events-none active:scale-[0.97] whitespace-nowrap",
  {
    variants: {
      variant: {
        primary: "bg-gradient-to-b from-royal to-navy text-white shadow-[0_8px_20px_-8px_rgba(1,53,112,.7)] hover:-translate-y-px hover:shadow-[0_12px_24px_-8px_rgba(1,53,112,.8)]",
        gold: "bg-gradient-to-b from-[#F6D25A] to-gold text-navy shadow-[0_8px_20px_-8px_rgba(238,193,43,.9)] hover:-translate-y-px",
        outline: "border border-line bg-white text-navy hover:border-navy/40 hover:bg-cream-soft",
        ghost: "text-slate hover:bg-black/5",
        danger: "bg-negative text-white hover:brightness-95",
      },
      size: { sm: "h-8 px-3", md: "h-10 px-4", lg: "h-12 px-6 text-base" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>;
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...p }, ref) => (
  <button ref={ref} data-magnet className={cn(button({ variant, size }), className)} {...p} />
));
Button.displayName = "Button";
export const buttonClass = (v?: VariantProps<typeof button>["variant"], s?: VariantProps<typeof button>["size"], extra?: string) => cn(button({ variant: v, size: s }), extra);

const field = "w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink placeholder:text-mist/70 focus:border-royal focus:ring-2 focus:ring-royal/20 outline-none transition";
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(field, "h-10", className)} {...p} />
));
Input.displayName = "Input";
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(field, "py-2.5 leading-relaxed", className)} {...p} />
));
Textarea.displayName = "Textarea";
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(field, "h-10 pr-8 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%238793A8%22 stroke-width=%223%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-no-repeat bg-[right_12px_center]", className)} {...p} />
));
Select.displayName = "Select";

export function Label({ children, hint, className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement> & { hint?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)} {...p}>
      <span className="block text-xs font-semibold text-slate">{children}</span>
      {hint ? <span className="block text-[11px] text-mist -mt-0.5">{hint}</span> : null}
    </label>
  );
}
export const Field = ({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) => (
  <div className={cn("space-y-1.5", className)}>
    <div className="text-xs font-semibold text-slate">{label}</div>
    {children}
    {hint ? <div className="text-[11px] text-mist">{hint}</div> : null}
  </div>
);

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("surface", className)} {...p} />
);

export function Badge({ tone = "neutral", className, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "navy" | "gold" | "good" | "bad" | "warn" }) {
  const tones = {
    neutral: "bg-neutral-soft text-slate", navy: "bg-navy text-white", gold: "bg-gold/25 text-navy",
    good: "bg-positive-soft text-positive", bad: "bg-negative-soft text-negative", warn: "bg-warning-soft text-warning",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold", tones[tone], className)} {...p} />;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-3xl sm:text-4xl text-navy leading-none">{title}</h1>
        {subtitle ? <p className="mt-2 text-sm text-slate">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export const SectionTitle = ({ children, sub, id, n }: { children: React.ReactNode; sub?: string; id?: string; n?: string }) => (
  <div id={id} className="mb-4 mt-12 first:mt-0">
    <div className="flex items-baseline gap-3">
      {n ? <span className="font-display text-sm text-gold tabular drop-shadow-[0_1px_0_rgba(1,53,112,.15)]">{n}</span> : <span className="h-1 w-4 translate-y-[-3px] rounded-full bg-gold" />}
      <h2 className="text-2xl sm:text-[1.7rem] leading-none text-navy">{children}</h2>
      <span className="hairline ml-2 hidden flex-1 sm:block" />
    </div>
    {sub ? <p className="mt-2 text-[13px] text-slate/80">{sub}</p> : null}
  </div>
);

export function Notice({ tone = "warn", title, children }: { tone?: "warn" | "bad" | "good" | "info"; title?: string; children: React.ReactNode }) {
  const t = { warn: "bg-warning-soft border-[#F0DDA6] text-warning", bad: "bg-negative-soft border-[#F2C0BC] text-negative", good: "bg-positive-soft border-[#B8E2C8] text-positive", info: "bg-sky/15 border-sky/40 text-navy" }[tone];
  return (
    <div className={cn("rounded-xl border px-4 py-3 text-sm", t)}>
      {title ? <div className="font-bold">{title}</div> : null}
      <div className="text-slate text-[13px] leading-relaxed mt-0.5">{children}</div>
    </div>
  );
}
