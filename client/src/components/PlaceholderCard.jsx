function PlaceholderCard({ icon: Icon, title, children }) {
  return (
    <section className="placeholder-card">
      {Icon && (
        <span className="placeholder-icon">
          <Icon aria-hidden="true" size={20} />
        </span>
      )}
      <h2>{title}</h2>
      <p>{children}</p>
    </section>
  )
}

export default PlaceholderCard
