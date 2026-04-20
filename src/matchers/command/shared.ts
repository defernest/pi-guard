export type DangerousCommandMatch = {
  kind: "dangerous";
  description: string;
  pattern: string;
};

export type DangerousCommandMatcher = (segments: string[][]) => string | undefined;

export function tokenizeCommand(command: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;
  let escaped = false;

  const pushCurrent = () => {
    if (current.length > 0) {
      tokens.push(current);
      current = "";
    }
  };

  for (let i = 0; i < command.length; i += 1) {
    const char = command[i];
    if (!char) continue;

    if (escaped) {
      current += char;
      escaped = false;
      continue;
    }

    if (char === "\\") {
      if (quote === "'") {
        current += char;
      } else {
        escaped = true;
      }
      continue;
    }

    if (quote) {
      if (char === quote) {
        quote = null;
      } else {
        current += char;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }

    if (/\s/.test(char)) {
      pushCurrent();
      continue;
    }

    if (char === "&" && command[i + 1] === "&") {
      pushCurrent();
      tokens.push("&&");
      i += 1;
      continue;
    }

    if (char === "|" && command[i + 1] === "|") {
      pushCurrent();
      tokens.push("||");
      i += 1;
      continue;
    }

    if (char === ";" || char === "|") {
      pushCurrent();
      tokens.push(char);
      continue;
    }

    current += char;
  }

  pushCurrent();
  return tokens;
}

export function splitIntoSegments(tokens: string[]): string[][] {
  const segments: string[][] = [];
  let current: string[] = [];

  for (const token of tokens) {
    if (token === ";" || token === "&&" || token === "||" || token === "|") {
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
      continue;
    }

    current.push(token);
  }

  if (current.length > 0) {
    segments.push(current);
  }

  return segments;
}

export function hasArg(words: string[], prefix: string): boolean {
  return words.some((word) => word.startsWith(prefix));
}

export function hasShortFlag(words: string[], flag: string): boolean {
  return words.some((word) => {
    if (!word.startsWith("-") || word.startsWith("--")) {
      return false;
    }

    const flags = word.slice(1);
    return flags.length > 0 && /^[A-Za-z]+$/.test(flags) && flags.includes(flag);
  });
}

export function hasLongOption(words: string[], option: string): boolean {
  return words.some((word) => word === `--${option}` || word.startsWith(`--${option}=`));
}

export function hasExactWord(words: string[], exactWords: string[]): boolean {
  return words.some((word) => exactWords.includes(word));
}
