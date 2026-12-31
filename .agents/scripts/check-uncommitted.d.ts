export interface StopHookPayload {
  terminationReason?: string;
  fullyIdle?: boolean;
  continuationActive?: boolean;
  cwd?: string;
}

export interface StopHookDecision {
  decision?: "continue";
  reason?: string;
}

export function parseGitStatusPaths(porcelainOutput: string): string[];

export function evaluateStopDecision(
  payload: StopHookPayload,
  porcelainOutput: string
): StopHookDecision;

export function runStopHookForRepo(
  payload: StopHookPayload,
  repoDir: string
): StopHookDecision;
