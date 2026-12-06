'use client';

import React, { useState } from 'react';
import { BellRing, ShieldAlert, Trash2, Plus, CheckCircle2 } from 'lucide-react';

export type AlertSeverity = 'warning' | 'critical';

export interface OccupancyAlertRule {
  id: string;
  name: string;
  maxPersons: number;
  severity?: AlertSeverity;
  enabled: boolean;
}

export interface TriggeredSessionAlert {
  id: string;
  ruleName: string;
  cameraName: string;
  observedPersons: number;
  threshold: number;
  severity?: AlertSeverity;
  acknowledged?: boolean;
  timestamp: string;
}

export interface ZonesAlertsPageProps {
  rules: OccupancyAlertRule[];
  triggeredAlerts: TriggeredSessionAlert[];
  onAddRule: (rule: Omit<OccupancyAlertRule, 'id'>) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onAcknowledgeAlert: (id: string) => void;
  onClearTriggered: () => void;
}

export default function ZonesAlertsPage({
  rules,
  triggeredAlerts,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onAcknowledgeAlert,
  onClearTriggered,
}: ZonesAlertsPageProps) {
  const [name, setName] = useState('');
  const [maxPersons, setMaxPersons] = useState(2);
  const [severity, setSeverity] = useState<AlertSeverity>('warning');

  const unacknowledgedCount = triggeredAlerts.filter((a) => !a.acknowledged).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAddRule({
      name: trimmed,
      maxPersons: Math.max(1, Math.min(50, Math.round(maxPersons))),
      severity,
      enabled: true,
    });
    setName('');
    setMaxPersons(2);
    setSeverity('warning');
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#858A81] tracking-[0.04em]">
            Intelligence / Rules &amp; Alerts
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-extrabold tracking-[-0.03em] text-[#191B18] leading-[1.08]">
            Zones &amp; Alerts
          </h1>
          <p className="text-sm text-[#555B53]">
            Real-time browser-session occupancy rules evaluated against verified person counts.
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-[#555B53]">
          {rules.filter((r) => r.enabled).length} active rules · {unacknowledgedCount} open{' '}
          {unacknowledgedCount === 1 ? 'alert' : 'alerts'}
        </div>
      </div>

      {/* Honest Scope Notice */}
      <div className="px-4 py-3.5 rounded-[12px] bg-[#FFF4C7]/55 border border-[#E8B900]/45 text-xs text-[#555B53] leading-relaxed">
        <strong className="font-semibold text-[#191B18]">Session rule scope:</strong>{' '}
        Occupancy threshold rules below evaluate live verified COCO-SSD frames inside your
        browser. Polygon ROI drawing, database persistence, and external webhook/SMS dispatch
        require the optional FastAPI backend.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Rule Builder & Active Rules */}
        <section className="lg:col-span-5 sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div>
              <h2 className="text-sm font-bold text-[#191B18]">Occupancy alert rules</h2>
              <p className="text-xs text-[#555B53] mt-0.5">
                Trigger when verified person count meets or exceeds threshold
              </p>
            </div>
          </div>

          <div className="p-5 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label
                  htmlFor="alert-rule-name"
                  className="block font-semibold text-[#191B18] mb-1.5"
                >
                  Rule label
                </label>
                <input
                  id="alert-rule-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Loading Bay Presence"
                  className="w-full min-h-[40px] px-3 py-2 rounded-[10px] bg-[#F5F5F0] border border-[#DFE1D9] text-[#191B18] focus:bg-white focus:border-[#E8B900]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="alert-max-persons"
                    className="block font-semibold text-[#191B18] mb-1.5"
                  >
                    Persons ≥
                  </label>
                  <input
                    id="alert-max-persons"
                    type="number"
                    min={1}
                    max={50}
                    value={maxPersons}
                    onChange={(e) => setMaxPersons(Number(e.target.value) || 1)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-[10px] bg-[#F5F5F0] border border-[#DFE1D9] font-mono tabular-nums text-[#191B18] focus:bg-white focus:border-[#E8B900]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="alert-severity"
                    className="block font-semibold text-[#191B18] mb-1.5"
                  >
                    Severity
                  </label>
                  <select
                    id="alert-severity"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-[10px] bg-[#F5F5F0] border border-[#DFE1D9] text-[#191B18] focus:bg-white focus:border-[#E8B900]"
                  >
                    <option value="warning">Warning</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="sf-button sf-button--primary">
                <Plus size={14} />
                <span>Add session rule</span>
              </button>
            </form>

            <div className="pt-4 border-t border-[#EAECE5] divide-y divide-[#EAECE5]">
              {rules.length > 0 ? (
                rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#191B18] truncate">{rule.name}</div>
                      <div className="text-[11px] text-[#555B53] mt-0.5 flex items-center gap-2">
                        <span className="font-mono tabular-nums">
                          Persons ≥ {rule.maxPersons}
                        </span>
                        <span aria-hidden="true" className="text-[#C8CCC1]">
                          ·
                        </span>
                        <span
                          className={
                            rule.severity === 'critical'
                              ? 'text-[#9B2242] font-semibold'
                              : 'text-[#705500] font-semibold'
                          }
                        >
                          {rule.severity === 'critical' ? 'Critical' : 'Warning'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleRule(rule.id)}
                        className={`px-2.5 py-1 rounded-[7px] text-[11px] font-semibold cursor-pointer transition-colors ${
                          rule.enabled
                            ? 'bg-[#EAF4E9] text-[#24633C]'
                            : 'bg-[#F0F1EB] text-[#555B53]'
                        }`}
                      >
                        {rule.enabled ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label={`Delete rule ${rule.name}`}
                        className="p-1.5 rounded-[7px] text-[#858A81] hover:text-[#9B2242] hover:bg-[#FBECEF] cursor-pointer transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#858A81] py-2">
                  No occupancy rules configured yet.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Right: Triggered Alerts Stream with Acknowledgement */}
        <section className="lg:col-span-7 sf-panel overflow-hidden">
          <div className="sf-panel__header">
            <div className="flex items-center gap-2">
              <BellRing size={15} className="text-[#705500]" />
              <h2 className="text-sm font-bold text-[#191B18]">Triggered session alerts</h2>
            </div>
            <button
              type="button"
              onClick={onClearTriggered}
              disabled={triggeredAlerts.length === 0}
              className="text-xs font-semibold text-[#555B53] hover:text-[#191B18] disabled:opacity-40 cursor-pointer"
            >
              Clear history
            </button>
          </div>

          {triggeredAlerts.length > 0 ? (
            <div className="divide-y divide-[#EAECE5]">
              {triggeredAlerts.map((alert) => {
                const isCritical = alert.severity === 'critical';
                return (
                  <div
                    key={alert.id}
                    className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
                      alert.acknowledged ? 'bg-[#F5F5F0]/55 opacity-75' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <ShieldAlert
                        size={16}
                        className={`shrink-0 mt-0.5 ${
                          alert.acknowledged
                            ? 'text-[#858A81]'
                            : isCritical
                            ? 'text-[#CE7186]'
                            : 'text-[#E8B900]'
                        }`}
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#191B18]">
                            {alert.ruleName}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              isCritical ? 'text-[#9B2242]' : 'text-[#705500]'
                            }`}
                          >
                            {isCritical ? 'Critical' : 'Warning'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#555B53]">
                          {alert.cameraName} ·{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#191B18]">
                            {alert.observedPersons} ≥ {alert.threshold} persons
                          </span>{' '}
                          · <span className="font-mono tabular-nums">{alert.timestamp}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {alert.acknowledged ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#24633C]">
                          <CheckCircle2 size={13} />
                          <span>Acknowledged</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeAlert(alert.id)}
                          className="sf-button sf-button--secondary min-h-[32px] py-1 px-3 text-[11px]"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 text-center text-xs text-[#858A81] leading-relaxed">
              No session occupancy alerts have triggered yet. Active rules evaluate incoming
              verified frames automatically with a 10-second per-rule cooldown.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
