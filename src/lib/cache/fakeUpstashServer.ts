/**
 * Test helper: a tiny in-memory stand-in for Upstash's HTTP API, covering the commands the app
 * uses, so tests run the real client and count exactly the commands Upstash would bill.
 */
export function createFakeUpstashServer() {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const lists = new Map<string, string[]>();
  const commands: string[][] = [];

  function run([name, key, ...args]: string[]): unknown {
    switch (name.toLowerCase()) {
      case "get":
        return strings.get(key) ?? null;
      case "set":
        strings.set(key, args[0]);
        return "OK";
      case "incrby": {
        const total = Number(strings.get(key) ?? 0) + Number(args[0]);
        strings.set(key, String(total));
        return total;
      }
      case "del":
        return Number(strings.delete(key) || hashes.delete(key) || lists.delete(key));
      case "hset": {
        const hash = hashes.get(key) ?? new Map<string, string>();
        for (let index = 0; index < args.length; index += 2) hash.set(args[index], args[index + 1]);
        hashes.set(key, hash);
        return args.length / 2;
      }
      case "hmget":
        return args.map((field) => hashes.get(key)?.get(field) ?? null);
      case "rpush": {
        const list = [...(lists.get(key) ?? []), ...args];
        lists.set(key, list);
        return list.length;
      }
      case "lrange":
        return (lists.get(key) ?? []).slice(Number(args[0]), Number(args[1]) + 1);
      case "llen":
        return lists.get(key)?.length ?? 0;
      case "expire":
      case "expireat":
        return 1;
      default:
        throw new Error(`The fake Upstash server doesn't support ${name}`);
    }
  }

  const fetch = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const body = JSON.parse(String(init?.body)) as unknown[];
    const isBatch = /\/(pipeline|multi-exec)$/.test(String(url));
    const requestCommands = (isBatch ? body : [body]).map((command) => (command as unknown[]).map(String));
    commands.push(...requestCommands);
    const results = requestCommands.map((command) => ({ result: encode(run(command)) }));
    return Response.json(isBatch ? results : results[0]);
  };

  return { fetch, commands };
}

// Upstash sends strings base64-encoded, except "OK".
function encode(result: unknown): unknown {
  if (Array.isArray(result)) return result.map(encode);
  return typeof result === "string" && result !== "OK" ? Buffer.from(result).toString("base64") : result;
}
