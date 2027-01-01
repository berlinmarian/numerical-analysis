import { memo, useEffect, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { post } from "./model";

export const Formula = memo(function Formula({ latex }: { latex: string }) {
  const element = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    katex.render(latex, element.current!, {
      throwOnError: false,
      trust: false,
      maxSize: 6,
    });
  }, [latex]);
  return <span ref={element} />;
});

export function Preview({
  expression,
  symbol = "f",
}: {
  expression: string;
  symbol?: string;
}) {
  const [preview, setPreview] = useState<{ latex?: string; error?: string }>(
    {},
  );
  useEffect(() => {
    if (!expression.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await post<{ latex: string }>(
          "preview",
          { function: expression },
          controller.signal,
        );
        if (!controller.signal.aborted) setPreview(result);
      } catch (error) {
        if (!controller.signal.aborted)
          setPreview({
            error:
              error instanceof Error ? error.message : "Preview unavailable.",
          });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [expression]);

  return (
    <div className="preview" id="preview" aria-live="polite">
      {preview.latex && <Formula latex={symbol + "(x) = " + preview.latex} />}
      {preview.error && <span className="syntax">{preview.error}</span>}
    </div>
  );
}
