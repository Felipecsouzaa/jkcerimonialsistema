export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 mb-6 md:mb-8">
      <div>
        <h1 className="font-display text-[34px] md:text-[40px] leading-[1.1] font-medium">{title}</h1>
        {description ? <p className="mt-1 text-ink-mute">{description}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </header>
  );
}
