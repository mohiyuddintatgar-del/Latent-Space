// Responder Stepper component
import React from 'react';
import { Check, Clock, Navigation, ShieldCheck } from 'lucide-react';

type StepStatus = 'acknowledged' | 'en_route' | 'resolved' | 'pending';

export function ResponderStepper({ status = 'pending' }: { status?: StepStatus }) {
  const steps = [
    { key: 'acknowledged', label: 'Acknowledged' },
    { key: 'en_route', label: 'En Route' },
    { key: 'resolved', label: 'Arrived / Resolved' },
  ];

  const getStepIndex = (s: StepStatus) => {
    if (s === 'acknowledged') return 0;
    if (s === 'en_route') return 1;
    if (s === 'resolved') return 2;
    return -1;
  };

  const currentIndex = getStepIndex(status);

  return (
    <div className="flex items-center justify-between w-full py-2">
      {steps.map((step, idx) => {
        const isCompleted = currentIndex >= idx;
        const isCurrent = currentIndex === idx;

        return (
          <div key={step.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  isCompleted
                    ? 'bg-emerald-500 text-white shadow-[0_0_12px_rgba(45,212,167,0.4)]'
                    : 'bg-[#1B2440] text-slate-400 border border-white/10'
                }`}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
              </div>
              <span className={`text-[10px] mt-1 font-medium ${isCurrent ? 'text-emerald-400 font-bold' : 'text-slate-400'}`}>
                {step.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-2 transition-colors ${
                  currentIndex > idx ? 'bg-emerald-500' : 'bg-white/10'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
