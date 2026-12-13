import { render, screen } from '@testing-library/react'
import NotFoundPage from './NotFoundPage.jsx'

describe('NotFoundPage', () => {
  it('renders 404', () => {
    render(<NotFoundPage />)
    expect(screen.getByText('404')).toBeInTheDocument()
  })
})
