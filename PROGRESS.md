# 开发进度

## 已实现

- React 工作区包含仪表盘、任务、日历、番茄钟、目标、统计、历史、个人设置、登录、注册和 404。
- 任务支持组合筛选、分类、标签、描述、子任务、归档、批量操作、回收站及恢复。新增任务用 UTC 保存，历史任务的原始创建时间保留。
- 月度统计按创建时间分组，展示当前完成状态、趋势、完成环形图、优先级和环比。
- 专注计时支持暂停和恢复，按截止时间计算剩余时长。专注、打卡、目标持久化到 SQLite。数据统计页展示日、周、月、年和分类统计。
- scrypt、可撤销 Bearer 会话、登录限速、账号隔离、个人资料与密码修改。JSON 合并恢复会去重、重建专注与任务关联。CSV 导出任务。
- 生产构建、环境示例、健康检查、Docker Compose 和部署说明已写入工作区。

## 主要文件

- 后端：`backend/auth.py`、`database.py`、`models.py`、`schemas.py`、`main.py`、`claim_legacy.py`。
- 前端：`src/App.jsx`、`workspace.css`、`api/tasks.js`、`hooks/useTasks.js`、`components/TasksPage.jsx`、`Learning.jsx`、`MonthlyStats.jsx`、`StudyCalendar.jsx`。
- 验证：`backend/test_api.py`、`src/utils/monthly.test.mjs`、`scripts/browser-test.mjs`。
- 工程：`package-lock.json`、`.env.example`、`.gitignore`、`Dockerfile`、`compose.yaml`、`nginx.conf`。

## 已验证

- 前端 lint、生产构建、两个时区的月度统计测试均通过。
- API 独立 SQLite 测试通过。覆盖鉴权和隔离、登录限速、日期边界、批量操作、专注幂等、备份恢复和迁移。
- Edge 桌面和移动视口测试覆盖核心流程。详细结果见 TEST_REPORT.md。
- 实库和迁移备份完整性通过。逐字段比较 9 条历史任务一致，全部处于未分配状态。无 Git 元数据可供检查。
- npm 审计修复 3 条中危开发依赖报告，修复后返回 0 条漏洞。后端 pip-audit 未报告已知漏洞。

## 尚待验收

- 当前环境没有 Docker CLI。需要在具备 Docker 的主机实际验证构建、容器健康检查和卷重启后的数据持久化。
- 已提供历史任务归属命令。开发库的 9 条历史任务仍未归属，需由维护者指定真实账号。
- 个人 JSON 导出包含任务、专注和打卡。账号设置、会话和回收站记录使用 SQLite 级备份与恢复。
