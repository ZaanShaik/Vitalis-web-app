import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Database,
  Info,
  ShieldAlert,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type { ClinicalStatusResult, ClinicalTone } from "../types/vitalis";

export interface TrendPoint {
  label: string;
  value: number;
  secondaryValue?: number | null;
  detailText: string;
}

export const TONE_STYLES: Record<
  ClinicalTone,
  {
    bg: string;
    border: string;
    text: string;
    accent: string;
  }
> = {
  OK: {
    bg: "bg-[#E4EFE9]",
    border: "border-[#266F4B]/30",
    text: "text-[#174B31]",
    accent: "#266F4B",
  },
  WATCH: {
    bg: "bg-[#F8EEDB]",
    border: "border-[#B46A00]/30",
    text: "text-[#754400]",
    accent: "#B46A00",
  },
  ALERT: {
    bg: "bg-[#FCE6E8]",
    border: "border-[#CA0013]/30",
    text: "text-[#8C000E]",
    accent: "#CA0013",
  },
  INFO: {
    bg: "bg-[#E6ECEA]",
    border: "border-[#56645C]/30",
    text: "text-[#2E3A32]",
    accent: "#56645C",
  },
};

export const SophisticatedCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <div className={`vitalis-card rounded-[24px] p-5 sm:p-6 ${className}`}>{children}</div>
);

export const SophisticatedNestedCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = "", onClick }) =>
  onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`vitalis-nested-card w-full rounded-[20px] p-4 text-left transition-all hover:border-[#56645C]/50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA0013] ${className}`}
    >
      {children}
    </button>
  ) : (
    <div className={`vitalis-nested-card rounded-[20px] p-4 ${className}`}>{children}</div>
  );

export const CharcoalHeroCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <div className={`vitalis-charcoal-card rounded-[26px] p-5 sm:p-7 text-white ${className}`}>
    {children}
  </div>
);

export const SectionKicker: React.FC<{ children: React.ReactNode; dark?: boolean }> = ({
  children,
  dark = false,
}) => (
  <div
    className={`text-[11px] font-bold uppercase tracking-[0.14em] ${
      dark ? "text-[#B7C6C2]" : "text-[#56645C]"
    }`}
  >
    {children}
  </div>
);

export const ScreenDisplayHeader: React.FC<{
  kicker?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ kicker, title, subtitle, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {kicker ? <SectionKicker>{kicker}</SectionKicker> : null}
      <h1 className="mt-1 text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#171E19]">
        {title}
      </h1>
      {subtitle ? (
        <p className="mt-1 text-sm text-[#56645C] leading-relaxed">{subtitle}</p>
      ) : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
  </div>
);

export const ClinicalStatusBadge: React.FC<{
  tone: ClinicalTone;
  label: string;
}> = ({ tone, label }) => {
  const s = TONE_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${s.bg} ${s.border} ${s.text}`}
    >
      <span
        className="h-2 w-2 rounded-sm shrink-0"
        style={{ backgroundColor: s.accent }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
};

export const VitalisPrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ children, icon, className = "", ...props }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#CA0013] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#A3000F] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA0013] ${className}`}
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const VitalisSecondaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }
> = ({ children, icon, className = "", ...props }) => (
  <button
    type="button"
    {...props}
    className={`inline-flex items-center justify-center gap-2 rounded-full border border-[#B7C6C2] bg-white px-4 py-2 text-sm font-bold text-[#171E19] transition-all hover:bg-[#E6ECEA] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171E19] ${className}`}
  >
    {icon}
    <span>{children}</span>
  </button>
);

