import { motion, useReducedMotion } from "framer-motion";

export function AchievementProgress({ total, target, label }: { total: number; target: number; label: string }) {
  const reduceMotion = useReducedMotion();
  const done = Math.min(total, target);
  const width = `${done / target * 100}%`;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-valuenow={done}
      aria-valuetext={`${total} of ${target}`}
      className="h-1.5 overflow-hidden rounded-full bg-secondary"
    >
      <motion.div
        className="h-full rounded-full bg-primary"
        initial={reduceMotion ? false : { width: 0 }}
        animate={{ width }}
        transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeOut" }}
      />
    </div>
  );
}
