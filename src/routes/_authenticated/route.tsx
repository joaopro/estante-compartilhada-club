import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { BookOpen, ClipboardList, LogOut, UserRound, Users, ShieldCheck, BarChart3, Settings } from "lucide-react";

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
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (l) => l.pathname });
  const desktopNav = useRef<HTMLElement>(null);
  const mobileNav = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const [bar, setBar] = useState<{ x: number; w: number } | null>(null);
  const { data: profile } = useQuery(profileQuery(user.id));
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

  useLayoutEffect(() => {
    const measure = () => {
      const read = (nav: HTMLElement | null) => {
        const el = nav?.querySelector<HTMLElement>('a[data-status="active"]');
        return el ? { x: el.offsetLeft, w: el.offsetWidth } : null;
      };
      setPill(read(desktopNav.current));
      setBar(read(mobileNav.current));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [pathname, isPlatformAdmin]);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }


  return (
    <div className="min-h-[100dvh] bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="app-header sticky top-0 z-30 bg-card/95 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-3 sm:px-5 lg:px-7">
          <Link to="/estante" aria-label="Estante, minha estante" className="shrink-0">
            <span className="hidden sm:inline-flex"><Logo className="[&>svg]:size-7 [&>span]:text-lg" /></span>
            <span className="sm:hidden"><Logo className="[&>img]:size-10 [&_span:first-child]:text-[1.25rem]" /></span>
          </Link>

          <nav ref={desktopNav} aria-label="Principal" className="relative hidden flex-1 items-center justify-center gap-1 md:flex">
            <span
              aria-hidden="true"
              className="nav-pill absolute top-1/2 h-9 -translate-y-1/2 rounded-full bg-primary shadow-sm"
              style={pill ? { left: pill.x, width: pill.w, opacity: 1 } : { opacity: 0 }}
            />
            {navigation.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group relative z-10 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground transition-all duration-200 hover:bg-accent/70 hover:text-foreground"
                activeProps={{ className: "text-primary-foreground hover:bg-transparent hover:text-primary-foreground" }}
              >
                <item.icon className="size-4 opacity-80" aria-hidden="true" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            <NotificationBell userId={user.id} />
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
        <div key={pathname} className="page-enter"><Outlet /></div>
        <footer className="mt-12 border-t border-border/70 py-5 text-center">
          <p className="font-display text-base italic text-muted-foreground">
            “Um livro é um jardim que se carrega no bolso.”
          </p>
          <p className="mt-1.5 text-[10px] font-semibold tracking-[0.2em] text-muted-foreground/70 uppercase">
            Estante · biblioteca compartilhada
          </p>
        </footer>
      </main>

      <nav
        ref={mobileNav}
        aria-label="Principal"
        className={`fixed inset-x-0 bottom-0 z-30 grid ${isPlatformAdmin ? "grid-cols-4" : "grid-cols-3"} border-t border-border bg-card/95 px-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-8px_28px_-22px_rgba(38,30,20,0.65)] backdrop-blur-xl md:hidden`}
      >
        <span
          aria-hidden="true"
          className="nav-pill absolute top-1.5 h-8 rounded-full bg-primary/12"
          style={bar ? { left: bar.x + bar.w * 0.2, width: bar.w * 0.6, opacity: 1 } : { opacity: 0 }}
        />
        {navigation.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="nav-tab relative z-10 flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-semibold text-muted-foreground transition-colors"
            activeProps={{ className: "text-primary" }}
          >
            <item.icon className="size-5" aria-hidden="true" />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
