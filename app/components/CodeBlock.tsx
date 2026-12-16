"use client";

import { useEffect, useRef } from "react";
import { loadHljs } from "@/lib/highlight-client";

interface CodeBlockProps {
  children: string;
  className?: string;
}

export function CodeBlock({ children, className }: Readonly<CodeBlockProps>) {
  const codeRef = useRef<HTMLElement>(null);
  const language = className?.replace("language-", "") || "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const el = codeRef.current;
      if (!el || !language) return;
      const hljs = await loadHljs();
      if (cancelled || !hljs.getLanguage(language)) return;
      hljs.highlightElement(el);
    })();
    return () => {
      cancelled = true;
    };
  }, [children, language]);

  return (
    <pre className="!bg-[#0d1117] overflow-x-auto mb-4 p-4">
      <code ref={codeRef} className={`language-${language} text-sm font-mono`}>
        {children}
      </code>
    </pre>
  );
}
