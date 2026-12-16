interface ComingSoonViewProps {
  title: string;
  description?: string;
}

export function ComingSoonView({ title, description }: ComingSoonViewProps) {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-lg font-medium text-muted-foreground">Coming Soon</p>
      {description ? <p className="max-w-md text-sm text-muted-foreground">{description}</p> : null}
    </section>
  );
}
