import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, Check, Feather, LogOut, UserRound } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { PhoneField } from "@/components/phone-field";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { cropSquareImage, saveAvatar } from "@/lib/image-crop";
import { parseStoredPhone, phoneProblem, toE164 } from "@/lib/phone";
import { profileQuery } from "@/lib/queries";
import { shelfReturnPath } from "@/lib/public-shelf";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/boas-vindas")({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } => { const path = shelfReturnPath(search["returnTo"]); return path ? { returnTo: path } : {}; },
  head: () => pageHead("Boas-vindas — Estante", "Personalize o seu perfil de leitor antes de começar."),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery(context.user.id)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: WelcomePage,
});

function WelcomePage() {
  const { user } = Route.useRouteContext();
  const { returnTo } = Route.useSearch();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const initialPhone = parseStoredPhone(profile?.whatsapp);
  const [name, setName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [country, setCountry] = useState(initialPhone.countryCode);
  const [national, setNational] = useState(initialPhone.national);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const photoUrl = useMemo(() => photo ? URL.createObjectURL(photo) : null, [photo]);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  const save = useMutation({
    mutationFn: async () => {
      if (photo) await saveAvatar(user.id, await cropSquareImage(photo, 1, 0, 0));
      const { error } = await supabase.from("profiles").update({
        display_name: name.trim(), bio: bio.trim(), whatsapp: toE164(country, national), onboarded_at: new Date().toISOString(),
      }).eq("id", user.id).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("Seu perfil está pronto. Bem-vindo à Estante!");
      if (returnTo) window.location.replace(returnTo);
      else await navigate({ to: "/estante", replace: true });
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = phoneProblem(country, national);
    setError(problem);
    if (!problem) save.mutate();
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <main className="min-h-[100dvh] bg-background px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <Logo className="justify-center" />
        <section className="classic-panel mt-8 p-5 sm:p-8">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-secondary text-primary"><Feather className="size-6" /></div>
          <p className="text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-ember">Sua história começa aqui</p>
          <h1 className="mt-2 text-center font-display text-3xl sm:text-4xl">Bem-vindo à Estante</h1>
          <p className="mx-auto mt-3 max-w-sm text-center text-sm leading-relaxed text-muted-foreground">Antes de abrir a sua biblioteca, conte aos outros leitores um pouco sobre você.</p>
          <form onSubmit={submit} className="mt-7 space-y-5">
            <div className="flex items-center gap-4 rounded-xl bg-secondary/40 p-3">
              <Avatar className="size-16 shrink-0 border-2 border-card shadow-sm"><AvatarImage src={photoUrl ?? profile?.avatar_url ?? undefined} alt="Sua foto de perfil" /><AvatarFallback><UserRound className="size-7 text-primary" /></AvatarFallback></Avatar>
              <div className="min-w-0"><Label htmlFor="welcome-photo" className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary"><Camera className="size-4" /> Escolher minha foto</Label><p className="mt-1 text-xs text-muted-foreground">Opcional · JPG, PNG ou WebP · até 2 MB</p><input id="welcome-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024)) { toast.error("Escolha uma foto JPG, PNG ou WebP de até 2 MB."); return; }
                setPhoto(file ?? null);
              }} /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="welcome-name">Como podemos chamar você? <span className="text-rubric">*</span></Label><Input id="welcome-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="name" placeholder="Seu nome" /></div>
            <PhoneField id="welcome-phone" country={country} national={national} error={error} onChange={(c, n) => { setCountry(c); setNational(n); setError(null); }} />
            <p className="rounded-lg border border-border/70 bg-secondary/30 p-3 text-xs leading-relaxed text-muted-foreground">Seu telefone fica visível aos leitores dos seus grupos e às pessoas com quem você combina empréstimos. Não aparece na página pública.</p>
            <div className="space-y-1.5"><Label htmlFor="welcome-bio">Sobre você como leitor <span className="font-normal text-muted-foreground">(opcional)</span></Label><Textarea id="welcome-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={3} placeholder="Gosto de clássicos, poesia e de descobrir novos autores…" /><p className="text-right text-xs text-muted-foreground">{bio.length}/300</p></div>
            <Button className="w-full rounded-full" type="submit" disabled={save.isPending || !name.trim()}><Check className="size-4" /> {save.isPending ? "Preparando seu perfil…" : "Começar minha estante"}</Button>
          </form>
        </section>
        <Button className="mx-auto mt-4 flex text-muted-foreground" variant="ghost" onClick={() => void signOut()}><LogOut className="size-4" /> Sair da conta</Button>
      </div>
    </main>
  );
}
