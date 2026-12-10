/** Transizione d'ingresso a ogni cambio pagina. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
