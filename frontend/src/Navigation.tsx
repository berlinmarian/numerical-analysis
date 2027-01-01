import { useRef, useState } from "react";
import { ChevronRight, Menu, ArrowUpRight, Check, List, X } from "lucide-react";
import { methods } from "./model";
export const systemNames = {
  broyden: "Broyden’s Method",
  "newton-system": "Newton Method for Systems",
};
const categories = [
  {
    id: "single-equations",
    title: "Single Equations",
    formula: "f(x) = 0",
    links: methods,
  },
  {
    id: "systems-title",
    title: "Nonlinear Systems",
    formula: "F(x) = 0",
    links: systemNames,
  },
];

export function Navigation({ method }: { method: string }) {
  const menu = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState<string[]>([]);
  return (
    <>
      <header>
        <nav>
          <button
            aria-label="Open methods"
            title="Methods"
            onClick={() => {
              setExpanded([]);
              menu.current?.showModal();
            }}
          >
            <Menu />
          </button>
          <img width="33" height="33" src="/mark.svg" alt="" />
          <span>Numerical Analysis</span>
          <a
            href="https://github.com/berlinmarian/numerical-analysis"
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ArrowUpRight />
          </a>
        </nav>
      </header>
      <dialog
        className="drawer"
        ref={menu}
        aria-label="Methods"
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div>
          <div className="bar">
            <h2>
              <List />
              Methods
            </h2>
            <button aria-label="Close" onClick={() => menu.current?.close()}>
              <X />
            </button>
          </div>
          {categories.map(({ id, title, formula, links }) => {
            const open = expanded.includes(id);
            return (
              <section key={id} aria-labelledby={id}>
                <h3>
                  <button
                    id={id}
                    aria-expanded={open}
                    aria-controls={id + "-links"}
                    onClick={() =>
                      setExpanded((list) =>
                        list.includes(id)
                          ? list.filter((key) => key !== id)
                          : [...list, id],
                      )
                    }
                  >
                    <ChevronRight aria-hidden="true" />
                    {title}
                    <span aria-hidden="true">{formula}</span>
                  </button>
                </h3>
                <div id={id + "-links"} hidden={!open}>
                  {Object.entries(links).map(([slug, name]) => (
                    <a
                      key={slug}
                      aria-current={slug === method ? "page" : undefined}
                      href={"/methods/" + slug}
                      onClick={(e) => {
                        if (slug !== method) return;
                        e.preventDefault();
                        history.replaceState(null, "", "/methods/" + slug);
                        menu.current?.close();
                      }}
                    >
                      {name}
                      {slug === method && <Check />}
                    </a>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </dialog>
    </>
  );
}
