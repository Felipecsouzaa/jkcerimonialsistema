import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { InviteButton, TeamList } from "@/features/equipe/team-ui";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/db";

export const metadata: Metadata = { title: "Equipe" };

export default async function EquipePage() {
  const me = await requireProfile(["admin"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, org_id, full_name, email, phone, role, active")
    .order("active", { ascending: false })
    .order("full_name");

  return (
    <>
      <PageHeader
        title="Equipe"
        description="Quem acessa o JK Gestão. A escala de cada evento fica na página do evento."
        actions={<InviteButton />}
      />
      <TeamList members={(data ?? []) as ProfileRow[]} meId={me.id} />
    </>
  );
}
