import { motion } from 'framer-motion';
import { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface FluidTabItem<T extends string> {
  id: T;
  label: string;
  badge?: string;
  icon?: ReactNode;
}

interface FluidTabsProps<T extends string> {
  items: FluidTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}

/**
 * Watermelon-inspired Fluid Tabs with shared layoutId spring indicator.
 */
export function FluidTabs<T extends string>({
  items,
  activeId,
  onChange,
  layoutId = 'fluid-tab-pill',
  className,
}: FluidTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#B995F5]/15 bg-[#171222]/90 p-1.5 backdrop-blur-md',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9255E9]',
              isActive ? 'text-[#F8F5FF]' : 'text-[#B9ADC9] hover:text-[#F8F5FF]',
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl border border-[#B995F5]/30 bg-gradient-to-r from-[#9255E9]/45 via-[#9255E9]/30 to-[#D85BBD]/30 shadow-[0_0_20px_-6px_rgba(146,85,233,0.7)]"
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {item.icon}
              <span>{item.label}</span>
              {item.badge && (
                <span className="rounded-md bg-[#100D19]/60 px-1.5 py-0.5 font-mono text-[10px] text-[#B995F5]">
                  {item.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
