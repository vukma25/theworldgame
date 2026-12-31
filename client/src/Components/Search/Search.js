import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSelector } from 'react-redux'
import { useLocation, useNavigate } from 'react-router-dom'
import { CircularProgress, useMediaQuery } from '@mui/material'
import { Close, History, Search as SearchIcon } from '@mui/icons-material'
import { useSearch } from '../../hook/useSearch'
import { gamePath } from '../../lib/gamePath'
import { findGame } from '../Navbar/Static/Links'
import BadgeAvatar from '../BadgeAvatar/BadgeAvatar'
import Highlight from './Highlight'

const QUERY_MAX = 60
const RECENT_MAX = 6
const RECENT_KEY = 'recent-query'

const readRecent = () => {
    try {
        const list = JSON.parse(localStorage.getItem(RECENT_KEY))
        return Array.isArray(list) ? list.filter((item) => typeof item === 'string').slice(0, RECENT_MAX) : []
    } catch {
        return []
    }
}

const isTyping = ({ tagName, isContentEditable }) => isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName)

export function Search() {
    const navigate = useNavigate()
    const { pathname, search } = useLocation()
    const isMobile = useMediaQuery('(max-width:899px)', { noSsr: true })
    const signedIn = useSelector((state) => Boolean(state.auth.user))
    const listId = useId()
    const containerRef = useRef(null)
    const inputRef = useRef(null)
    const [open, setOpen] = useState(false)
    const [text, setText] = useState('')
    const [active, setActive] = useState(-1)
    const [recent, setRecent] = useState(readRecent)

    const query = text.trim()
    const { users, games, status, error, retry } = useSearch(open ? query : '')

    // Ở trang kết quả, ô tìm kiếm hiện đúng từ khóa đang xem.
    useEffect(() => {
        setOpen(false)
        setText(pathname.replace(/\/$/, '') === '/search' ? new URLSearchParams(search).get('q') ?? '' : '')
    }, [pathname, search])

    useEffect(() => setActive(-1), [query, users, games])

    // Phím "/" mở nhanh ô tìm kiếm, trừ khi đang gõ chữ ở chỗ khác.
    useEffect(() => {
        const onKeyDown = (event) => {
            if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return
            event.preventDefault()
            setOpen(true)
            inputRef.current?.focus()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [])

    useEffect(() => {
        if (!open || isMobile) return
        const onPointerDown = (event) => { if (!containerRef.current?.contains(event.target)) setOpen(false) }
        document.addEventListener('pointerdown', onPointerDown)
        return () => document.removeEventListener('pointerdown', onPointerDown)
    }, [open, isMobile])

    const options = query
        ? [
            ...users.map((user) => ({ key: user._id, user, label: 'Người chơi', path: `/profile/${user._id}` })),
            ...games.map((game) => ({ key: game._id, game, label: 'Trò chơi', path: gamePath(game) })),
        ]
        : recent.map((item) => ({ key: item, recent: item, label: 'Tìm gần đây', path: searchPath(item) }))

    function searchPath(value) {
        return `/search?${new URLSearchParams({ q: value })}`
    }

    function saveRecent(list) {
        setRecent(list)
        try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)) } catch { /* trình duyệt chặn lưu trữ */ }
    }

    function go(path, keyword) {
        saveRecent([keyword, ...recent.filter((item) => item.toLowerCase() !== keyword.toLowerCase())].slice(0, RECENT_MAX))
        setOpen(false)
        inputRef.current?.blur()
        navigate(path)
    }

    function onKeyDown(event) {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
            setOpen(false)
        } else if (event.key === 'Enter') {
            const option = options[active]
            if (option) go(option.path, option.recent ?? query)
            else if (query) go(searchPath(query), query)
        } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
            event.preventDefault()
            setOpen(true)
            const step = event.key === 'ArrowDown' ? 1 : -1
            // Vị trí -1 là chính ô nhập, nằm trong vòng lặp cùng các kết quả.
            setActive((current) => ((current + 1 + step + options.length + 1) % (options.length + 1)) - 1)
        }
    }

    const renderOption = (option, index) => {
        const { key, user, game, path } = option
        const keyword = option.recent ?? query
        return (
            <div key={key}>
                {options[index - 1]?.label !== option.label && <div className="results-section__label" role="presentation">{option.label}</div>}
                <div
                    id={`${listId}-${index}`} role="option" aria-selected={index === active}
                    className={`result-item${index === active ? ' is-active' : ''}`}
                    onClick={() => go(path, keyword)} onPointerMove={() => setActive(index)}
                    ref={index === active ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
                >
                    {user && <>
                        <BadgeAvatar username={user.username} src={user.avatar} frame={user.frame} />
                        <div className="result-item__text">
                            <div className="result-item__title"><Highlight text={user.username} query={query} /></div>
                            {(user.isFriend || user.bio) && <div className="result-item__subtitle">{user.isFriend ? 'Bạn bè' : user.bio}</div>}
                        </div>
                    </>}
                    {game && <>
                        {findGame(path) ? <span className="result-item__logo">{findGame(path).icon}</span> : <img className="result-item__avatar" src={game.source} alt="" />}
                        <div className="result-item__text">
                            <div className="result-item__title"><Highlight text={game.name} query={query} /></div>
                            <div className="result-item__subtitle">{game.category}</div>
                        </div>
                    </>}
                    {option.recent && <>
                        <History sx={{ fontSize: 20, color: 'var(--ink-400)' }} />
                        <div className="result-item__text"><div className="result-item__title">{option.recent}</div></div>
                        <button
                            type="button" className="result-item__remove" aria-label={`Xóa "${option.recent}" khỏi lịch sử`} tabIndex={-1}
                            onClick={(event) => {
                                event.stopPropagation()
                                saveRecent(recent.filter((item) => item !== option.recent))
                            }}
                        ><Close sx={{ fontSize: 18 }} /></button>
                    </>}
                </div>
            </div>
        )
    }

    const input = (
        <div className="search-box">
            <SearchIcon className="search-box__icon" />
            <input
                ref={inputRef} className="search-box__input" type="text" value={text} maxLength={QUERY_MAX} autoFocus={isMobile}
                placeholder="Tìm kiếm" autoComplete="off" enterKeyHint="search"
                role="combobox" aria-label="Tìm người chơi, trò chơi" aria-autocomplete="list" aria-expanded={open && options.length > 0}
                aria-controls={listId} aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
                onChange={(event) => { setText(event.target.value); setOpen(true) }}
            />
            {status === 'loading' && <CircularProgress size={18} className="search-box__end" aria-label="Đang tìm" />}
            {status !== 'loading' && text && <button
                type="button" className="search-box__end" aria-label="Xóa từ khóa"
                onClick={() => { setText(''); inputRef.current?.focus() }}
            ><Close sx={{ fontSize: 18 }} /></button>}
        </div>
    )

    const panel = <>
        <div id={listId} role="listbox" aria-label="Kết quả tìm kiếm">{options.map(renderOption)}</div>
        {error && <p className="search-note" role="alert">{error} <button type="button" onClick={retry}>Thử lại</button></p>}
        {query && status === 'ready' && !options.length && <p className="search-note">Không tìm thấy “{query}”</p>}
        {query && status !== 'error' && !signedIn && <p className="search-note">Đăng nhập để tìm cả người chơi.</p>}
        {query && options.length > 0 && <button type="button" className="search-all" onClick={() => go(searchPath(query), query)}>
            Xem tất cả kết quả cho “{query}”
        </button>}
    </>
    const hasPanel = Boolean(query) || options.length > 0

    if (!isMobile) return (
        <div className="search-container" ref={containerRef}>
            {input}
            {open && hasPanel && <div className="results-dropdown">{panel}</div>}
        </div>
    )

    return (
        <div className="search-container">
            <button className="mobile-search-trigger" type="button" aria-label="Mở tìm kiếm" onClick={() => setOpen(true)}><SearchIcon /></button>
            {/* Đưa ra body: thanh điều hướng có hiệu ứng mờ nên position: fixed bên trong nó không phủ hết màn hình. */}
            {open && createPortal(
                <div className="mobile-search-dialog" role="dialog" aria-modal="true" aria-label="Tìm kiếm">
                    <button className="mobile-search-dialog__backdrop" type="button" aria-label="Đóng tìm kiếm" tabIndex={-1} onClick={() => setOpen(false)} />
                    <div className="mobile-search-dialog__panel">
                        <div className="mobile-search-dialog__header">
                            <span>Tìm kiếm</span>
                            <button type="button" aria-label="Đóng tìm kiếm" onClick={() => setOpen(false)}><Close /></button>
                        </div>
                        {input}
                        <div className="mobile-search-dialog__results">{panel}</div>
                    </div>
                </div>, document.body
            )}
        </div>
    )
}
