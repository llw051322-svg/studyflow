function Header() {
  return (
    <header className="header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          SF
        </span>
        <div>
          <p className="eyebrow">学习任务管理</p>
          <h1>StudyFlow</h1>
        </div>
      </div>
      <p className="header-copy">
        把今天要学的内容排好序，完成一项就勾掉一项。数据保存在这台电脑的浏览器里，刷新不会丢失。
      </p>
    </header>
  )
}

export default Header
