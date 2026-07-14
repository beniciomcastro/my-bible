const jobs = [];
const activeKeys = new Set();
let running = false;

const WAIT_BETWEEN_CALLS_MS = Number(process.env.GEMINI_QUEUE_DELAY_MS || 12000);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function enqueueJob(key, task) {
  if (activeKeys.has(key)) return { queued: false, key };
  activeKeys.add(key);
  jobs.push({ key, task });
  runQueue().catch((error) => console.error("Erro na fila Gemini:", error));
  return { queued: true, key };
}

export function getQueueStatus() {
  return { running, size: jobs.length, active: activeKeys.size };
}

async function runQueue() {
  if (running) return;
  running = true;

  while (jobs.length) {
    const job = jobs.shift();
    try {
      await job.task();
    } catch (error) {
      console.error(`Job ${job.key} falhou:`, error.message);
    } finally {
      activeKeys.delete(job.key);
      if (jobs.length) await sleep(WAIT_BETWEEN_CALLS_MS);
    }
  }

  running = false;
}
