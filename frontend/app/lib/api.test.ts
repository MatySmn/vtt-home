import { describe, expect, it } from 'vitest'
import { uploadForm } from './api'

describe('uploadForm', () => {
  it('sends a URL and names the image after the file in it', () => {
    const url = 'https://example.com/maps/Amber%20Temple.v2.jpg?width=2000'
    const form = uploadForm(url, 'folder')
    expect(form.get('url')).toBe(url)
    expect(form.get('file')).toBeNull()
    expect(form.get('name')).toBe('Amber Temple.v2')
    expect(form.get('folderId')).toBe('folder')
  })

  it.each([
    ['https://example.com/', 'example'],
    ['https://example.com/100%.png', '100%'],
    ['https://example.com/maps/', 'maps'],
  ])('finds a name for %s', (url, name) => {
    expect(uploadForm(url).get('name')).toBe(name)
  })
})
