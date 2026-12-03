import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { moveItem, newQueueItem, queueLabel } from './queue'
import { QueueList } from './QueueList'

const first = {
  ...newQueueItem('https://www.bbc.com/news/1', { mode: 'full' }),
  title: 'Monsoon arrives early in Kerala',
  source: 'BBC',
  minutes: 4,
}
const second = newQueueItem('https://www.thehindu.com/news/2', { mode: 'summary' })

describe('queue helpers', () => {
  it('moves items and ignores moves past either end', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(['a', 'b'], 1, 5)).toEqual(['a', 'b'])
  })

  it('labels items by title, or by site until the title is known', () => {
    expect(queueLabel(first)).toBe('Monsoon arrives early in Kerala')
    expect(queueLabel(second)).toBe('thehindu.com')
  })
})

describe('QueueList', () => {
  const setup = () => {
    const props = { onPlay: vi.fn(), onRemove: vi.fn(), onMove: vi.fn() }
    render(<QueueList items={[first, second]} {...props} />)
    return props
  }

  it('renders nothing when the queue is empty', () => {
    const { container } = render(
      <QueueList items={[]} onPlay={vi.fn()} onRemove={vi.fn()} onMove={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('reorders with the arrow keys and announces the new position', async () => {
    const { onMove } = setup()
    const grip = screen.getByRole('button', { name: /Reorder “Monsoon/ })
    grip.focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(onMove).toHaveBeenCalledWith(0, 1)
    expect(
      screen.getByText('Moved “Monsoon arrives early in Kerala” to position 2 of 2.'),
    ).toBeInTheDocument()
    await userEvent.keyboard('{ArrowUp}')
    expect(onMove).toHaveBeenCalledTimes(1)
  })

  it('plays or removes an item', async () => {
    const { onPlay, onRemove } = setup()
    await userEvent.click(screen.getByRole('button', { name: /^thehindu\.com/ }))
    expect(onPlay).toHaveBeenCalledWith(second)
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove “thehindu.com” from Up next' }),
    )
    expect(onRemove).toHaveBeenCalledWith(second)
  })
})
