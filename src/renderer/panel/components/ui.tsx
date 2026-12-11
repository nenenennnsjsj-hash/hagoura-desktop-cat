import type { ReactNode } from 'react';

export function Card(props: { children: ReactNode; className?: string }): JSX.Element {
  return <div className={`card p-6 ${props.className ?? ''}`}>{props.children}</div>;
}

export function SectionTitle(props: { children: ReactNode; sub?: string }): JSX.Element {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-bold text-[#3d2b2f]">{props.children}</h2>
      {props.sub ? <p className="text-sm text-[#8d7b7f] mt-0.5">{props.sub}</p> : null}
    </div>
  );
}

export function StatCard(props: {
  label: string;
  value: number;
  icon: string;
  tint: string;
}): JSX.Element {
  return (
    <div className="card p-5 flex items-center gap-4">
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl"
        style={{ background: props.tint }}
      >
        {props.icon}
      </div>
      <div className="flex-1">
        <div className="text-xs font-semibold uppercase tracking-wide text-[#8d7b7f]">
          {props.label}
        </div>
        <div className="text-2xl font-bold text-[#3d2b2f]">{Math.round(props.value)}</div>
        <div className="mt-1.5 h-1.5 rounded-full bg-[#f1e9dd] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, Math.max(0, props.value))}%`, background: '#7a2c3e' }}
          />
        </div>
      </div>
    </div>
  );
}

export function Slider(props: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}): JSX.Element {
  return (
    <label className="block">
      <div className="flex justify-between items-baseline mb-2">
        <span className="text-sm font-semibold text-[#3d2b2f]">{props.label}</span>
        <span className="text-sm font-bold text-[#7a2c3e]">
          {Math.round(props.value)}
          {props.suffix ?? ''}
        </span>
      </div>
      <input
        type="range"
        min={props.min ?? 0}
        max={props.max ?? 100}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function Toggle(props: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <div className="text-sm font-semibold text-[#3d2b2f]">{props.label}</div>
        {props.description ? (
          <div className="text-xs text-[#8d7b7f] mt-0.5">{props.description}</div>
        ) : null}
      </div>
      <button
        role="switch"
        aria-checked={props.checked}
        onClick={() => props.onChange(!props.checked)}
        className={`relative w-12 h-7 rounded-full transition-colors duration-200 shrink-0 ${
          props.checked ? 'bg-[#7a2c3e]' : 'bg-[#d8ccc2]'
        }`}
      >
        <span
          className="absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all duration-200"
          style={{ left: props.checked ? '26px' : '4px' }}
        />
      </button>
    </div>
  );
}

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost';
  className?: string;
}): JSX.Element {
  return (
    <button
      className={`btn btn-${props.variant ?? 'primary'} ${props.className ?? ''}`}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );
}

export function TextInput(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
}): JSX.Element {
  return (
    <label className="block">
      <div className="text-sm font-semibold text-[#3d2b2f] mb-2">{props.label}</div>
      <input
        type="text"
        value={props.value}
        maxLength={props.maxLength ?? 32}
        onChange={(e) => props.onChange(e.target.value)}
        className="w-full px-4 py-2.5 rounded-2xl border border-[rgba(122,44,62,0.15)] bg-[#faf6f0] text-[#3d2b2f] font-medium outline-none focus:border-[#7a2c3e] transition-colors"
      />
    </label>
  );
}
