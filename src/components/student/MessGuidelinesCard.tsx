import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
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
    <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/75 dark:border-slate-800 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
      >
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Mess guidelines
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-slate-800">
          <ul className="space-y-2 mt-2 list-disc list-inside text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {items.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
