import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <main className="not-found-page">
      <section className="not-found-content">
        <p className="page-eyebrow">404 · Page not found</p>
        <h1>This page isn't in your flow.</h1>
        <p>The address may be incorrect, or the page may have moved.</p>
        <Link className="button-link" to="/login">
          <ArrowLeft aria-hidden="true" size={17} />
          Back to TaskFlow
        </Link>
      </section>
    </main>
  )
}

export default NotFoundPage
