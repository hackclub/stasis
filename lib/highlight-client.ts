import type { HLJSApi } from "highlight.js";

let hljsPromise: Promise<HLJSApi> | null = null;

export function loadHljs(): Promise<HLJSApi> {
  if (!hljsPromise) {
    hljsPromise = (async () => {
      const [
        { default: hljs },
        { default: javascript },
        { default: typescript },
        { default: python },
        { default: cpp },
        { default: c },
        { default: rust },
        { default: bash },
        { default: json },
        { default: yaml },
        { default: xml },
        { default: css },
        { default: markdown },
        { default: sql },
        { default: java },
        { default: go },
        { default: csharp },
        { default: plaintext },
      ] = await Promise.all([
        import("highlight.js/lib/core"),
        import("highlight.js/lib/languages/javascript"),
        import("highlight.js/lib/languages/typescript"),
        import("highlight.js/lib/languages/python"),
        import("highlight.js/lib/languages/cpp"),
        import("highlight.js/lib/languages/c"),
        import("highlight.js/lib/languages/rust"),
        import("highlight.js/lib/languages/bash"),
        import("highlight.js/lib/languages/json"),
        import("highlight.js/lib/languages/yaml"),
        import("highlight.js/lib/languages/xml"),
        import("highlight.js/lib/languages/css"),
        import("highlight.js/lib/languages/markdown"),
        import("highlight.js/lib/languages/sql"),
        import("highlight.js/lib/languages/java"),
        import("highlight.js/lib/languages/go"),
        import("highlight.js/lib/languages/csharp"),
        import("highlight.js/lib/languages/plaintext"),
      ]);

      hljs.registerLanguage("javascript", javascript);
      hljs.registerLanguage("typescript", typescript);
      hljs.registerLanguage("python", python);
      hljs.registerLanguage("cpp", cpp);
      hljs.registerLanguage("c", c);
      hljs.registerLanguage("rust", rust);
      hljs.registerLanguage("bash", bash);
      hljs.registerLanguage("json", json);
      hljs.registerLanguage("yaml", yaml);
      hljs.registerLanguage("xml", xml);
      hljs.registerLanguage("css", css);
      hljs.registerLanguage("markdown", markdown);
      hljs.registerLanguage("sql", sql);
      hljs.registerLanguage("java", java);
      hljs.registerLanguage("go", go);
      hljs.registerLanguage("csharp", csharp);
      hljs.registerLanguage("plaintext", plaintext);

      return hljs;
    })();
  }
  return hljsPromise;
}
