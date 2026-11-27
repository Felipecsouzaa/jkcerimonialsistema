import { Card, EmptyState } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

/** Tela provisória das seções que chegam nas próximas etapas. */
export function ComingSoon({ title, stage, children }: { title: string; stage: string; children?: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} />
      <Card>
        <EmptyState title="Em construção">
          {children ?? "Esta parte do sistema chega em breve."}
          <span className="block mt-2 text-xs uppercase tracking-[.08em] text-forest-deep">{stage}</span>
        </EmptyState>
      </Card>
    </>
  );
}
