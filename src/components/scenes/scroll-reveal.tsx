"use client";

import { motion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

// Видимость отслеживает внешний блок: внутренний до анимации спрятан маской,
// и наблюдатель пересечений считал бы его невидимым.

const blockVariants = {
  hidden: { opacity: 0, y: 32 },
  shown: { opacity: 1, y: 0, transition: { duration: 1.2, ease: EASE } },
};

// Блок мягко поднимается и проявляется один раз, когда въезжает в экран.
export function ScrollReveal({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div initial="hidden" whileInView="shown" viewport={{ once: true, amount: 0.15 }} className={className}>
      <motion.div variants={blockVariants}>{children}</motion.div>
    </motion.div>
  );
}

const lineVariants = {
  hidden: { y: "105%", opacity: 0 },
  shown: { y: "0%", opacity: 1, transition: { duration: 1.3, ease: EASE } },
};

// Заголовок медленно поднимается из-под линии. Запас сверху и снизу бережёт кратку «Й» и хвосты «Д», «Щ».
export function KineticHeading({
  children,
  className,
  as = "h2",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "h2" | "p";
  id?: string;
}) {
  const Tag = as === "h2" ? motion.h2 : motion.p;
  return (
    <Tag id={id} initial="hidden" whileInView="shown" viewport={{ once: true, amount: 0.5 }} className={className}>
      <span className="-my-[0.2em] block overflow-hidden py-[0.2em]">
        <motion.span className="block" variants={lineVariants}>
          {children}
        </motion.span>
      </span>
    </Tag>
  );
}
