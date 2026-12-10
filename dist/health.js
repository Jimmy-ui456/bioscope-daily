// Derive display-only health from saved metadata and the optional local API.
// A readable published snapshot is not evidence that a cloud task is healthy.
function recordedTime(value) {
  return typeof value === 'string' && value.trim() && Number.isFinite(Date.parse(value)) ? value : null;
}

function recordedMessage(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function nonnegativeCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function collectionHealth({
  library = null, backend = null, now = new Date(), staleAfterHours = 36, sharedAvailable = true, sharedSnapshotStatus,
} = {}) {
  const automation = library?.automation;
  const local = backend?.available === true;
  const mode = local ? 'local' : 'snapshot';
  const snapshotAt = recordedTime(library?.fetchedAt);
  const completedAt = recordedTime(automation?.completedAt);
  const nowAt = new Date(now).getTime();
  const ageHours = snapshotAt && Number.isFinite(nowAt) ? (nowAt - Date.parse(snapshotAt)) / 3600000 : null;
  const threshold = typeof staleAfterHours === 'number' && Number.isFinite(staleAfterHours) && staleAfterHours > 0 ? staleAfterHours : 36;
  const stats = Array.isArray(library?.stats) ? library.stats : [];
  const failedStats = stats.filter(stat => recordedMessage(stat?.error)).length;
  const failedTopics = Math.max(nonnegativeCount(automation?.failedTopics), failedStats);
  const analysisFailures = nonnegativeCount(automation?.analysisFailures);
  const result = (level, label, message = '') => ({ level, label, message, snapshotAt, completedAt, ageHours, mode, analysisFailures });
  // A later successful pipeline supersedes older errors from either local entry point.
  // Missing error timestamps remain visible because their order cannot be verified.
  const currentError = value => {
    const errorAt = recordedTime(value);
    return !errorAt || !completedAt || Date.parse(errorAt) > Date.parse(completedAt);
  };

  if (local && backend.pipelineBusy === true) {
    return result('running', '本地后台任务运行中', '正在更新，仍可阅读上次发布的文献。');
  }
  const jobError = local && recordedMessage(backend.lastJobError);
  if (jobError && currentError(backend.lastJobErrorAt)) return result('error', '最近本地任务失败', `${jobError} 可继续阅读已保存的文献。`);
  const schedulerError = local && recordedMessage(backend.scheduler?.error);
  if (schedulerError && currentError(backend.scheduler?.lastAttemptAt)) {
    const partial = backend.scheduler?.completion === 'partial';
    return result(partial ? 'warning' : 'error', partial ? '本地采集部分完成' : '本地定时任务异常', schedulerError);
  }
  if (local && backend.scheduler?.completion === 'running' && currentError(backend.scheduler.lastAttemptAt)) {
    return result('warning', '最近定时任务结果未确认', '请在运行记录中查看任务结果。');
  }
  const statusWarning = local && recordedMessage(backend.statusWarning);
  if (statusWarning) return result('warning', '本地状态未能读取', statusWarning);
  const savedFailures = failedTopics ? ` 上次更新有 ${failedTopics} 个研究方向未完整收录。` : '';
  if (sharedSnapshotStatus === 'stale') {
    return result('warning', '收到较旧的共享快照', '当前展示较新的已保存文献。' + savedFailures);
  }
  const readable = sharedSnapshotStatus === 'same' || sharedSnapshotStatus === 'updated';
  if (sharedSnapshotStatus === 'unavailable' || (!readable && sharedAvailable === false)) {
    return result('warning', '共享文献库读取失败', '请稍后刷新。已保存的文献仍可阅读。' + savedFailures);
  }
  if (failedTopics) {
    const allFailed = stats.length > 0 && failedStats === stats.length && !stats.some(stat => stat?.count > 0);
    return result(allFailed ? 'error' : 'warning', allFailed ? '采集未完成' : '采集部分完成',
      `${failedTopics} 个研究方向未能完整更新，已保留可用结果。`);
  }
  const startedAt = recordedTime(automation?.lastRunAt);
  if (startedAt && (!completedAt || Date.parse(startedAt) > Date.parse(completedAt))) {
    return result('warning', '后台输出尚未确认完成', '文献已保存。请在运行记录中查看日报和订阅的发布进度。');
  }
  if (!snapshotAt) return result('unknown', '暂无文献更新时间', '请稍后刷新或查看更新记录。');
  if (!Number.isFinite(nowAt)) return result('unknown', '无法核对快照时间', '请检查设备时间。');
  if (ageHours < -5 / 60) return result('warning', '快照时间异常', '文献库显示的更新时间晚于设备时间。请检查设备时钟。');
  if (ageHours > threshold) {
    return result('warning', '采集快照较旧', `文献库已超过 ${threshold} 小时未更新。可查看更新记录。`);
  }
  if (local && backend.schedulerEnabled === false) {
    return result('warning', '本地定时采集未启用', '可点击「更新文献」手动获取新文献。');
  }
  if (local) return result('ok', '本地服务可用');
  return result('ok', '文献库已加载');
}
