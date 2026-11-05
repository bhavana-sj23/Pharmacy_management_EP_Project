import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface ModuleProps {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  highlights: string[];
}

export const ModulePlaceholder: React.FC<ModuleProps> = ({
  title,
  description,
  phase,
  icon: Icon,
  highlights,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>
        <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          <span>{phase}</span>
        </span>
      </div>

      <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm text-center max-w-xl mx-auto space-y-4">
        <div className="p-4 bg-slate-50 rounded-2xl w-16 h-16 mx-auto flex items-center justify-center text-slate-600 border border-slate-200">
          <Icon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-600">
          Module architecture and role permissions are configured in the Foundation Layer. 
          Full business logic, repositories and UI views will activate in {phase}.
        </p>
        <div className="pt-4 border-t border-slate-100 text-left space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Key Capabilities</div>
          <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside">
            {highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
