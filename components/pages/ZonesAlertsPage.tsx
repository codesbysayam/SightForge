'use client';

import React, { useState } from 'react';
import { BellRing, ShieldAlert, Trash2, Plus, CheckCircle2 } from 'lucide-react';
import {
  PageHeader,
  Panel,
  PanelHeader,
  TextField,
  SelectField,
  Button,
  EmptyState,
  ConfirmDialog,
  StatusBadge,
} from '../ui';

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
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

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
    <div className="sf-section-stack">
      <PageHeader
        kicker="05 · Zones & Alerts · Rules"
        title="Zones & Alerts"
        accentText="rules."
        description="Real-time browser-session occupancy rules evaluated against verified person counts."
        actions={
          <div className="text-xs font-mono tabular-nums text-[#CBD5E1]">
            {rules.filter((r) => r.enabled).length} active rules · {unacknowledgedCount} open{' '}
            {unacknowledgedCount === 1 ? 'alert' : 'alerts'}
          </div>
        }
      />

      <div className="px-4 py-3.5 rounded-[12px] bg-[#F59E0B]/12 border border-[#F59E0B]/35 text-xs text-[#CBD5E1] leading-relaxed">
        <strong className="font-semibold text-[#F59E0B]">Session rule scope:</strong>{' '}
        Occupancy threshold rules below evaluate live verified COCO-SSD frames inside your
        browser. Polygon ROI zone drawing, database persistence, and external webhook/SMS
        dispatch require the optional Python backend and are unavailable in browser-local mode.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Occupancy alert rules"
            subtitle="Trigger when verified person count meets or exceeds threshold"
          />

          <div className="p-5 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <TextField
                id="alert-rule-name"
                label="Rule label"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Loading Bay Presence"
              />

              <div className="grid grid-cols-2 gap-3">
                <TextField
                  id="alert-max-persons"
                  label="Persons ≥"
                  type="number"
                  min={1}
                  max={50}
                  value={maxPersons}
                  onChange={(e) => setMaxPersons(Number(e.target.value) || 1)}
                  className="font-mono tabular-nums"
                />

                <SelectField
                  id="alert-severity"
                  label="Severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                >
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </SelectField>
              </div>

              <Button type="submit" variant="primary">
                <Plus size={14} />
                <span>Add session rule</span>
              </Button>
            </form>

            <div className="pt-4 border-t border-[rgba(226,232,240,0.08)] divide-y divide-[rgba(226,232,240,0.08)]">
              {rules.length > 0 ? (
                rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F8FAFC] truncate">{rule.name}</div>
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 flex items-center gap-2">
                        <span className="font-mono tabular-nums text-[#CBD5E1]">
                          Persons ≥ {rule.maxPersons}
                        </span>
                        <span aria-hidden="true" className="text-[rgba(226,232,240,0.28)]">
                          ·
                        </span>
                        <span
                          className={
                            rule.severity === 'critical'
                              ? 'text-[#FDA4AF] font-semibold'
                              : 'text-[#F59E0B] font-semibold'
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
                        className={`min-h-[34px] px-3 py-1 rounded-[8px] text-[11px] font-semibold cursor-pointer transition-colors border ${
                          rule.enabled
                            ? 'bg-[#38BDF8]/14 border-[#38BDF8]/40 text-[#38BDF8] hover:bg-[#38BDF8]/22'
                            : 'bg-[#131925] border-[rgba(226,232,240,0.14)] text-[#94A3B8] hover:bg-[#1E2738]'
                        }`}
                      >
                        {rule.enabled ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label={`Delete rule ${rule.name}`}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-[8px] text-[#94A3B8] hover:text-[#FDA4AF] hover:bg-[#F43F5E]/15 cursor-pointer transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#94A3B8] py-2">
                  No occupancy rules configured yet.
                </p>
              )}
            </div>
          </div>
        </Panel>

        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Triggered session alerts"
            icon={<BellRing size={15} className="text-[#F59E0B]" />}
            actions={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClearOpen(true)}
                disabled={triggeredAlerts.length === 0}
              >
                Clear history
              </Button>
            }
          />

          {triggeredAlerts.length > 0 ? (
            <div className="divide-y divide-[rgba(226,232,240,0.08)]">
              {triggeredAlerts.map((alert) => {
                const isCritical = alert.severity === 'critical';
                return (
                  <div
                    key={alert.id}
                    className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs transition-colors ${
                      alert.acknowledged ? 'bg-[#131925]/70 opacity-75' : 'bg-[#171E2C]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <ShieldAlert
                        size={16}
                        className={`shrink-0 mt-0.5 ${
                          alert.acknowledged
                            ? 'text-[#94A3B8]'
                            : isCritical
                            ? 'text-[#F43F5E]'
                            : 'text-[#F59E0B]'
                        }`}
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#F8FAFC]">
                            {alert.ruleName}
                          </span>
                          <StatusBadge
                            label={isCritical ? 'Critical' : 'Warning'}
                            tone={isCritical ? 'danger' : 'warning'}
                            showDot={false}
                          />
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {alert.cameraName} ·{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                            {alert.observedPersons} ≥ {alert.threshold} persons
                          </span>{' '}
                          · <span className="font-mono tabular-nums">{alert.timestamp}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {alert.acknowledged ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8]">
                          <CheckCircle2 size={13} />
                          <span>Acknowledged</span>
                        </span>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onAcknowledgeAlert(alert.id)}
                        >
                          Acknowledge
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<BellRing size={18} />}
              title="No session occupancy alerts triggered yet"
              description="Active rules evaluate incoming verified frames automatically with a 10-second per-rule cooldown."
            />
          )}
        </Panel>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear triggered alert history?"
        description="This removes all triggered alerts from this browser session. Your configured occupancy rules will remain active."
        confirmLabel="Clear alerts"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          onClearTriggered();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
}
