# 部署与恢复

## 本地生产构建

保持一个后端 worker。设置 `STUDYFLOW_DB` 为持久磁盘上的绝对路径。将生成的 `dist/` 交给静态站点服务器。若反向代理将同域 `/api/` 转发到 FastAPI 并剥离路径前缀：

```powershell
$env:VITE_API_URL='/api'
npm.cmd run build
```

独立域名部署时，在构建阶段将 `VITE_API_URL` 设为实际 HTTPS API URL，在后端进程环境中将 `STUDYFLOW_ORIGINS` 配成精确的前端源列表。后端直接监听回环或内网，由反向代理终止 HTTPS。配置 TLS 自动续期、访问日志轮转、请求体上限 10 MiB 和 `/health` 探活。日志只采集方法、路径、状态和耗时，避免记录请求体和 Authorization 头。仅配置可信的反向代理为转发 IP 来源。

## 容器

`docker compose up --build` 在 `http://127.0.0.1:8080` 提供同源应用。Compose 使用命名卷持久化 SQLite。面向远程用户时，在本机端口前配置 HTTPS 代理。切换现有库前先停服务，备份，并将完整 SQLite 快照放入卷的 `studyflow.db`。启动后查看 API 容器日志和 `/api/health`。

可在已有电脑上免费运行并通过本机或受控局域网访问。托管环境必须提供持久卷并保持单实例。会回收磁盘的免费环境只适合演示和临时数据。持久云存储和公网接入需单独评估成本和访问策略。

## 备份和恢复

数据库级备份使用 SQLite online backup API 或停机取得一致快照。将备份置于受限且独立的存储位置，验证 `PRAGMA integrity_check`。恢复前停写，备份当前库，将已验证的备份恢复到新的路径，并通过 `STUDYFLOW_DB` 切换。保留原文件供回退。迁移前自动生成的快照也支持此流程。

个人设置可导出任务 CSV 以及包含任务、专注、打卡记录的 JSON。JSON 合并导入跳过重复数据，重建备份内的专注与任务关联。账号、目标设置、会话和回收站随完整 SQLite 快照备份。CSV 用于查看和分析。
