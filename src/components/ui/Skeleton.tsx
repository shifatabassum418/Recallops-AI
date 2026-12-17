import { cn } from '../../utils/cn';

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('skeleton-shimmer rounded-xl', className)} />;
}
