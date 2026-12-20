import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { BookOpen, ClipboardList, LogOut, UserRound, Users, ShieldCheck, BarChart3, Settings } from "lucide-react";

import { GlobalSearch } from "@/components/global-search";
import { FloatingNavigation } from "@/components/floating-navigation";
import { InstallApp } from "@/components/install-app";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notification-bell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { profileQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth", search: { returnTo: `${location.pathname}${location.searchStr}` } });
    const { data: profile, error } = await supabase.from("profiles").select("onboarded_at, whatsapp").eq("id", data.user.id).maybeSingle();
    if (error) throw error;
    const completed = Boolean(profile?.onboarded_at && profile.whatsapp);
    if (!completed && location.pathname !== "/boas-vindas") throw redirect({ to: "/boas-vindas", replace: true });
    if (completed && location.pathname === "/boas-vindas") throw redirect({ to: "/estante", replace: true });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  component: AppShell,
});

const NAV = [
  { to: "/estante", label: "Minha estante", icon: BookOpen },
  { to: "/grupos", label: "Grupos", icon: Users },
  { to: "/emprestimos", label: "Empréstimos", icon: ClipboardList },

] as const;

function AppShell() {
  const { user } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const previousPath = useRef(pathname);
  const [direction, setDirection] = useState(0);
  useLayoutEffect(() => {
    const order = ["/estante", "/grupos", "/emprestimos", "/admin"];
    const from = order.indexOf(previousPath.current);
    const to = order.indexOf(pathname);
    setDirection(from < 0 || to < 0 ? 0 : Math.sign(to - from));
    previousPath.current = pathname;
  }, [pathname]);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: profile } = useQuery(profileQuery(user.id));
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  useEffect(() => {
    void supabase.rpc("generate_loan_due_reminders").then(({ error }) => {
      if (!error) void queryClient.invalidateQueries({ queryKey: ["notifications", user.id] });
    });
  }, [queryClient, user.id]);
  const { data: isPlatformAdmin } = useQuery({
    queryKey: ["platform-admin-role", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });

  const navigation = isPlatformAdmin
    ? [...NAV, { to: "/admin" as const, label: "Admin", icon: ShieldCheck }]
    : NAV;

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }


  if (pathname === "/boas-vindas") return <Outlet />;

  return (
    <div className="library-shell min-h-[100dvh] pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="app-header floating-header sticky z-30" data-scrolled={scrolled}>
        <div className="header-content flex items-center gap-3 px-3 sm:gap-5 sm:px-5">
          <Link to="/estante" aria-label="Estante, minha estante" className="brand-link min-w-0 shrink-0">
            <Logo className="header-logo" />
          </Link>

          <div className="hidden flex-1 justify-center md:flex"><FloatingNavigation items={navigation} pathname={pathname} /></div>

          <div className="header-actions ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
            <GlobalSearch userId={user.id} />
            <NotificationBell userId={user.id} />
            <InstallApp />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-9 rounded-full p-0" aria-label="Abrir perfil">
                  <Avatar className="size-8 border border-border">
                    <AvatarImage src={profile?.avatar_url ?? undefined} alt="" />
                    <AvatarFallback className="bg-primary/10 text-primary"><UserRound className="size-4" /></AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem asChild>
                  <Link to="/perfil"><Settings className="size-4" /> Ajustes do perfil</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/estatisticas"><BarChart3 className="size-4" /> Estatísticas</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void handleSignOut()}>
                  <LogOut className="size-4" /> Sair da conta
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="app-main mx-auto min-h-[calc(100dvh-4rem-env(safe-area-inset-top))] max-w-7xl px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div key={pathname} className="page-enter" style={{ "--page-offset": `${direction * 12}px` } as CSSProperties}><Outlet /></div>
        <footer className="mt-12 border-t border-border/70 py-5 text-center">
          <p className="font-display text-base italic text-muted-foreground">
            “Um livro é um jardim que se carrega no bolso.”
          </p>
          <p className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] text-muted-foreground/70 uppercase">
            Estante · biblioteca compartilhada
          </p>
        </footer>
      </main>

      <FloatingNavigation items={navigation} pathname={pathname} mobile />
    </div>
  );
}
