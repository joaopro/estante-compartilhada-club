import { CatalogTools } from "@/components/catalog-tools";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Camera, UserRound, LockKeyhole, MailCheck, Pencil } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { PhoneField } from "@/components/phone-field";
import { ReaderProfile } from "@/components/reader-profile";
import { Textarea } from "@/components/ui/textarea";
import { cropSquareImage } from "@/lib/image-crop";
import { parseStoredPhone, phoneProblem, toE164 } from "@/lib/phone";
import { profileQuery, readerLibraryQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";


export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => pageHead("Perfil — Estante", "O nome que os seus grupos veem na Estante."),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(profileQuery(context.user.id)),
    context.queryClient.ensureQueryData(readerLibraryQuery(context.user.id)),
  ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(user.id));
  const queryClient = useQueryClient();
  const [name, setName] = useState(profile?.display_name ?? "");
  const initialPhone = parseStoredPhone(profile?.whatsapp);
  const [phoneCountry, setPhoneCountry] = useState(initialPhone.countryCode);
  const [phoneNational, setPhoneNational] = useState(initialPhone.national);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null);
  const [avatarEditLoading, setAvatarEditLoading] = useState(false);
  const pendingAvatarUrl = useMemo(() => pendingAvatar ? URL.createObjectURL(pendingAvatar) : null, [pendingAvatar]);
  useEffect(() => () => { if (pendingAvatarUrl) URL.revokeObjectURL(pendingAvatarUrl); }, [pendingAvatarUrl]);
  const [cropZoom, setCropZoom] = useState([1]);
  const [cropX, setCropX] = useState([0]);
  const [cropY, setCropY] = useState([0]);
  const dragStart = useRef<{ x: number; y: number; cropX: number; cropY: number } | null>(null);
  const [email, setEmail] = useState(user.email ?? "");
  const [passwordEmailSent, setPasswordEmailSent] = useState(false);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles")
        .update({ display_name: name.trim(), whatsapp: toE164(phoneCountry, phoneNational), bio: bio.trim() }).eq("id", user.id);
      if (error) throw error;
      if (email.trim().toLowerCase() !== (user.email ?? "").toLowerCase()) {
        const { error: emailError } = await supabase.auth.updateUser({ email: email.trim() });
        if (emailError) throw emailError;
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success(email.trim().toLowerCase() !== (user.email ?? "").toLowerCase() ? "Perfil salvo. Confirme a alteração do e-mail pela mensagem enviada." : "Perfil salvo.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const sendPasswordReset = useMutation({
    mutationFn: async () => {
      if (!user.email) throw new Error("Esta conta não possui um e-mail associado.");
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: window.location.origin + "/reset-password",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setPasswordEmailSent(true);
      toast.success("Enviamos o link de verificação para o seu e-mail.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const uploadAvatar = useMutation({
    mutationFn: async ({ file, originalFile }: { file: File; originalFile?: File }) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Use uma imagem JPG, PNG ou WebP.");
      }
      if (file.size > 2 * 1024 * 1024) throw new Error("A imagem deve ter no máximo 2 MB.");
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      if (originalFile) {
        const sourcePath = `${user.id}/avatar-source.${extension}`;
        const { error: sourceError } = await supabase.storage.from("avatars").upload(sourcePath, originalFile, { upsert: true, contentType: originalFile.type, cacheControl: "3600" });
        if (sourceError) throw sourceError;
      }
      const path = `${user.id}/avatar.jpg`;
      const { error: uploadError } = await supabase.storage.from("avatars")
        .upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (uploadError) throw uploadError;
      // Storage is private: use a long-lived signed link (10 years).
      const { data, error: signError } = await supabase.storage.from("avatars").createSignedUrl(path, 315360000);
      if (signError || !data) throw signError ?? new Error("Não foi possível gerar o link da foto.");
      const avatarUrl = data.signedUrl;
      const { error: profileError } = await supabase.from("profiles")
        .update({ avatar_url: avatarUrl }).eq("id", user.id);
      if (profileError) throw profileError;
      return avatarUrl;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("Foto de perfil atualizada.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const removeAvatar = useMutation({
    mutationFn: async () => {
      const { data: files, error: listError } = await supabase.storage.from("avatars").list(user.id);
      if (listError) throw listError;
      const paths = (files ?? []).filter((file) => file.name.startsWith("avatar.") || file.name.startsWith("avatar-source."))
        .map((file) => `${user.id}/${file.name}`);
      if (paths.length) {
        const { error } = await supabase.storage.from("avatars").remove(paths);
        if (error) throw error;
      }
      const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("Foto removida.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  async function openCurrentAvatarEditor() {
    if (!profile?.avatar_url) return;
    setAvatarEditLoading(true);
    try {
      const { data: storedFiles, error: listError } = await supabase.storage.from("avatars").list(user.id);
      if (listError) throw listError;
      const source = (storedFiles ?? []).find((item) => item.name.startsWith("avatar-source."));
      let file: File;
      if (source) {
        const { data, error } = await supabase.storage.from("avatars").download(`${user.id}/${source.name}`);
        if (error) throw error;
        file = new File([data], source.name, { type: data.type || "image/jpeg" });
      } else {
        const response = await fetch(profile.avatar_url);
        if (!response.ok) throw new Error("Não foi possível carregar a foto atual.");
        const blob = await response.blob();
        file = new File([blob], "avatar-atual.jpg", { type: blob.type || "image/jpeg" });
      }
      setPendingAvatar(file);
      setCropZoom([1]); setCropX([0]); setCropY([0]);
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setAvatarEditLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = phoneProblem(phoneCountry, phoneNational);
    setPhoneError(problem);
    if (problem) return;
    save.mutate();
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5">
        <Link to="/estante" className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/80 px-3.5 py-2 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground">
          <ArrowLeft className="size-4" /> Voltar à estante
        </Link>
      </div>
      <div className="mb-7">
        <p className="text-[10px] font-semibold tracking-[0.22em] text-ember uppercase">Sua identidade na comunidade</p>
        <h1 className="mt-2 font-display text-4xl font-medium tracking-tight sm:text-5xl">Meu perfil</h1>
        <p className="mt-2 text-sm text-muted-foreground">Cuide da forma como os outros leitores encontram você.</p>
      </div>
      <CatalogTools userId={user.id} />
      <ReaderProfile userId={user.id} />
      <section className="mt-6 rounded-2xl border border-border/80 bg-card p-6 shadow-book sm:p-8">
        <div className="flex flex-col items-center gap-4 border-b border-border/70 pb-7 sm:flex-row sm:items-center">
          <div className="relative">
            <Avatar className="size-24 border-4 border-background shadow-lg ring-1 ring-border">
              <AvatarImage src={profile?.avatar_url ?? undefined} alt="Foto de perfil" />
              <AvatarFallback className="bg-primary/10 text-primary"><UserRound className="size-9" /></AvatarFallback>
            </Avatar>
            <label htmlFor="avatar-upload" className="absolute -bottom-1 -right-1 flex size-9 cursor-pointer items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground shadow-md transition-transform hover:scale-105" title="Alterar foto">
              <Camera className="size-4" />
            </label>
            <input id="avatar-upload" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploadAvatar.isPending} onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) { setPendingAvatar(file); setCropZoom([1]); setCropX([0]); setCropY([0]); }
              event.currentTarget.value = "";
            }} />
          </div>
          <div className="text-center sm:text-left">
            <h2 className="font-display text-2xl font-semibold">{profile?.display_name || "Leitor da Estante"}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{profile?.bio || "Junto de seus livros, sua presença na comunidade."}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <Button type="button" size="sm" variant="outline" disabled={uploadAvatar.isPending} onClick={() => document.getElementById("avatar-upload")?.click()}>
                <Camera className="size-4" /> {uploadAvatar.isPending ? "Enviando…" : "Alterar foto"}
              </Button>
              {profile?.avatar_url && <Button type="button" size="sm" variant="outline" disabled={avatarEditLoading || uploadAvatar.isPending} onClick={() => void openCurrentAvatarEditor()}><Pencil className="size-4" /> {avatarEditLoading ? "Abrindo…" : "Ajustar foto"}</Button>}
              {profile?.avatar_url && <Button type="button" size="sm" variant="ghost" disabled={removeAvatar.isPending} onClick={() => removeAvatar.mutate()}>Remover</Button>}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">JPG, PNG ou WebP · até 2 MB · ajuste o enquadramento antes de salvar</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 border-t border-border/70 pt-6">
          <div className="space-y-1.5">
            <Label htmlFor="profile-name">Nome que os grupos veem</Label>
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </div>
          <PhoneField id="profile-whatsapp" country={phoneCountry} national={phoneNational} error={phoneError} onChange={(country, national) => { setPhoneCountry(country); setPhoneNational(national); setPhoneError(null); }} />
          <div className="space-y-1.5">
            <Label htmlFor="profile-bio">Sobre você como leitor</Label>
            <Textarea id="profile-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={3} placeholder="O que você gosta de ler, o que está procurando…" />
            <p className="text-xs text-muted-foreground">{bio.length}/300 · aparece para as pessoas dos seus grupos.</p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="profile-email">E-mail da conta</Label>
            <Input id="profile-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <p className="text-xs text-muted-foreground">Ao trocar o e-mail, o serviço poderá pedir confirmação na caixa de entrada.</p>
          </div>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Salvando…" : "Salvar alterações"}</Button>
        </form>

        <section className="mt-7 border-t border-border/70 pt-6">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><LockKeyhole className="size-5" /></div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-semibold">Segurança da conta</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Para alterar sua senha, enviaremos um link de verificação ao e-mail da sua conta. Só será possível cadastrar a nova senha depois de confirmar o acesso por esse e-mail.</p>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-background/70 px-3 py-2 text-sm text-muted-foreground"><MailCheck className="size-4 shrink-0" /><span className="truncate">{user.email}</span></div>
              {passwordEmailSent && <p role="status" className="mt-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-foreground">Link enviado. Confira sua caixa de entrada e também a pasta de spam. O link abrirá a tela para cadastrar uma nova senha.</p>}
              <Button type="button" variant="outline" className="mt-4" disabled={sendPasswordReset.isPending || !user.email} onClick={() => sendPasswordReset.mutate()}>
                <MailCheck className="size-4" />
                {sendPasswordReset.isPending ? "Enviando e-mail…" : passwordEmailSent ? "Enviar outro link" : "Alterar senha por e-mail"}
              </Button>
            </div>
          </div>
        </section>
      </section>

      <Dialog open={Boolean(pendingAvatar)} onOpenChange={(open) => { if (!open) setPendingAvatar(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Ajustar fotografia</DialogTitle>
            <DialogDescription>Arraste a foto para enquadrar e use o controle para aproximar. É só isso.</DialogDescription>
          </DialogHeader>
          {pendingAvatar && <div
            className="relative mx-auto size-64 touch-none select-none overflow-hidden rounded-full border-4 border-card bg-muted shadow-inner cursor-grab active:cursor-grabbing"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              dragStart.current = { x: event.clientX, y: event.clientY, cropX: (cropX[0] ?? 0), cropY: (cropY[0] ?? 0) };
            }}
            onPointerMove={(event) => {
              if (!dragStart.current) return;
              const start = dragStart.current;
              const sensitivity = 100 / (320 * Math.max((cropZoom[0] ?? 1) - 1, 0.25));
              setCropX([Math.max(-100, Math.min(100, start.cropX + (event.clientX - start.x) * sensitivity))]);
              setCropY([Math.max(-100, Math.min(100, start.cropY + (event.clientY - start.y) * sensitivity))]);
            }}
            onPointerUp={() => { dragStart.current = null; }}
            onPointerCancel={() => { dragStart.current = null; }}
            onLostPointerCapture={() => { dragStart.current = null; }}
          >
            <img
              src={pendingAvatarUrl ?? undefined}
              alt="Prévia do enquadramento"
              draggable={false}
              className="size-full pointer-events-none object-cover"
              style={{ transform: `translate(${(cropX[0] ?? 0) * ((cropZoom[0] ?? 1) - 1) / 2}%, ${(cropY[0] ?? 0) * ((cropZoom[0] ?? 1) - 1) / 2}%) scale(${(cropZoom[0] ?? 1)})` }}
            />
            <span className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white">Arraste para ajustar</span>
          </div>}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm"><Label>Zoom</Label><span className="text-muted-foreground">{(cropZoom[0] ?? 1).toFixed(1)}×</span></div>
            <Slider min={1} max={3} step={0.05} value={cropZoom} onValueChange={setCropZoom} />
            <div className="flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={() => { setCropZoom([1]); setCropX([0]); setCropY([0]); }}>Centralizar</Button>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingAvatar(null)}>Cancelar</Button>
            <Button type="button" disabled={uploadAvatar.isPending} onClick={async () => {
              if (!pendingAvatar) return;
              try {
                const cropped = await cropSquareImage(pendingAvatar, (cropZoom[0] ?? 1), (cropX[0] ?? 0), (cropY[0] ?? 0));
                const isOriginalUpload = pendingAvatar.name !== "avatar-atual.jpg" && !pendingAvatar.name.startsWith("avatar-source.");
                await uploadAvatar.mutateAsync({ file: cropped, ...(isOriginalUpload ? { originalFile: pendingAvatar } : {}) });
                setPendingAvatar(null);
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Não foi possível ajustar a imagem.");
              }
            }}>{uploadAvatar.isPending ? "Salvando…" : "Salvar fotografia"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
