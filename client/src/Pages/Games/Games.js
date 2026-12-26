import { useEffect, useState } from 'react'
import Card from '../../Components/Card/Card'
import GoTopBtn from '../../Components/GoTopBtn/GoTopBtn'
import CardSkeleton from '../../Components/Skeleton/CardSkeleton'
import { games as known } from '../../Components/Navbar/Static/Links'
import api from '../../lib/api'
import { gamePath } from '../../lib/gamePath'
import '../../assets/styles/Game.css'

export default function Games() {
    const [games, setGames] = useState(null)

    useEffect(() => {
        let active = true
        api.get('/game/info').then(
            ({ data }) => { if (active) setGames(data.games) },
            // Không tải được thông tin chi tiết thì vẫn hiện đủ trò chơi để bấm vào
            () => { if (active) setGames([]) }
        )
        return () => { active = false }
    }, [])

    const listed = games?.map((game) => ({ ...game, path: gamePath(game) }))
    const missing = known.filter(({ path }) => !listed?.some((game) => game.path === path))

    return (
        <main className="app-page">
            <div className="gamepage">
                {!listed && known.map(({ path }) => <CardSkeleton key={path} />)}
                {listed?.map(({ _id, name, description, source, tags, path }) => (
                    <Card key={_id} title={name} tags={tags} description={description} source={source} path={path} />
                ))}
                {listed && missing.map(({ path, name, short }) => <Card key={path} title={name} description={short} path={path} />)}
            </div>
            <GoTopBtn />
        </main>
    )
}
