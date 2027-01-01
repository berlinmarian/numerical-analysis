import { useRef } from "react";
import { Menu, ArrowUpRight, Check, List, X } from "lucide-react";
import { methods } from "./model";
export const systemNames = {
  broyden: "Broyden’s Method",
  "newton-system": "Newton Method for Systems",
};
export function Navigation({ method }: { method: string }) {
  const menu = useRef<HTMLDialogElement>(null);
  return (
    <>
      {" "}
      <header>
        <nav>
          <button
            aria-label="Open methods"
            title="Methods"
            onClick={() => menu.current?.showModal()}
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
      </header>{" "}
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
          <section aria-labelledby="single-equations">
            <h3 id="single-equations">
              Single Equations <span>f(x) = 0</span>
            </h3>
            {Object.entries(methods).map(([slug, name]) => (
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
          </section>
          <section aria-labelledby="systems-title">
            <h3 id="systems-title">
              Nonlinear Systems <span>F(x) = 0</span>
            </h3>
            {Object.entries(systemNames).map(([slug, name]) => (
              <a
                key={slug}
                href={"/methods/" + slug}
                aria-current={slug === method ? "page" : undefined}
                onClick={(e) => {
                  if (slug === method) {
                    e.preventDefault();
                    menu.current?.close();
                  }
                }}
              >
                {name}
                {slug === method && <Check />}
              </a>
            ))}
          </section>
        </div>
      </dialog>
    </>
  );
}
