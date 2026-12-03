import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ListenOptions } from './ListenOptions'
import { UrlForm } from './UrlForm'
import { validateArticleUrl } from './validateUrl'

describe('validateArticleUrl', () => {
  it.each([
    ['https://bbc.com/news/1', 'https://bbc.com/news/1'],
    ['  bbc.com/news/1  ', 'https://bbc.com/news/1'],
  ])('accepts %s', (input, url) => {
    expect(validateArticleUrl(input)).toEqual({ url })
  })

  it.each(['', 'hello', 'ftp://example.com/x', 'javascript:alert(1)'])('rejects %j', (input) => {
    expect(validateArticleUrl(input)).toHaveProperty('error')
  })
})

describe('UrlForm', () => {
  it('submits a normalised URL', async () => {
    const onSubmit = vi.fn()
    render(<UrlForm onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Article link'), 'thehindu.com/news/story{Enter}')
    expect(onSubmit).toHaveBeenCalledWith('https://thehindu.com/news/story')
  })

  it('explains an empty submission and links the message to the field', async () => {
    const onSubmit = vi.fn()
    render(<UrlForm onSubmit={onSubmit} />)
    await userEvent.click(screen.getByRole('button', { name: 'Listen' }))
    const input = screen.getByLabelText('Article link')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Paste a link to a news article.')
  })

  it('clears the error once the user edits the field', async () => {
    render(<UrlForm onSubmit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Listen' }))
    await userEvent.type(screen.getByLabelText('Article link'), 'a')
    expect(screen.queryByText('Paste a link to a news article.')).not.toBeInTheDocument()
  })

  it('disables the button while a conversion is starting', () => {
    render(<UrlForm onSubmit={vi.fn()} busy />)
    expect(screen.getByRole('button', { name: 'Preparing…' })).toBeDisabled()
  })

  it('saves a link for later and clears the field', async () => {
    const onSubmit = vi.fn()
    const onQueue = vi.fn()
    render(<UrlForm onSubmit={onSubmit} onQueue={onQueue} />)
    const input = screen.getByLabelText('Article link')
    await userEvent.type(input, 'bbc.com/news/1')
    await userEvent.click(screen.getByRole('button', { name: 'Listen later' }))
    expect(onQueue).toHaveBeenCalledWith('https://bbc.com/news/1')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(input).toHaveValue('')
  })
})

describe('ListenOptions', () => {
  const voices = [
    {
      id: 'en-IN-A',
      name: 'Neerja',
      gender: 'female',
      language: 'English (India)',
      locale: 'en-IN',
    },
    { id: 'ta-IN-B', name: 'Pallavi', gender: 'female', language: 'Tamil', locale: 'ta-IN' },
  ]

  it('groups voices by language and reports the choice', async () => {
    const onVoiceChange = vi.fn()
    render(
      <ListenOptions
        voices={voices}
        voice="en-IN-A"
        onVoiceChange={onVoiceChange}
        quickListenAvailable={false}
        mode="full"
        onModeChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('group', { name: 'Tamil' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Quick listen/)).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Voice'), 'ta-IN-B')
    expect(onVoiceChange).toHaveBeenCalledWith('ta-IN-B')
  })

  it('offers Quick listen only when the server supports it', async () => {
    const onModeChange = vi.fn()
    render(
      <ListenOptions
        voices={[]}
        voice=""
        onVoiceChange={vi.fn()}
        quickListenAvailable
        mode="full"
        onModeChange={onModeChange}
      />,
    )
    await userEvent.click(screen.getByLabelText(/Quick listen/))
    expect(onModeChange).toHaveBeenCalledWith('summary')
  })
})
