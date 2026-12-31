import { Link, useSearchParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Button, CircularProgress } from '@mui/material'
import Card from '../../Components/Card/Card'
import GoTopBtn from '../../Components/GoTopBtn/GoTopBtn'
import BadgeAvatar from '../../Components/BadgeAvatar/BadgeAvatar'
import Highlight from '../../Components/Search/Highlight'
import { useSearch } from '../../hook/useSearch'
import { gamePath } from '../../lib/gamePath'
import '../../assets/styles/SearchPage.css'

const LIMIT = 50

function Search() {
    const [searchParams] = useSearchParams()
    const query = (searchParams.get('q') ?? '').trim()
    const signedIn = useSelector((state) => Boolean(state.auth.user))
    const { users, games, hasMoreUsers, status, error, retry } = useSearch(query, { limit: LIMIT, delay: 0 })
    const empty = status === 'ready' && !users.length && !games.length

    return (
        <>
            <main className="app-page">
                <h1 className="search-results__title">{query ? <>Kết quả cho “{query}”</> : 'Nhập từ khóa để tìm người chơi hoặc trò chơi'}</h1>
                {query && !signedIn && status !== 'error' && <p className="search-results__note"><Link to="/login">Đăng nhập</Link> để tìm cả người chơi.</p>}
                {status === 'loading' && !users.length && !games.length && <CircularProgress aria-label="Đang tìm" />}
                {error && <p className="search-results__note" role="alert">{error} <Button onClick={retry}>Thử lại</Button></p>}
                {empty && <p className="search-results__note">Không tìm thấy kết quả nào. Thử từ khóa ngắn hơn, hoặc <Link to="/games">xem tất cả trò chơi</Link>.</p>}

                {users.length > 0 && <section>
                    <h2 className="search-results__label">Người chơi</h2>
                    <div className="search-results__users">
                        {users.map(({ _id, username, avatar, frame, bio, isFriend }) => (
                            <Link key={_id} to={`/profile/${_id}`} className="search-results__user">
                                <BadgeAvatar username={username} src={avatar} frame={frame} sx={{ width: 48, height: 48, fontSize: 18 }} />
                                <div className="result-item__text">
                                    <div className="result-item__title"><Highlight text={username} query={query} /></div>
                                    {(isFriend || bio) && <div className="result-item__subtitle">{isFriend ? 'Bạn bè' : bio}</div>}
                                </div>
                            </Link>
                        ))}
                    </div>
                    {hasMoreUsers && <p className="search-results__note">Chỉ hiện {LIMIT} người khớp nhất. Gõ tên cụ thể hơn để thu hẹp.</p>}
                </section>}

                {games.length > 0 && <section>
                    <h2 className="search-results__label">Trò chơi</h2>
                    <div className="searchpage">
                        {games.map((game) => (
                            <Card key={game._id} title={game.name} tags={game.tags} description={game.description} source={game.source} path={gamePath(game)} />
                        ))}
                    </div>
                </section>}
                <GoTopBtn />
            </main>
        </>
    )
}

export default Search
