// Раньше блоки и заголовки проявлялись при прокрутке. Теперь всё видно сразу:
// содержимое не прячется до анимации, а страница не мигает секциями.

export function ScrollReveal({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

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
  const Tag = as;
  return (
    <Tag id={id} className={className}>
      {children}
    </Tag>
  );
}
