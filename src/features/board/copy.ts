export const BOARD_COPY = {
  title: '机构风险看板',
  description:
    '机构内居民的风险等级与复核安排。姓名已脱敏展示；p30 为模型未校准输出，仅用于筛查排序。',
  forbiddenTitle: '仅机构账号可用',
  forbiddenDescription:
    '当前账号没有机构成员身份，无法查看机构看板。如需开通，请联系机构管理员或系统管理员。',
  emptyTitle: '暂无居民数据',
  emptyDescription: '机构尚未关联居民，或居民还没有形成风险评估记录。',
  filteredEmptyTitle: '该筛选下暂无居民',
  filteredEmptyDescription: '当前等级筛选没有匹配结果，可切换为「全部」查看。',
  all: '全部',
  p30Column: 'p30（未校准）',
  unreadColumn: '未读告警',
  reasonColumn: '判定理由',
  limitNote: '最多展示 200 行；如需完整名单，请使用导出功能。',
  generatedAt: '生成时间',
  residents: '居民数',
} as const;
