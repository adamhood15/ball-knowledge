/**
 * Upstash bills by the command, and refuses everything once the plan's 500,000 a month are used.
 * This keeps the app under that: 15,000 a day is 465,000 in the longest month,
 * and what's left covers each server's last, refused reservation and requests made outside the app.
 */
export const DAILY_COMMAND_LIMIT = 15_000;

/** Far more than any page or refresh needs. A bigger request is a bug, such as one write per player. */
export const MAX_COMMANDS_PER_REQUEST = 50;

// Each server takes a block of the day's commands at a time, so counting costs about 2%.
const COMMANDS_PER_RESERVATION = 100;
/** What reserving a block costs in commands itself (see redisClient). */
export const RESERVATION_COST = 2;

export class RedisBudgetExceededError extends Error {
  constructor() {
    super(`The app's limit of ${DAILY_COMMAND_LIMIT} Redis commands a day is used up until midnight UTC.`);
    this.name = "RedisBudgetExceededError";
  }
}

export class RedisRequestTooLargeError extends Error {
  constructor(commandCount: number) {
    super(
      `Refused to send ${commandCount} commands in one Redis request (the most is ${MAX_COMMANDS_PER_REQUEST}). ` +
        "Store many items as fields of one hash, or as one list, instead of one key each.",
    );
    this.name = "RedisRequestTooLargeError";
  }
}

export interface RedisCommandBudget {
  /** Resolves if these commands may be sent now; throws, before anything is sent, if not. */
  spend(commandCount: number): Promise<void>;
}

export function createRedisCommandBudget({
  reserveCommands,
  now,
}: {
  /** Adds to the day's count, shared by every server, and returns the new total. */
  reserveCommands: (day: string, commandCount: number) => Promise<number>;
  now: () => Date;
}): RedisCommandBudget {
  let reservedDay = "";
  let commandsLeftInReservation = 0;
  let isDaySpent = false;
  let pendingReservation: Promise<void> | null = null;

  function startNewDayIfNeeded(): void {
    const today = now().toISOString().slice(0, 10);
    if (today === reservedDay) return;
    reservedDay = today;
    commandsLeftInReservation = 0;
    isDaySpent = false;
  }

  async function reserveNextBlock(day: string): Promise<void> {
    const commandsUsedToday = await reserveCommands(day, COMMANDS_PER_RESERVATION);
    if (day !== reservedDay) return;
    if (commandsUsedToday > DAILY_COMMAND_LIMIT) {
      isDaySpent = true;
      console.error(new RedisBudgetExceededError().message);
    } else {
      commandsLeftInReservation += COMMANDS_PER_RESERVATION - RESERVATION_COST;
    }
  }

  return {
    async spend(commandCount) {
      if (commandCount > MAX_COMMANDS_PER_REQUEST) throw new RedisRequestTooLargeError(commandCount);

      startNewDayIfNeeded();
      while (commandsLeftInReservation < commandCount) {
        if (isDaySpent) throw new RedisBudgetExceededError();
        pendingReservation ??= reserveNextBlock(reservedDay).finally(() => (pendingReservation = null));
        await pendingReservation;
        startNewDayIfNeeded();
      }
      commandsLeftInReservation -= commandCount;
    },
  };
}

/** How many commands Upstash bills for one HTTP request from its client. */
export function countCommands({ path, body }: { path?: string[]; body?: unknown }): number {
  const isTransaction = path?.[0] === "multi-exec";
  const isBatch = isTransaction || path?.[0] === "pipeline";
  if (!isBatch || !Array.isArray(body)) return 1;
  // MULTI and EXEC may be billed too, so count them to be safe.
  return body.length + (isTransaction ? 2 : 0);
}
