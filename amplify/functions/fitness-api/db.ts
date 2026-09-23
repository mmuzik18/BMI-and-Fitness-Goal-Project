import {
  RDSDataClient,
  ExecuteStatementCommand,
  BeginTransactionCommand,
  CommitTransactionCommand,
  RollbackTransactionCommand,
  type SqlParameter,
} from "@aws-sdk/client-rds-data";

export type DbConfig = {
  region: string;
  clusterArn: string;
  secretArn: string;
  databaseName: string;
};

export type Params = Record<string, string | number | boolean | null | undefined>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Converts { name: value } into the typed parameter list the Data API expects.
 * Values are always sent as parameters, never pasted into the SQL string,
 * which is what prevents SQL injection.
 */
function toSqlParameters(params: Params): SqlParameter[] {
  return Object.entries(params).map(([name, value]) => {
    if (value === null || value === undefined) return { name, value: { isNull: true } };
    if (typeof value === "boolean") return { name, value: { booleanValue: value } };
    if (typeof value === "number") {
      return Number.isInteger(value)
        ? { name, value: { longValue: value } }
        : { name, value: { doubleValue: value } };
    }
    return { name, value: { stringValue: value } };
  });
}

export function createDb(config: DbConfig) {
  const client = new RDSDataClient({ region: config.region });
  const target = {
    resourceArn: config.clusterArn,
    secretArn: config.secretArn,
    database: config.databaseName,
  };

  /**
   * The database pauses itself when idle. The first request after a pause
   * fails with DatabaseResumingException while it wakes up (about 15 seconds),
   * so we retry until it is ready.
   */
  async function withResumeRetry<T>(fn: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fn();
      } catch (error) {
        const name = (error as { name?: string }).name;
        if (name !== "DatabaseResumingException" || attempt >= 12) throw error;
        await sleep(2500);
      }
    }
  }

  async function query<T = Record<string, unknown>>(
    sql: string,
    params: Params = {},
    transactionId?: string
  ): Promise<T[]> {
    const result = await withResumeRetry(() =>
      client.send(
        new ExecuteStatementCommand({
          ...target,
          sql,
          parameters: toSqlParameters(params),
          formatRecordsAs: "JSON",
          transactionId,
        })
      )
    );
    return result.formattedRecords ? (JSON.parse(result.formattedRecords) as T[]) : [];
  }

  async function execute(sql: string, params: Params = {}, transactionId?: string) {
    const result = await withResumeRetry(() =>
      client.send(
        new ExecuteStatementCommand({
          ...target,
          sql,
          parameters: toSqlParameters(params),
          transactionId,
        })
      )
    );
    return result.numberOfRecordsUpdated ?? 0;
  }

  /** Runs several statements so they either all succeed or all get undone. */
  async function transaction<T>(fn: (transactionId: string) => Promise<T>): Promise<T> {
    const { transactionId } = await withResumeRetry(() =>
      client.send(new BeginTransactionCommand(target))
    );
    try {
      const result = await fn(transactionId!);
      await client.send(new CommitTransactionCommand({ ...target, transactionId }));
      return result;
    } catch (error) {
      await client.send(new RollbackTransactionCommand({ ...target, transactionId }));
      throw error;
    }
  }

  return { query, execute, transaction };
}
