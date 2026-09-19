import React from 'react'
import '@testing-library/jest-dom'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import ActivityPage from './ActivityPage'

const LocationProbe = () => {
    const location = useLocation()
    return <output data-testid="location">{JSON.stringify({ pathname: location.pathname, state: location.state })}</output>
}

const renderActivity = (mode, items, overrides = {}) => {
    const pathname = mode === 'favorites' ? '/collect' : '/recent'
    window.electronFeatures = {
        getFavorites: jest.fn().mockResolvedValue(mode === 'favorites' ? items : []),
        getRecentActivity: jest.fn().mockResolvedValue(mode === 'recent' ? items : []),
        onMessage: jest.fn(() => jest.fn()),
        setFavorite: jest.fn().mockResolvedValue({ success: true }),
        ...overrides,
    }
    return render(
        <MemoryRouter initialEntries={[pathname]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <ActivityPage mode={mode} />
            <LocationProbe />
        </MemoryRouter>
    )
}

describe('ActivityPage', () => {
    afterEach(() => {
        jest.useRealTimers()
        delete window.electronFeatures
    })

    test('removes a favorite through its separate button without navigating', async () => {
        const item = { id: 'song-1', type: 'music', path: 'C:/music/song.mp3', title: 'Heart Song', artist: 'Utaha' }
        renderActivity('favorites', [item])

        await screen.findByRole('link', { name: '打开 Heart Song' })
        fireEvent.click(screen.getByRole('button', { name: '取消收藏 Heart Song' }))

        await waitFor(() => expect(window.electronFeatures.setFavorite).toHaveBeenCalledWith({
            mediaId: 'song-1', path: 'C:/music/song.mp3', type: 'music', favorite: false
        }))
        await waitFor(() => expect(screen.queryByText('Heart Song')).not.toBeInTheDocument())
        expect(JSON.parse(screen.getByTestId('location').textContent)).toEqual({ pathname: '/collect', state: null })
    })

    test('passes media identity and continuation state to the correct route', async () => {
        const item = { id: 'video-1', type: 'video', path: 'D:/video/film.mp4', title: 'A Quiet Film', format: 'mp4' }
        renderActivity('recent', [item])

        fireEvent.click(await screen.findByRole('link', { name: '打开 A Quiet Film' }))

        expect(JSON.parse(screen.getByTestId('location').textContent)).toEqual({
            pathname: '/video',
            state: { mediaId: 'video-1', mediaPath: 'D:/video/film.mp4', resume: true },
        })
    })

    test('sorts recent activity into today, recent seven days, and older groups', async () => {
        jest.useFakeTimers()
        jest.setSystemTime(new Date(2026, 8, 19, 12, 0, 0))
        const date = (day, hour) => new Date(2026, 8, day, hour, 0, 0).toISOString()
        const items = [
            { id: 'old', type: 'photo', path: 'old.jpg', title: 'Old Photo', recentAt: date(1, 12) },
            { id: 'today-early', type: 'music', path: 'early.mp3', title: 'Today Early', recentAt: date(19, 8) },
            { id: 'week', type: 'video', path: 'week.mp4', title: 'This Week', recentAt: date(15, 10) },
            { id: 'today-late', type: 'music', path: 'late.mp3', title: 'Today Late', recentAt: date(19, 10) },
        ]
        renderActivity('recent', items)

        const today = await screen.findByRole('region', { name: '今天' })
        const recentWeek = screen.getByRole('region', { name: '最近 7 天' })
        const older = screen.getByRole('region', { name: '更早' })
        expect(within(today).getAllByRole('link').map(link => link.getAttribute('aria-label'))).toEqual(['打开 Today Late', '打开 Today Early'])
        expect(within(recentWeek).getByRole('link', { name: '打开 This Week' })).toBeInTheDocument()
        expect(within(older).getByRole('link', { name: '打开 Old Photo' })).toBeInTheDocument()
    })

    test('keeps a failed favorite in place and exposes the backend error', async () => {
        const item = { id: 'song-2', type: 'music', path: 'song.mp3', title: 'Error Song' }
        const setFavorite = jest.fn().mockRejectedValue(new Error('收藏服务不可用'))
        renderActivity('favorites', [item], { setFavorite })

        await screen.findByText('Error Song')
        fireEvent.click(screen.getByRole('button', { name: '取消收藏 Error Song' }))

        expect(await screen.findByText('收藏服务不可用')).toBeInTheDocument()
        expect(screen.getByText('Error Song')).toBeInTheDocument()
        expect(JSON.parse(screen.getByTestId('location').textContent).pathname).toBe('/collect')
    })

    test('shows the favorites empty state when no items are returned', async () => {
        renderActivity('favorites', [])

        expect(await screen.findByRole('heading', { name: '还没有收藏内容' })).toBeInTheDocument()
        expect(screen.getByText('点击媒体条目旁的爱心即可收藏。')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: '返回首页' })).toHaveAttribute('href', '/')
    })
})
