import React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import { MemoryRouter, useLocation } from 'react-router-dom'
import LibraryToolbar from './LibraryToolbar'

const Destination = () => {
    const location = useLocation()
    return <div data-testid="destination">{JSON.stringify({ path: location.pathname, state: location.state })}</div>
}
const renderToolbar = () => render(<MemoryRouter initialEntries={['/photo']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><LibraryToolbar /><Destination /></MemoryRouter>)

describe('global library toolbar', () => {
    beforeEach(() => { window.electronFeatures = { searchLibrary: jest.fn().mockResolvedValue([]), importMusicFolder: jest.fn().mockResolvedValue({ status: 'imported' }) } })
    afterEach(() => { delete window.electronFeatures })

    test('searches from another page and sends the selected media identity to its route', async () => {
        window.electronFeatures.searchLibrary.mockResolvedValue([{ id: 'song-2', type: 'music', path: 'C:/music/track.flac', title: 'Selected Song', artist: 'Artist' }])
        renderToolbar()
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Selected' } })
        const result = await screen.findByRole('link', { name: 'Selected Song Artist' })
        expect(window.electronFeatures.searchLibrary).toHaveBeenCalledWith({ query: 'Selected', types: ['music', 'video', 'photo'], limit: 30 })
        fireEvent.click(result)
        expect(JSON.parse(screen.getByTestId('destination').textContent)).toEqual({ path: '/music', state: { mediaId: 'song-2', mediaPath: 'C:/music/track.flac' } })
        expect(screen.queryByRole('region', { name: '搜索结果' })).not.toBeInTheDocument()
    })

    test('ignores a stale response after a new query and supports keyboard result navigation', async () => {
        let resolveOld
        window.electronFeatures.searchLibrary.mockImplementation(({ query }) => query === 'older' ? new Promise(resolve => { resolveOld = resolve }) : Promise.resolve([{ id: 'new', type: 'photo', title: 'New Photo', path: 'new.png' }]))
        renderToolbar()
        const input = screen.getByRole('searchbox')
        fireEvent.change(input, { target: { value: 'older' } })
        await waitFor(() => expect(resolveOld).toBeDefined())
        fireEvent.change(input, { target: { value: 'newer' } })
        const result = await screen.findByRole('link', { name: /New Photo/ })
        await act(async () => resolveOld([{ id: 'old', type: 'music', title: 'Old Song' }]))
        expect(screen.queryByText('Old Song')).not.toBeInTheDocument()
        act(() => input.focus())
        fireEvent.keyDown(input, { key: 'ArrowUp' })
        expect(result).toHaveFocus()
        fireEvent.keyDown(result, { key: 'Escape' })
        expect(input).toHaveFocus()
        expect(screen.queryByRole('region', { name: '搜索结果' })).not.toBeInTheDocument()
    })

    test('imports folders globally, surfaces backend failures, and restores keyboard focus on Escape', async () => {
        window.electronFeatures.importMusicFolder.mockResolvedValue({ status: 'error', message: '文件夹不可读' })
        renderToolbar()
        const toggle = screen.getByRole('button', { name: '导入媒体' })
        fireEvent.click(toggle)
        const music = screen.getByRole('button', { name: '添加音乐文件夹' })
        expect(music).toHaveFocus()
        fireEvent.keyDown(music, { key: 'Escape' })
        expect(toggle).toHaveFocus()
        expect(screen.queryByRole('button', { name: '添加音乐文件夹' })).not.toBeInTheDocument()
        fireEvent.click(toggle)
        fireEvent.click(screen.getByRole('button', { name: '添加音乐文件夹' }))
        expect(await screen.findByRole('status')).toHaveTextContent('文件夹不可读')
        expect(window.electronFeatures.importMusicFolder).toHaveBeenCalledTimes(1)
    })
})
