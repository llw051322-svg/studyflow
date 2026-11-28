# StudyFlow

StudyFlow 是个人学习工作台。它将学习任务、日历、专注计时、目标、习惯记录和数据统计集中在一个工作区。

## 本地启动

本项目在 Node.js 24 和 Python 3.13 上验证。重启时，在两个 PowerShell 窗口分别启动前端和后端。以下命令从项目根目录执行。现有安装可以跳过依赖安装。

```powershell
npm.cmd ci
npm.cmd run dev
```

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
Set-Location backend
.venv/Scripts/python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

打开 [前端](http://localhost:5173) 注册账号。后端提供 [API 文档](http://127.0.0.1:8000/docs) 和 [健康检查](http://127.0.0.1:8000/health)。

## 历史任务

后端默认使用 `backend/studyflow.db`。首次迁移在库旁创建 `*.pre-upgrade-*.bak`，历史任务保留原记录并等待显式分配。先注册归属账号，再在项目根目录执行以下命令并输入该账号密码。该操作由有本机数据库访问权的维护者执行，请确认用户名。

```powershell
backend/.venv/Scripts/python.exe backend/claim_legacy.py YOUR_USERNAME
```

## 技术架构

React + Vite 用 Axios 调用 FastAPI。后端使用 Pydantic 校验、SQLAlchemy 管理事务，数据保存在 SQLite。浏览器通过 URL 片段切换页面，Bearer 会话凭证在当前标签页刷新时保留。专注计时状态按账号保存在当前浏览器，完成记录写入服务端。

月度任务按创建时间归组。完成和待完成指标采用任务当前状态，包含归档任务。新建任务以 UTC 保存并转换到浏览器本地日期。历史任务原有无时区时间保留原样，统计按当地墙钟时间解释。日历和周度任务概览采用截止日期。学习时长根据专注记录的结束时间按浏览器本地日期归组。

## 验证

```powershell
npm.cmd run lint
npm.cmd run build
node --test src/utils/monthly.test.mjs
node scripts/browser-test.mjs
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements-dev.txt
backend/.venv/Scripts/python.exe backend/test_api.py
```

上线和恢复步骤见 [DEPLOYMENT.md](DEPLOYMENT.md)。安全细节见 [SECURITY.md](SECURITY.md)。

## 源码许可

StudyFlow 源码公开供查阅、学习和个人本地使用，也允许为个人使用修改。未经书面许可，公开分发、部署或上架原版及包含 StudyFlow 原创代码或素材的修改版，适用 [StudyFlow 源码许可](LICENSE) 中的限制。Fork权限以 GitHub 服务条款为准。
