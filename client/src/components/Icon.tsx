import * as Lucide from 'lucide-react';
import type { LucideProps } from 'lucide-react';

/** Render a lucide icon by its registry name (from shared/permissions MODULES). */
export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const Cmp = (Lucide as unknown as Record<string, React.ComponentType<LucideProps>>)[name] ?? Lucide.Circle;
  return <Cmp {...props} />;
}