export const GeminiConnectionBadge: React.FC<{ isOnline: boolean; compact?: boolean }> = ({
  isOnline,
  compact = false,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
      isOnline
        ? "border-[#266F4B]/30 bg-[#E4EFE9] text-[#174B31]"
        : "border-[#B46A00]/30 bg-[#F8EEDB] text-[#754400]"
    }`}
  >
    {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
    <span>
      {compact
        ? isOnline
          ? "Gemini Ready"
          : "Offline Vault"
        : isOnline
          ? "Online · Gemini AI Ready"
          : "Offline · Local Vault Only"}
    </span>
  </span>
);

export const EmergencyAlertBanner: React.FC<{
  title: string;
  guidance: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
}> = ({ title, guidance, action, onDismiss }) => (
  <div
    role="alert"
    className="rounded-[20px] border border-[#CA0013]/40 bg-[#FCE6E8] p-4 sm:p-5 text-[#171E19] shadow-sm"
  >
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CA0013] text-white">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-[#CA0013]">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#171E19]">{guidance}</p>
          {action ? <div className="mt-2.5">{action}</div> : null}
        </div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss urgent notice"
          className="rounded-lg p-1.5 text-[#8C000E] hover:bg-[#CA0013]/10"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  </div>
);

export const DemoDataBanner: React.FC<{ onClearDemo: () => void }> = ({ onClearDemo }) => (
  <div className="flex flex-col gap-3 rounded-[20px] border border-[#B46A00]/35 bg-[#F8EEDB] p-4 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-start gap-3">
      <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#B46A00]" />
      <div>
        <div className="text-sm font-extrabold text-[#754400]">
          Sample Demonstration Data Active
        </div>
        <p className="text-xs text-[#754400]/90">
          All numbers shown belong to a fictional sample profile (Alex Mercer) so you can inspect
          every chart and report flow safely.
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={onClearDemo}
      className="shrink-0 rounded-full border border-[#B46A00]/40 bg-white px-4 py-1.5 text-xs font-bold text-[#754400] hover:bg-[#FCE6E8] hover:border-[#CA0013]/40 hover:text-[#CA0013] transition-colors"
    >
      Clear Sample Data
    </button>
  </div>
);

export const EmptyStateCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <SophisticatedNestedCard className="py-8 text-center">
    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6ECEA] text-[#171E19]">
      {icon}
    </div>
    <h3 className="mt-3 text-base font-extrabold text-[#171E19]">{title}</h3>
    <p className="mx-auto mt-1.5 max-w-md text-sm text-[#56645C]">{description}</p>
    {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
  </SophisticatedNestedCard>
);

export const MedicalSafetyFooter: React.FC<{ isDemo: boolean }> = ({ isDemo }) => (
  <footer className="rounded-[20px] border border-[#B7C6C2]/40 bg-white/70 px-4 py-3 text-xs text-[#56645C]">
    <div className="flex items-start gap-2">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#56645C]" />
      <p className="leading-relaxed">
        Vitalis organizes personal health measurements and verified lab reports for educational
        reference and consultation preparation. It does not diagnose medical conditions, prescribe
        medications, or replace professional clinical judgement.
        {isDemo ? " Currently displaying fictional demonstration records." : ""}
      </p>
    </div>
  </footer>
);

export const ConfirmDeleteDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel = "Delete", onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171E19]/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl border border-[#B7C6C2]/40">
        <div className="flex items-center gap-3 text-[#CA0013]">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <h3 className="text-lg font-extrabold text-[#171E19]">{title}</h3>
        </div>
        <p className="mt-2.5 text-sm text-[#56645C] leading-relaxed">{description}</p>
        <div className="mt-6 flex justify-end gap-2.5">
          <VitalisSecondaryButton onClick={onCancel}>Cancel</VitalisSecondaryButton>
          <VitalisPrimaryButton onClick={onConfirm}>{confirmLabel}</VitalisPrimaryButton>
        </div>
      </div>
    </div>
  );
};

export const ClinicalTrendCanvas: React.FC<{
  points: TrendPoint[];
  unit: string;
  primaryColor?: string;
  secondaryColor?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  referenceMin?: number | null;
  referenceMax?: number | null;
  thresholdLine?: number | null;
  thresholdLabel?: string | null;
  emptyMessage?: string;
}> = ({
  points,
  unit,
  primaryColor = "#CA0013",
  secondaryColor = "#56645C",
  primaryLabel = "Value",
  secondaryLabel = "Diastolic",
  referenceMin = null,
  referenceMax = null,
  thresholdLine = null,
  thresholdLabel = null,
  emptyMessage = "Not enough readings to plot a trend yet.",
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(
    points.length > 0 ? points.length - 1 : null
  );

  useEffect(() => {
    setSelectedIndex(points.length > 0 ? points.length - 1 : null);
  }, [points.length]);

  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed border-[#B7C6C2] bg-[#EEEBE3]/40 px-4 text-center text-sm text-[#56645C]">
        {emptyMessage}
      </div>
    );
  }

  const allValues: number[] = [];
  points.forEach((p) => {
    allValues.push(p.value);
    if (p.secondaryValue !== null && p.secondaryValue !== undefined) {
      allValues.push(p.secondaryValue);
    }
  });
  if (referenceMin !== null) allValues.push(referenceMin);
  if (referenceMax !== null) allValues.push(referenceMax);
  if (thresholdLine !== null) allValues.push(thresholdLine);

  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const span = Math.max(rawMax - rawMin, 1);
  const yMin = rawMin - span * 0.14;
  const yMax = rawMax + span * 0.14;

  const width = 640;
  const height = 210;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const mapX = (idx: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
  const mapY = (val: number) => padT + (1 - (val - yMin) / (yMax - yMin)) * plotH;

  const primaryPath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${mapX(idx).toFixed(1)} ${mapY(p.value).toFixed(1)}`)
    .join(" ");

  const hasSecondary = points.some((p) => p.secondaryValue !== null && p.secondaryValue !== undefined);
  const secondaryPath = hasSecondary
    ? points
        .filter((p) => p.secondaryValue !== null && p.secondaryValue !== undefined)
        .map((p) => {
          const origIdx = points.indexOf(p);
          return `${origIdx === 0 ? "M" : "L"} ${mapX(origIdx).toFixed(1)} ${mapY(
            Number(p.secondaryValue)
          ).toFixed(1)}`;
        })
        .join(" ")
    : "";

  const activePoint =
    selectedIndex !== null && points[selectedIndex] ? points[selectedIndex] : points[points.length - 1];

  const yTicks = [yMin + (yMax - yMin) * 0.85, (yMin + yMax) / 2, yMin + (yMax - yMin) * 0.15];

  return (
    <div className="space-y-3">
      <div className="w-full overflow-hidden rounded-2xl border border-[#B7C6C2]/30 bg-white/80 p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-48 w-full select-none"
          role="img"
          aria-label="Clinical measurement trend chart"
        >
          {/* Reference band if provided */}
          {referenceMin !== null && referenceMax !== null ? (
            <rect
              x={padL}
              y={mapY(referenceMax)}
              width={plotW}
              height={Math.max(4, mapY(referenceMin) - mapY(referenceMax))}
              fill="rgba(38, 111, 75, 0.09)"
              rx={4}
            />
          ) : null}

          {/* Horizontal grid lines */}
          {yTicks.map((tick, idx) => {
            const y = mapY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E6ECEA"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#56645C] text-[11px] tabular-nums"
                >
                  {Math.round(tick * 10) / 10}
                </text>
              </g>
            );
          })}

          {/* Threshold reference line */}
          {thresholdLine !== null ? (
            <g>
              <line
                x1={padL}
                y1={mapY(thresholdLine)}
                x2={width - padR}
                y2={mapY(thresholdLine)}
                stroke="#B46A00"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              {thresholdLabel ? (
                <text
                  x={width - padR}
                  y={mapY(thresholdLine) - 5}
                  textAnchor="end"
                  className="fill-[#754400] text-[10px] font-bold"
                >
                  {thresholdLabel}
                </text>
              ) : null}
            </g>
          ) : null}

          {/* Secondary series */}
          {hasSecondary && secondaryPath ? (
            <path
              d={secondaryPath}
              fill="none"
              stroke={secondaryColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Primary series */}
          {points.length > 1 ? (
            <path
              d={primaryPath}
              fill="none"
              stroke={primaryColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Points & X-axis labels */}
          {points.map((p, idx) => {
            const cx = mapX(idx);
            const cy = mapY(p.value);
            const isSelected = idx === selectedIndex;
            const showXLabel =
              points.length <= 6 ||
              idx === 0 ||
              idx === points.length - 1 ||
              idx === Math.floor(points.length / 2);

            return (
              <g key={`${p.label}_${idx}`}>
                {p.secondaryValue !== null && p.secondaryValue !== undefined ? (
                  <circle
                    cx={cx}
                    cy={mapY(p.secondaryValue)}
                    r={isSelected ? 5.5 : 4}
                    fill={secondaryColor}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                ) : null}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 6.5 : 4.5}
                  fill={isSelected ? primaryColor : "#FFFFFF"}
                  stroke={primaryColor}
                  strokeWidth="2.5"
                  className="cursor-pointer transition-all"
                  onClick={() => setSelectedIndex(idx)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={14}
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={() => setSelectedIndex(idx)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                />
                {showXLabel ? (
                  <text
                    x={cx}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-[#56645C] text-[10px] font-semibold tabular-nums"
                  >
                    {p.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected reading detail strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEEBE3]/70 px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#171E19]">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: primaryColor }}
            />
            {primaryLabel}
          </span>
          {hasSecondary ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-[#56645C]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: secondaryColor }}
              />
              {secondaryLabel}
            </span>
          ) : null}
          {referenceMin !== null && referenceMax !== null ? (
            <span className="font-semibold text-[#266F4B]">
              Ref band: {referenceMin}–{referenceMax} {unit}
            </span>
          ) : null}
        </div>
        <div className="font-bold text-[#171E19] tabular-nums">{activePoint.detailText}</div>
      </div>
    </div>
  );
};

export const BmiSpectrumBar: React.FC<{
  bmi: number;
  status: ClinicalStatusResult;
  isTeen: boolean;
}> = ({ bmi, status, isTeen }) => {
  const clamped = Math.max(14, Math.min(36, bmi));
  const pct = ((clamped - 14) / (36 - 14)) * 100;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-3xl font-extrabold text-[#171E19] tabular-nums">{bmi.toFixed(1)}</span>
          <span className="ml-1.5 text-sm font-bold text-[#56645C]">kg/m²</span>
        </div>
        <ClinicalStatusBadge tone={status.tone} label={status.label} />
      </div>

      {!isTeen ? (
        <div className="relative pt-2 pb-1">
          <div className="grid h-3 w-full grid-cols-12 overflow-hidden rounded-full bg-[#E6ECEA]">
            <div className="col-span-2 bg-[#CA0013]/45" title="Underweight <18.5" />
            <div className="col-span-4 bg-[#266F4B]/65" title="Healthy 18.5–24.9" />
            <div className="col-span-3 bg-[#B46A00]/55" title="25.0–29.9" />
            <div className="col-span-3 bg-[#CA0013]/65" title="30.0+" />
          </div>
          <div
            className="absolute top-1 h-5 w-1.5 -translate-x-1/2 rounded-full bg-[#171E19] ring-2 ring-white shadow"
            style={{ left: `${pct}%` }}
          />
          <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-[#56645C] tabular-nums">
            <span>14</span>
            <span>18.5</span>
            <span>25.0</span>
            <span>30.0</span>
            <span>36</span>
          </div>
        </div>
      ) : null}

      <p className="text-xs leading-relaxed text-[#56645C]">{status.detail}</p>
    </div>
  );
};

const renderInlineBold = (text: string): React.ReactNode => {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, i) => {
    if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
      return (
        <strong key={i} className="font-extrabold text-[#171E19]">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
};

export const FormattedHealthText: React.FC<{
  text: string;
  invert?: boolean;
}> = ({ text, invert = false }) => {
  const lines = text.split(/\r?\n/);

  return (
    <div className={`space-y-1.5 text-sm leading-relaxed ${invert ? "text-white" : "text-[#171E19]"}`}>
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        if (trimmed === "---") {
          return (
            <hr
              key={idx}
              className={`my-2 border-t ${invert ? "border-white/20" : "border-[#B7C6C2]/50"}`}
            />
          );
        }
        if (trimmed.startsWith("### ")) {
          return (
            <h4
              key={idx}
              className={`pt-2 text-sm font-extrabold tracking-tight ${
                invert ? "text-[#B7C6C2]" : "text-[#CA0013]"
              }`}
            >
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (line.startsWith("  • ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#56645C]" />
              <span>{renderInlineBold(line.slice(4))}</span>
            </div>
          );
        }
        if (trimmed.startsWith("• ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                  invert ? "bg-[#B7C6C2]" : "bg-[#CA0013]"
                }`}
              />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
};

export const SelectableChip: React.FC<{
  selected: boolean;
  label: string;
  onClick: () => void;
}> = ({ selected, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#CA0013] ${
      selected
        ? "border-[#171E19] bg-[#171E19] text-white shadow-xs"
        : "border-[#B7C6C2] bg-white text-[#171E19] hover:bg-[#E6ECEA]"
    }`}
  >
    {selected ? <Check className="h-3.5 w-3.5" /> : null}
    <span>{label}</span>
  </button>
);

export const AiBadgeLabel: React.FC<{ label?: string }> = ({ label = "Gemini AI" }) => (
  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#CA0013]">
    <Sparkles className="h-3.5 w-3.5" />
    <span>{label}</span>
  </span>
);
