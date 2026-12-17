import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const BOOKS = [
  { title: "Dom Casmurro", author: "Machado de Assis", tone: "bg-spine-1 text-primary-foreground", genre: "Literatura clássica" },
  { title: "O Cortiço", author: "Aluísio Azevedo", tone: "bg-spine-2 text-primary-foreground", genre: "Romance" },
  { title: "Iracema", author: "José de Alencar", tone: "bg-spine-4 text-foreground", genre: "Literatura clássica" },
  { title: "Os Sertões", author: "Euclides da Cunha", tone: "bg-spine-3 text-primary-foreground", genre: "História" },
  { title: "Memórias Póstumas de Brás Cubas", author: "Machado de Assis", tone: "bg-spine-5 text-primary-foreground", genre: "Literatura clássica" },
  { title: "O Guarani", author: "José de Alencar", tone: "bg-spine-1 text-primary-foreground", genre: "Romance" },
];

/** A clearly-labelled sample shelf: its books never become the visitor's records. */
export function HeroLibrary() {
  const [selected, setSelected] = useState<number | null>(null);
  const book = selected === null ? null : BOOKS[selected];
  return (
    <div className="classic-panel relative p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-gold/30 pb-4"><div><p className="text-[9px] font-semibold tracking-[0.2em] text-ember uppercase">Um lugar para cada história</p><h2 className="mt-1 font-display text-2xl">A sua próxima estante</h2></div><BookOpen className="size-6 shrink-0 text-primary" /></div>
      <ul className="bookshelf mt-5" aria-label="Estante de demonstração">{BOOKS.map((b, index) => <li key={b.title}><button type="button" aria-label={`Conhecer ${b.title}`} onClick={() => setSelected(index)} className={`bookshelf-book hero-book w-auto flex-col justify-between border-l-4 border-foreground/15 px-2 py-3 text-center ${b.tone}`}><span className="text-[8px] uppercase tracking-widest opacity-80">{b.author}</span><span className="font-display text-sm leading-tight font-semibold sm:text-base">{b.title}</span><span className="mx-auto h-px w-8 bg-current opacity-50" /></button></li>)}</ul>
      {book ? <div key={book.title} className="section-reveal mt-4 rounded-xl border border-gold/30 bg-secondary/40 p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><Badge variant="outline">{book.genre}</Badge><h3 className="mt-2 font-display text-xl">{book.title}</h3><p className="mt-1 text-xs text-muted-foreground">{book.author}</p></div><Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Fechar a ficha de demonstração" onClick={() => setSelected(null)}><X className="size-4" /></Button></div><Button asChild size="sm" className="mt-4 rounded-full"><Link to="/auth">Montar minha própria estante <ArrowUpRight className="size-4" /></Link></Button></div>
        : <p className="mt-4 text-center text-xs text-muted-foreground">Toque em um livro e experimente a estante.</p>}
      <p className="mt-4 text-center text-[9px] font-semibold tracking-[0.18em] text-muted-foreground/70 uppercase">Demonstração · títulos e capas ilustrativos</p>
    </div>
  );
}
