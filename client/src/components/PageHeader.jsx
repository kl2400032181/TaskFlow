function PageHeader({ eyebrow, title, description }) {
  return (
    <header className="page-heading">
      {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  )
}

export default PageHeader
