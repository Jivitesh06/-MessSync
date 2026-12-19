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
    <section className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left ios-press"
      >
        <span className="text-body text-[var(--label)]">Mess guidelines</span>
        {open ? (
          <ChevronUp className="w-5 h-5 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
        ) : (
          <ChevronDown className="w-5 h-5 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-[var(--separator)] ios-fade-in">
          <ul className="space-y-2 mt-2 list-disc list-inside text-meta font-normal text-[var(--label-secondary)] leading-relaxed">
            {items.map((rule, idx) => (
              <li key={idx}>{rule}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
