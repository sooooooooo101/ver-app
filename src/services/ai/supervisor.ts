import type { Plan, PlanTask } from "./orchestrator";

export type TaskStatus = "pending" | "running" | "completed" | "failed";

export interface TaskState {
  task: PlanTask;
  status: TaskStatus;
  retryCount: number;
}

export interface SupervisorResult {
  success: boolean;
  states: TaskState[];
  stoppedReason?: "max_steps_exceeded" | "replan_required" | "completed";
}

const MAX_STEPS = 100;

async function executeTask(task: PlanTask): Promise<void> {
  // Mock executor — replace with real tool dispatch in Phase 2
  console.log(`[Executor] Running task ${task.id} [${task.type}]: ${task.input}`);
}

async function replan(failedTask: PlanTask): Promise<void> {
  // Mock replan trigger — replace with orchestrator.generatePlan call in Phase 2
  console.warn(`[Supervisor] Replan triggered due to exhausted retries on task ${failedTask.id} [${failedTask.type}]`);
}

export async function runSupervisor(plan: Plan): Promise<SupervisorResult> {
  const states = new Map<number, TaskState>(
    plan.tasks.map((task) => [
      task.id,
      { task, status: "pending" as TaskStatus, retryCount: 0 },
    ])
  );

  let totalSteps = 0;

  while (true) {
    // ④ 無限ループ防止
    if (totalSteps > MAX_STEPS) {
      console.error(`[Supervisor] MAX_STEPS (${MAX_STEPS}) exceeded. Stopping.`);
      return {
        success: false,
        states: Array.from(states.values()),
        stoppedReason: "max_steps_exceeded",
      };
    }
    totalSteps++;

    // 終了判定：全タスクが completed または failed
    const allDone = Array.from(states.values()).every(
      (s) => s.status === "completed" || s.status === "failed"
    );
    if (allDone) break;

    let progress = false;

    for (const state of states.values()) {
      if (state.status !== "pending" && state.status !== "failed") continue;

      // ② リトライ制御
      if (state.status === "failed") {
        if (state.retryCount < state.task.retry) {
          console.log(`[Supervisor] Retrying task ${state.task.id} (attempt ${state.retryCount + 1}/${state.task.retry})`);
          state.retryCount++;
          state.status = "running";
          try {
            await executeTask(state.task);
            state.status = "completed";
            progress = true;
          } catch {
            state.status = "failed";
          }
        } else {
          // ③ 再計画のトリガー：リトライ上限到達
          await replan(state.task);
          return {
            success: false,
            states: Array.from(states.values()),
            stoppedReason: "replan_required",
          };
        }
        continue;
      }

      // ① 実行準備判定：depends_on がすべて completed か確認
      const depsCompleted = state.task.depends_on.every(
        (depId) => states.get(depId)?.status === "completed"
      );
      if (!depsCompleted) continue;

      state.status = "running";
      try {
        await executeTask(state.task);
        state.status = "completed";
        progress = true;
      } catch {
        state.status = "failed";
        // フォールスルー：次ループでリトライ判定
      }
    }

    // デッドロック検出：進展がなく、pending/running/failed タスクが残っている場合
    if (!progress) {
      const blocked = Array.from(states.values()).filter(
        (s) => s.status === "pending" || s.status === "running"
      );
      if (blocked.length > 0) {
        console.error("[Supervisor] Deadlock detected. Stopping.");
        return {
          success: false,
          states: Array.from(states.values()),
          stoppedReason: "replan_required",
        };
      }
      break;
    }
  }

  const allCompleted = Array.from(states.values()).every((s) => s.status === "completed");
  return {
    success: allCompleted,
    states: Array.from(states.values()),
    stoppedReason: "completed",
  };
}
