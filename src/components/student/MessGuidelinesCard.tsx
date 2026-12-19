import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { OFFICIAL_MESS_GUIDELINES } from '@/data/chitkaraInitialMenu';

interface MessGuidelinesCardProps {
  guidelines?: string[];
  defaultOpen?: boolean;
}

export const MessGuidelinesCard: React.FC<MessGuidelinesCardProps> = ({
  guidelines,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const items = guidelines && guidelines.length > 0 ? guidelines : OFFICIAL_MESS_GUIDELINES;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-subtle overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-50 text-chitkara flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-tight">
              Mess Guidelines
            </h3>
            <p className="text-[11px] text-slate-500">
              Official notices on alternate items, refills &amp; sick meals
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/50">
          <ul className="space-y-2.5 mt-2">
            {items.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-chitkara flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
