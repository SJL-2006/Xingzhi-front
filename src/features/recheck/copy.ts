export const RECHECK_COPY = {
  title: '复核任务',
  description:
    '系统按风险等级生成复核节奏。按时上传心电或手动标记完成，能帮助及时发现节律变化。',
  emptyTitle: '当前没有待复核任务',
  emptyDescription: '系统会在风险等级变化或到达复核时间时生成任务。也可以主动上传心电进行筛查。',
  goMeasure: '去测一次',
  markDone: '标记已完成',
  modalTitle: '确认完成本次复核？',
  modalDescription: '确认后该任务会从待办中移除。若尚未上传心电，建议先上传以获得筛查结果。',
  noteLabel: '备注（可选）',
  notePlaceholder: '例如：已测，未见异常',
  confirmDone: '确认完成',
  doneSuccess: '复核任务已完成',
  overdue: '已逾期',
  attemptsLabel: '提醒次数',
  channelsLabel: '通知渠道',
} as const;
