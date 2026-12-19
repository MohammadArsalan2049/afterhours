export function applyTriage(queue, rankedKeys = [], skipKeys = []) {
  const queueMap = new Map();
  for (const item of queue) {
    queueMap.set(item.issueKey, { ...item });
  }

  const resultQueue = [];
  const processedKeys = new Set();

  for (const key of rankedKeys) {
    if (queueMap.has(key) && !processedKeys.has(key)) {
      resultQueue.push(queueMap.get(key));
      processedKeys.add(key);
    }
  }

  // remaining non-skipped items in original order
  for (const item of queue) {
    if (!processedKeys.has(item.issueKey)) {
      resultQueue.push(queueMap.get(item.issueKey));
      processedKeys.add(item.issueKey);
    }
  }

  const skipped = [];
  for (const sk of skipKeys) {
    const key = typeof sk === 'string' ? sk : sk.issueKey;
    const reason = typeof sk === 'string' ? 'deprioritised by triage' : (sk.reason ?? 'deprioritised by triage');
    if (queueMap.has(key)) {
      const item = { ...queueMap.get(key), status: 'skipped', reason: 'triage: ' + reason };
      skipped.push(item);
    }
  }

  const skippedKeys = new Set(skipped.map(i => i.issueKey));
  const finalQueue = resultQueue.filter(i => !skippedKeys.has(i.issueKey));

  return { queue: finalQueue, skipped };
}

export function deterministicTriage(queue, { maxEffortMinutes = 30 } = {}) {
  const rankedKeys = [];
  const skipKeys = [];

  const validItems = [];
  for (const item of queue) {
    const effort = item.effortMinutes ?? 30;
    if (effort > maxEffortMinutes) {
      skipKeys.push({
        issueKey: item.issueKey,
        reason: `effort ${effort}min exceeds overnight cap ${maxEffortMinutes}min`
      });
    } else {
      validItems.push(item);
    }
  }

  validItems.sort((a, b) =>
    ((a.effortMinutes ?? 30) - (b.effortMinutes ?? 30)) ||
    a.issueKey.localeCompare(b.issueKey)
  );

  for (const item of validItems) {
    rankedKeys.push(item.issueKey);
  }

  return {
    mode: 'dry-run-deterministic',
    rankedKeys,
    skipKeys
  };
}
