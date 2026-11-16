import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

function CounterExample() {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount((value) => value + 1)}>Clicks: {count}</button>
}

describe('frontend testing infrastructure', () => {
  it('renders a React component and handles a user interaction', async () => {
    const user = userEvent.setup()
    render(<CounterExample />)

    await user.click(screen.getByRole('button', { name: 'Clicks: 0' }))

    expect(screen.getByRole('button', { name: 'Clicks: 1' })).toBeInTheDocument()
  })
})
