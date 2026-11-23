import type { StageId } from '@/data/catalog';
import { STAGES, stageTotal } from '@/data/catalog';
import { cn } from '@/lib/utils';

interface StageTabsProps {
  active: StageId;
  onChange: (stage: StageId) => void;
}

export default function StageTabs({ active, onChange }: StageTabsProps) {
  return (
    <div className="no-scrollbar -mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <div className="flex min-w-max items-stretch gap-1.5 md:grid md:min-w-0 md:grid-cols-6">
        {STAGES.map((stage) => {
          const isActive = stage.id === active;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => onChange(stage.id)}
              className={cn(
                'flex flex-col items-start gap-1 rounded-lg border px-3.5 py-2.5 text-left transition-colors',
                isActive
                  ? 'border-primary/70 bg-primary/12 shadow-[0_0_28px_-14px_var(--primary)]'
                  : 'border-border/70 hover:border-primary/40 hover:bg-primary/5',
              )}
            >
              <span
                className={cn(
                  'whitespace-nowrap text-[13.5px] leading-none',
                  isActive ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {stage.name}
              </span>
              <span
                className={cn(
                  'font-mono text-[10px] tracking-[0.08em]',
                  isActive ? 'text-primary' : 'text-muted-foreground/80',
                )}
              >
                {stageTotal(stage.id)} 题
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
