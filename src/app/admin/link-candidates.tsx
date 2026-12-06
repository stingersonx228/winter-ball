"use client";

import { createContext, useContext } from "react";

export type LinkCandidate = { id: string; label: string };

// Список заявок без пары для ручного связывания. Передаётся один раз на страницу,
// а не в каждую карточку: иначе при сотнях заявок страница раздувается квадратично.
const LinkCandidatesContext = createContext<LinkCandidate[]>([]);

export function LinkCandidatesProvider({
  candidates,
  children,
}: {
  candidates: LinkCandidate[];
  children: React.ReactNode;
}) {
  return <LinkCandidatesContext value={candidates}>{children}</LinkCandidatesContext>;
}

export function useLinkCandidates(): LinkCandidate[] {
  return useContext(LinkCandidatesContext);
}
